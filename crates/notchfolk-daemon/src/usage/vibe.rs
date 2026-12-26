// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

//! The Vibe Code allowance, from the same billing endpoint as Vibe's /usage.

use std::io::{self, Read};
use std::path::PathBuf;
use std::time::Duration;

use serde_json::Value;
use tokio::process::Command;

use super::{Provider, Window, rfc3339_ms, run_quota_cli};
use crate::clock::now_ms;

const BUDGET: &str = "https://api.mistral.ai/v1/billing/budget";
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
        return Some(read_budget(Credential::Key(key)));
    }
    let installed = home.as_ref().is_some_and(|home| home.is_dir())
        || crate::assistant::Provider::Vibe.program().is_some();
    if !installed {
        return None;
    }
    Some(match keyring_credential() {
        Ok(Some(credential)) => read_budget(credential),
        Ok(None) => Ok(empty(SIGN_IN)),
        Err(note) => Ok(empty(note)),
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

fn read_budget(credential: Credential) -> Result<Provider, &'static str> {
    let request = crate::http::get(BUDGET, Duration::from_secs(10))
        .config()
        .max_redirects(0)
        .build()
        .header("Accept", "application/json");
    let request = match credential {
        Credential::Key(key) => request.header("Authorization", format!("Bearer {key}")),
        Credential::Browser {
            token,
            organization,
            workspace,
        } => request
            .header("Authorization", format!("Bearer {token}"))
            .header("x-external-organization-id", organization)
            .header("x-external-workspace-id", workspace),
    };
    let mut reply = match request.call() {
        Ok(reply) if reply.status().is_success() => reply,
        Err(ureq::Error::StatusCode(401)) => return Ok(empty(SIGN_IN)),
        Err(ureq::Error::StatusCode(403)) => {
            return Ok(empty("Vibe needs permission to view organization usage"));
        }
        Err(ureq::Error::StatusCode(404)) => return Ok(empty(NO_ALLOWANCE)),
        _ => return Err(UNAVAILABLE),
    };
    let value = reply
        .body_mut()
        .with_config()
        .limit(64 * 1024)
        .read_json()
        .map_err(|_| UNAVAILABLE)?;
    budget_provider(&value)
}

fn empty(message: &str) -> Provider {
    Provider {
        empty: message.into(),
        ..shell()
    }
}

fn budget_provider(value: &Value) -> Result<Provider, &'static str> {
    let budget = value.as_object().ok_or(UNAVAILABLE)?.get("vibe_budget");
    let Some(budget) = budget.filter(|budget| !budget.is_null()) else {
        return Ok(empty(NO_ALLOWANCE));
    };
    let included = budget["included"]
        .as_bool()
        .or_else(|| budget["initial_budget"].as_f64().map(|amount| amount > 0.0))
        .ok_or(UNAVAILABLE)?;
    if !included {
        return Ok(empty(NO_ALLOWANCE));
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
        plan: if budget["payg_enabled"].as_bool() == Some(true) {
            "Vibe Code · PAYG"
        } else {
            "Vibe Code"
        }
        .into(),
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
        let legacy = budget_provider(&json!({"vibe_budget": {
            "initial_budget": 25,
            "usage_percentage": 15.5,
            "reset_at": "2027-01-01T00:00:00Z"
        }}))
        .unwrap();
        assert_eq!(legacy.windows.len(), 1);
        assert_eq!(legacy.windows[0].label, "Monthly");
        assert_eq!(legacy.windows[0].percent, 15.5);
        assert_eq!(legacy.windows[0].resets_at_ms, 1_798_761_600_000);

        let current = budget_provider(&json!({"vibe_budget": {
            "included": true,
            "usage_percentage": 112,
            "payg_enabled": true,
            "windows": [
                {"name": "week", "usage_percentage": "invalid"},
                {"name": "week", "usage_percentage": 20, "resets_at": null},
                {"name": "month", "usage_percentage": 112}
            ]
        }}))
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
            let provider = budget_provider(&response).unwrap();
            assert_eq!(provider.empty, NO_ALLOWANCE);
            assert!(provider.windows.is_empty());
        }
        assert!(budget_provider(&json!({"vibe_budget": {"included": true}})).is_err());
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
