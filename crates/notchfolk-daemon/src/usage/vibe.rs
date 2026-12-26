// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

//! The Mistral plan and Vibe Code allowance from Vibe's billing endpoints.

use std::io::{self, Read};
use std::path::PathBuf;
use std::time::Duration;

use serde::Deserialize;
use serde_json::Value;
use tokio::process::Command;
use ureq::{RequestBuilder, typestate::WithoutBody};

use super::{Provider, Window, rfc3339_ms, run_quota_cli};
use crate::clock::now_ms;

const BUDGET: &str = "https://api.mistral.ai/v1/billing/budget";
const SUBSCRIPTION: &str = "https://api.mistral.ai/v1/billing/subscription";
const API_KEY: &str = "MISTRAL_API_KEY";
const UNAVAILABLE: &str = "Could not read the Mistral Vibe quota";
const SIGN_IN: &str = "Run Vibe to sign in or refresh your Mistral session";
const NO_ALLOWANCE: &str = "This account has no Vibe Code allowance";

enum Credential {
    Key(String),
    Browser {
        token: String,
        organization: String,
        workspace: String,
    },
}

#[derive(Deserialize)]
struct Subscription {
    plan_name: String,
    vibe_payg_enabled: Option<bool>,
}

pub(super) fn shell() -> Provider {
    Provider {
        id: "vibe".into(),
        name: "Mistral Vibe".into(),
        ..Provider::default()
    }
}

pub(super) fn read() -> Option<Result<Provider, &'static str>> {
    let home = std::env::var_os("VIBE_HOME")
        .filter(|path| !path.is_empty())
        .map(PathBuf::from)
        .or_else(|| dirs::home_dir().map(|home| home.join(".vibe")));
    let key = std::env::var(API_KEY)
        .ok()
        .and_then(|key| nonempty(&key).map(str::to_owned))
        .or_else(|| {
            let file = std::fs::File::open(home.as_ref()?.join(".env")).ok()?;
            let mut text = String::new();
            file.take(64 * 1024).read_to_string(&mut text).ok()?;
            dotenv_key(&text).map(str::to_owned)
        });
    if let Some(key) = key {
        return Some(read_account(Credential::Key(key)));
    }
    let installed = home.as_ref().is_some_and(|home| home.is_dir())
        || crate::assistant::Provider::Vibe.program().is_some();
    if !installed {
        return None;
    }
    Some(match keyring_credential() {
        Ok(Some(credential)) => read_account(credential),
        Ok(None) => Ok(empty(SIGN_IN, None)),
        Err(note) => Ok(empty(note, None)),
    })
}

fn nonempty(value: &str) -> Option<&str> {
    let value = value.trim();
    (!value.is_empty()).then_some(value)
}

fn dotenv_key(text: &str) -> Option<&str> {
    text.lines()
        .filter_map(|line| {
            let line = line.trim_start();
            let line = line.strip_prefix("export ").unwrap_or(line);
            let (key, value) = line.split_once('=')?;
            if key.trim() != API_KEY {
                return None;
            }
            let value = value.trim();
            let value =
                if let Some(quote) = value.chars().next().filter(|c| matches!(c, '"' | '\'')) {
                    value[1..].split_once(quote)?.0
                } else {
                    value.split_whitespace().next()?
                };
            nonempty(value).filter(|value| !value.starts_with('#'))
        })
        .next_back()
}

fn keyring_credential() -> Result<Option<Credential>, &'static str> {
    // Vibe's Python keyring uses these service/username attributes. Like Orca, search without unlocking.
    for service in ["ai.mistral.vibe", "vibe"] {
        if let Some(key) = keyring_secret(service, API_KEY)? {
            return Ok(Some(Credential::Key(key)));
        }
    }
    keyring_secret("ai.mistral.vibe.oidc", "cli-oidc:v1:tokens")?
        .map(|text| browser_credential(&text, now_ms() as f64 / 1000.0))
        .transpose()
}

fn keyring_secret(service: &str, user: &str) -> Result<Option<String>, &'static str> {
    let output = run_quota_cli(
        Command::new("secret-tool").args(["search", "service", service, "username", user]),
    )
    .map_err(|error| match error.kind() {
        io::ErrorKind::NotFound => "Install secret-tool to read Vibe’s desktop sign-in",
        _ => "Could not read the Vibe sign-in from the keyring",
    })?;
    if !output.status.success() {
        return Err("Could not read the Vibe sign-in from the keyring");
    }
    let text = String::from_utf8_lossy(&output.stdout);
    if let Some(secret) = text
        .lines()
        .find_map(|line| line.strip_prefix("secret = ").and_then(nonempty))
    {
        return Ok(Some(secret.to_owned()));
    }
    if text.lines().any(|line| line.starts_with('[')) {
        return Err("Unlock the desktop keyring to read the Vibe sign-in");
    }
    Ok(None)
}

fn browser_credential(text: &str, now: f64) -> Result<Credential, &'static str> {
    let value: Value = serde_json::from_str(text).map_err(|_| SIGN_IN)?;
    if value["id_token_expires_at"]
        .as_f64()
        .is_some_and(|expires| expires <= now + 30.0)
    {
        return Err(SIGN_IN);
    }
    let required = |value: &Value| {
        value
            .as_str()
            .and_then(nonempty)
            .map(str::to_owned)
            .ok_or(SIGN_IN)
    };
    Ok(Credential::Browser {
        token: required(&value["id_token"])?,
        organization: required(&value["tenant"]["organization_id"])?,
        workspace: required(&value["tenant"]["workspace_id"])?,
    })
}

fn billing_request(
    url: &str,
    timeout: Duration,
    credential: &Credential,
) -> RequestBuilder<WithoutBody> {
    let request = crate::http::get(url, timeout)
        .config()
        .max_redirects(0)
        .build()
        .header("Accept", "application/json");
    match credential {
        Credential::Key(key) => request.header("Authorization", format!("Bearer {key}")),
        Credential::Browser {
            token,
            organization,
            workspace,
        } => request
            .header("Authorization", format!("Bearer {token}"))
            .header("x-external-organization-id", organization)
            .header("x-external-workspace-id", workspace),
    }
}

fn read_account(credential: Credential) -> Result<Provider, &'static str> {
    let budget = match billing_request(BUDGET, Duration::from_secs(10), &credential).call() {
        Ok(mut reply) if reply.status().is_success() => Ok(reply
            .body_mut()
            .with_config()
            .limit(64 * 1024)
            .read_json::<Value>()
            .map_err(|_| UNAVAILABLE)?),
        Err(ureq::Error::StatusCode(401)) => return Ok(empty(SIGN_IN, None)),
        Err(ureq::Error::StatusCode(403)) => {
            Err("Vibe needs permission to view organization usage")
        }
        Err(ureq::Error::StatusCode(404)) => Err(NO_ALLOWANCE),
        _ => return Err(UNAVAILABLE),
    };
    let subscription = read_subscription(&credential);
    match budget {
        Ok(value) => budget_provider(&value, subscription.as_ref()),
        Err(note) => Ok(empty(note, subscription.as_ref())),
    }
}

fn read_subscription(credential: &Credential) -> Option<Subscription> {
    let mut reply = billing_request(SUBSCRIPTION, Duration::from_secs(3), credential)
        .call()
        .ok()?;
    if !reply.status().is_success() {
        return None;
    }
    reply
        .body_mut()
        .with_config()
        .limit(64 * 1024)
        .read_json()
        .ok()
}

fn plan_label(subscription: Option<&Subscription>, budget: Option<&Value>) -> String {
    let reported = subscription.map(|plan| plan.plan_name.trim().to_ascii_uppercase());
    let title = match reported.as_deref() {
        Some("FREE") => "Free",
        Some("INDIVIDUAL" | "PRO") => "Pro",
        Some("MAX") => "Max",
        Some("EDU") => "Student",
        Some("TEAM") => "Team",
        _ if budget.is_some() => "Vibe Code",
        _ => return String::new(),
    };
    let payg = subscription
        .and_then(|plan| plan.vibe_payg_enabled)
        .or_else(|| budget.and_then(|budget| budget["payg_enabled"].as_bool()));
    if payg == Some(true) {
        format!("{title} · PAYG")
    } else {
        title.into()
    }
}

fn empty(message: &str, subscription: Option<&Subscription>) -> Provider {
    Provider {
        plan: plan_label(subscription, None),
        empty: message.into(),
        ..shell()
    }
}

fn budget_provider(
    value: &Value,
    subscription: Option<&Subscription>,
) -> Result<Provider, &'static str> {
    let budget = value.as_object().ok_or(UNAVAILABLE)?.get("vibe_budget");
    let Some(budget) = budget.filter(|budget| !budget.is_null()) else {
        return Ok(empty(NO_ALLOWANCE, subscription));
    };
    let included = budget["included"]
        .as_bool()
        .or_else(|| budget["initial_budget"].as_f64().map(|amount| amount > 0.0))
        .ok_or(UNAVAILABLE)?;
    if !included {
        return Ok(empty(NO_ALLOWANCE, subscription));
    }
    let monthly = window("Monthly", budget, "reset_at").ok_or(UNAVAILABLE)?;
    let weekly = budget["windows"].as_array().and_then(|windows| {
        windows.iter().find_map(|entry| {
            (entry["name"].as_str() == Some("week"))
                .then(|| window("Weekly", entry, "resets_at"))
                .flatten()
        })
    });
    Ok(Provider {
        plan: plan_label(subscription, Some(budget)),
        windows: weekly.into_iter().chain([monthly]).collect(),
        updated_ms: now_ms(),
        ..shell()
    })
}

fn window(label: &str, value: &Value, reset_key: &str) -> Option<Window> {
    Some(Window {
        label: label.into(),
        percent: value["usage_percentage"].as_f64()?.clamp(0.0, 100.0),
        resets_at_ms: value[reset_key].as_str().map_or(0, rfc3339_ms),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn maps_legacy_monthly_and_current_weekly_budget_responses() {
        let legacy = budget_provider(
            &json!({"vibe_budget": {
                "initial_budget": 25,
                "usage_percentage": 15.5,
                "reset_at": "2027-01-01T00:00:00Z"
            }}),
            None,
        )
        .unwrap();
        assert_eq!(legacy.windows.len(), 1);
        assert_eq!(legacy.windows[0].label, "Monthly");
        assert_eq!(legacy.windows[0].percent, 15.5);
        assert_eq!(legacy.windows[0].resets_at_ms, 1_798_761_600_000);
        assert_eq!(legacy.plan, "Vibe Code");

        let current = budget_provider(
            &json!({"vibe_budget": {
                "included": true,
                "usage_percentage": 112,
                "payg_enabled": true,
                "windows": [
                    {"name": "week", "usage_percentage": "invalid"},
                    {"name": "week", "usage_percentage": 20, "resets_at": null},
                    {"name": "month", "usage_percentage": 112}
                ]
            }}),
            None,
        )
        .unwrap();
        assert_eq!(current.plan, "Vibe Code · PAYG");
        assert_eq!(current.windows.len(), 2);
        assert_eq!(current.windows[0].label, "Weekly");
        assert_eq!(current.windows[0].percent, 20.0);
        assert_eq!(current.windows[0].resets_at_ms, 0);
        assert_eq!(current.windows[1].percent, 100.0);
    }

    #[test]
    fn separates_no_allowance_from_a_malformed_response() {
        for response in [
            json!({"vibe_budget": null}),
            json!({"vibe_budget": {"included": false, "initial_budget": 100}}),
            json!({"vibe_budget": {"initial_budget": 0}}),
        ] {
            let provider = budget_provider(&response, None).unwrap();
            assert_eq!(provider.empty, NO_ALLOWANCE);
            assert!(provider.windows.is_empty());
        }
        assert!(budget_provider(&json!({"vibe_budget": {"included": true}}), None).is_err());
    }

    #[test]
    fn displays_the_reported_subscription_even_without_an_allowance() {
        for (name, expected) in [
            ("FREE", "Free"),
            (" individual ", "Pro"),
            ("MAX", "Max"),
            ("EDU", "Student"),
            ("TEAM", "Team"),
        ] {
            let subscription = serde_json::from_value(json!({"plan_name": name})).unwrap();
            let provider =
                budget_provider(&json!({"vibe_budget": null}), Some(&subscription)).unwrap();
            assert_eq!(provider.plan, expected);
            assert_eq!(provider.empty, NO_ALLOWANCE);
        }
    }

    #[test]
    fn subscription_payg_overrides_the_budget_flag_and_unknown_names_fall_back() {
        let budget = json!({"payg_enabled": true});
        let mut subscription = Subscription {
            plan_name: "MAX".into(),
            vibe_payg_enabled: Some(false),
        };
        assert_eq!(plan_label(Some(&subscription), Some(&budget)), "Max");
        subscription.vibe_payg_enabled = Some(true);
        assert_eq!(plan_label(Some(&subscription), Some(&budget)), "Max · PAYG");
        subscription.plan_name = "UNRECOGNIZED".into();
        assert_eq!(
            plan_label(Some(&subscription), Some(&budget)),
            "Vibe Code · PAYG"
        );
    }

    #[test]
    fn reads_vibes_dotenv_key_and_rejects_expired_or_incomplete_browser_sign_ins() {
        assert_eq!(
            dotenv_key("OTHER=ignore\nexport MISTRAL_API_KEY = 'example-key' # comment\n"),
            Some("example-key")
        );
        let token = json!({
            "id_token": "example-token",
            "id_token_expires_at": 100,
            "tenant": {"organization_id": "org", "workspace_id": "work"}
        });
        assert!(matches!(
            browser_credential(&token.to_string(), 60.0),
            Ok(Credential::Browser { .. })
        ));
        assert!(browser_credential(&token.to_string(), 70.0).is_err());
        assert!(browser_credential(r#"{"id_token":"example-token"}"#, 0.0).is_err());
    }
}
