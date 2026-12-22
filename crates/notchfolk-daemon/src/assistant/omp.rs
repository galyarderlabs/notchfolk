// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

//! Oh My Pi's newline-delimited RPC runtime. OMP's native coding tools stay enabled; Notchfolk executes its
//! separate desktop actions from the assistant's answer/action format.

use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;

use anyhow::{Context, bail};
use serde_json::{Value, json};
use tokio::io::AsyncWriteExt;
use tokio::process::{ChildStdin, ChildStdout, Command};
use tokio::sync::mpsc::UnboundedSender;

use super::answer::Answer;
use super::brain::{Thinking, ThinkingCapabilities};
use super::child::{self, Events, Group};

static NEXT: AtomicU64 = AtomicU64::new(1);
const EFFORT_LEVELS: [&str; 7] = [
    "minimal",
    "low",
    "medium",
    "high",
    "xhigh",
    "max",
    "persistent",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Listed {
    pub id: String,
    pub name: String,
    pub thinking_levels: Vec<String>,
    pub thinking_default: String,
    pub current: bool,
}

pub struct Omp {
    _child: Group,
    stdin: ChildStdin,
    events: Events<ChildStdout>,
    session_dir: PathBuf,
    request: u64,
}

impl Omp {
    pub async fn start(
        program: &Path,
        model: &str,
        thinking: &Thinking,
        capabilities: Option<&ThinkingCapabilities>,
        resume: Option<&str>,
        workspace: &Path,
        instructions: &str,
    ) -> anyhow::Result<Self> {
        std::fs::create_dir_all(workspace)?;
        let session_dir = resume
            .map(PathBuf::from)
            .filter(|path| {
                path.is_dir()
                    && path.starts_with(workspace)
                    && path
                        .file_name()
                        .is_some_and(|name| name.to_string_lossy().starts_with("omp-"))
            })
            .unwrap_or_else(|| {
                let id = NEXT.fetch_add(1, Ordering::Relaxed);
                workspace.join(format!("omp-{}-{id}", std::process::id()))
            });
        std::fs::create_dir_all(&session_dir)?;
        let approval_config = approval_config(program, &session_dir, workspace).await?;
        let mut command = Command::new(program);
        // Keep OMP's tools, extensions, skills, and rules, but ask Notchfolk before
        // write/exec calls. rpc-ui sends those prompts through Notchfolk's alerts.
        command
            .args([
                "--mode",
                "rpc-ui",
                "--approval-mode",
                "always-ask",
                "--config",
            ])
            .arg(&approval_config)
            .args(["--append-system-prompt", instructions, "--session-dir"])
            .arg(&session_dir);
        if !model.is_empty() {
            command.args(["--model", model]);
        }
        thinking_args(&mut command, thinking, capabilities, resume);
        command
            .current_dir(workspace)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        let mut child =
            child::spawn(&mut command).context("could not start omp; is Oh My Pi installed?")?;
        let stdin = child.stdin.take().expect("piped stdin");
        let events = Events::new(child.stdout.take().expect("piped stdout"));
        let mut this = Self {
            _child: child,
            stdin,
            events,
            session_dir,
            request: 1,
        };
        this.wait_ready().await?;
        let response = this
            .command(json!({"type":"open_session", "sessionDir":this.session_dir}))
            .await?;
        if response["success"] != true {
            bail!(
                "Oh My Pi could not open its conversation: {}",
                response["error"].as_str().unwrap_or("unknown error")
            );
        }
        Ok(this)
    }

    async fn wait_ready(&mut self) -> anyhow::Result<()> {
        loop {
            let event = self.next().await?;
            if event["type"] == "ready" {
                return Ok(());
            }
            if event["type"] == "notice" {
                bail!(
                    "Oh My Pi failed to start: {}",
                    event["message"].as_str().unwrap_or("unknown error")
                );
            }
        }
    }

    async fn command(&mut self, mut command: Value) -> anyhow::Result<Value> {
        let id = format!("notchfolk-{}", self.request);
        self.request += 1;
        command["id"] = json!(id);
        self.stdin
            .write_all(format!("{}\n", command).as_bytes())
            .await
            .context("could not write to Oh My Pi")?;
        loop {
            let event = self.next().await?;
            if event["type"] == "response" && event["id"] == id {
                return Ok(event);
            }
        }
    }

    async fn next(&mut self) -> anyhow::Result<Value> {
        self.events
            .next(&["\"type\""])
            .await?
            .ok_or_else(|| anyhow::anyhow!("Oh My Pi closed its RPC stream"))
    }

    pub async fn warm(&mut self) -> anyhow::Result<()> {
        Ok(())
    }

    pub async fn ask(
        &mut self,
        prompt: &str,
        activity: Option<&UnboundedSender<String>>,
        draft: Option<&UnboundedSender<String>>,
    ) -> anyhow::Result<Answer> {
        let id = format!("notchfolk-prompt-{}", self.request);
        self.request += 1;
        let frame = json!({"id":id, "type":"prompt", "message":prompt});
        self.stdin
            .write_all(format!("{frame}\n").as_bytes())
            .await
            .context("could not write to Oh My Pi")?;
        let mut output = String::new();
        let mut assistant_end = String::new();
        loop {
            let event = self.next().await?;
            match event["type"].as_str().unwrap_or_default() {
                "message_update" => {
                    let update = &event["assistantMessageEvent"];
                    if let Some(delta) = update["delta"]
                        .as_str()
                        .filter(|_| update["type"] == "text_delta")
                    {
                        output.push_str(delta);
                        if let Some(draft) = draft {
                            draft.send(output.clone()).ok();
                        }
                    }
                }
                "message_end" => {
                    if event["message"]["role"] == "assistant" {
                        let text = message_text(&event["message"]);
                        if !text.is_empty() {
                            assistant_end = text;
                        }
                    }
                }
                "tool_execution_start" => {
                    if let Some(activity) = activity {
                        let name = event["toolName"].as_str().unwrap_or("tool");
                        activity.send(format!("Oh My Pi is using {name}…")).ok();
                    }
                }
                "extension_ui_request" => {
                    self.handle_ui_request(&event).await?;
                }
                "prompt_result" if event["id"] == id => {
                    if event["status"] != "completed" {
                        bail!(
                            "Oh My Pi prompt {}: {}",
                            event["status"].as_str().unwrap_or("failed"),
                            event["error"]["message"].as_str().unwrap_or("no details")
                        );
                    }
                    let text = if assistant_end.is_empty() {
                        output
                    } else {
                        assistant_end
                    };
                    if text.trim().is_empty() {
                        bail!("Oh My Pi returned no answer");
                    }
                    if let Some(draft) = draft {
                        draft.send(String::new()).ok();
                    }
                    return Ok(super::answer::from_text(&text));
                }
                "host_tool_call" | "host_uri_request" => {
                    bail!(
                        "Oh My Pi requested an RPC host interaction that Notchfolk does not support"
                    );
                }
                _ => {}
            }
        }
    }

    /// Answers OMP's native-tool approval dialog through Notchfolk's existing Claude/Codex alert flow.
    /// Other extension dialogs are cancelled safely; passive status and notification frames need no reply.
    async fn handle_ui_request(&mut self, event: &Value) -> anyhow::Result<()> {
        let Some(id) = event["id"].as_str() else {
            return Ok(());
        };
        let method = event["method"].as_str().unwrap_or_default();
        let response = match method {
            "select" | "confirm" if is_tool_approval(event) => {
                let Some(request) = tool_approval(event, &self.session_dir) else {
                    return self.cancel_ui_request(id).await;
                };
                let decision = crate::agents::hook::decide(&request)
                    .await
                    .unwrap_or_default();
                let allow = matches!(decision.as_str(), "allow" | "always");
                if method == "confirm" {
                    json!({"type":"extension_ui_response", "id":id, "confirmed":allow})
                } else if let Some(value) = approval_choice(&event["options"], allow) {
                    json!({"type":"extension_ui_response", "id":id, "value":value})
                } else {
                    json!({"type":"extension_ui_response", "id":id, "cancelled":true})
                }
            }
            // OMP extensions can ask their own questions. Notchfolk currently supports the dangerous-tool
            // approval flow; other dialogs are cancelled, while fire-and-forget UI updates are ignored.
            "select" | "confirm" | "input" | "editor" | "ask" => {
                return self.cancel_ui_request(id).await;
            }
            _ => return Ok(()),
        };
        self.stdin
            .write_all(format!("{response}\n").as_bytes())
            .await
            .context("could not answer Oh My Pi's approval prompt")
    }

    async fn cancel_ui_request(&mut self, id: &str) -> anyhow::Result<()> {
        let response = json!({"type":"extension_ui_response", "id":id, "cancelled":true});
        self.stdin
            .write_all(format!("{response}\n").as_bytes())
            .await
            .context("could not cancel an unsupported Oh My Pi dialog")
    }

    pub fn conversation(&self) -> Option<String> {
        Some(self.session_dir.to_string_lossy().into_owned())
    }

    pub async fn discover(program: &Path) -> anyhow::Result<Vec<Listed>> {
        let workspace = crate::store::data_dir().join("assistant");
        let mut omp = Self::start(
            program,
            "",
            &Thinking::ProviderDefault,
            None,
            None,
            &workspace,
            "",
        )
        .await?;
        let result: anyhow::Result<Vec<Listed>> = async {
            let mut models = omp.models().await?;
            let current = omp.current_model().await;
            merge_current_model(&mut models, current);
            Ok(models)
        }
        .await;
        let dir = omp.conversation();
        drop(omp);
        if let Some(dir) = dir {
            Self::forget(&dir);
        }
        result
    }

    async fn current_model(&mut self) -> Option<Listed> {
        let response = self.command(json!({"type": "get_state"})).await.ok()?;
        parse_current_model(&response)
    }

    /// Lists OMP's available models via `get_available_models` (see the
    /// Oh My Pi RPC reference): the command waits for background model
    /// discovery before returning, with each model's verified thinking ladder.
    pub async fn models(&mut self) -> anyhow::Result<Vec<Listed>> {
        let response = self
            .command(json!({"type": "get_available_models"}))
            .await?;
        if response["success"] != true {
            bail!(
                "Oh My Pi could not list models: {}",
                response["error"].as_str().unwrap_or("unknown error")
            );
        }
        Ok(parse_available_models(&response))
    }

    pub fn forget(id: &str) {
        let path = PathBuf::from(id);
        let owned = crate::store::data_dir().join("assistant");
        if !path.starts_with(owned)
            || !path
                .file_name()
                .is_some_and(|name| name.to_string_lossy().starts_with("omp-"))
        {
            return;
        }
        let _ = std::fs::remove_dir_all(path);
    }
}

fn thinking_args(
    command: &mut Command,
    thinking: &Thinking,
    capabilities: Option<&ThinkingCapabilities>,
    resume: Option<&str>,
) {
    if resume.is_some() {
        return;
    }
    let Thinking::Level(level) = thinking else {
        return;
    };
    let Some(capabilities) = capabilities else {
        return;
    };
    if capabilities
        .levels
        .iter()
        .any(|candidate| candidate == level)
    {
        command.args(["--thinking", level]);
    }
}

/// Notchfolk-run OMP sessions ask before writes and execution. Preserve OMP's explicit denies, but turn
/// an explicit bash allow into a prompt so native shell calls can be approved in Notchfolk.
async fn approval_config(
    program: &Path,
    session_dir: &Path,
    workspace: &Path,
) -> anyhow::Result<PathBuf> {
    let mut command = Command::new(program);
    command.args(["config", "get", "tools.approval"]);
    command.current_dir(workspace).kill_on_drop(true);
    if let Some(path) = child::path_for(program) {
        command.env("PATH", path);
    }
    let output = tokio::time::timeout(Duration::from_secs(5), command.output())
        .await
        .context("timed out reading Oh My Pi's tool approval settings")?
        .context("could not read Oh My Pi's tool approval settings")?;
    if !output.status.success() {
        bail!("Oh My Pi could not read its tool approval settings");
    }
    let mut policies: serde_json::Map<String, Value> = serde_json::from_slice(&output.stdout)
        .context("Oh My Pi returned invalid tool approval settings")?;
    if policies
        .get("bash")
        .and_then(Value::as_str)
        .is_none_or(|policy| !policy.eq_ignore_ascii_case("deny"))
    {
        policies.insert("bash".into(), json!("prompt"));
    }
    let path = session_dir.join("notchfolk-approval.json");
    std::fs::write(
        &path,
        serde_json::to_vec(&json!({"tools":{"approval":policies}}))?,
    )
    .context("could not write Notchfolk's Oh My Pi approval policy")?;
    Ok(path)
}

/// OMP labels its shell/file permission chooser `Allow tool: <name>` and puts the exact action on the next line.
fn is_tool_approval(event: &Value) -> bool {
    event["title"]
        .as_str()
        .and_then(|title| title.lines().next())
        .is_some_and(|line| line.trim_start().starts_with("Allow tool:"))
}

fn tool_approval(event: &Value, session_dir: &Path) -> Option<crate::agents::Request> {
    if !is_tool_approval(event) {
        return None;
    }
    let title = event["title"].as_str()?;
    let mut lines = title.lines();
    let tool = lines.next()?.trim().strip_prefix("Allow tool:")?.trim();
    let input = lines
        .map(str::trim)
        .map(|line| line.strip_prefix("Command:").unwrap_or(line).trim())
        .filter(|line| !line.is_empty())
        .collect::<Vec<_>>()
        .join("\n");
    Some(crate::agents::Request {
        provider: "omp".into(),
        session: session_dir.to_string_lossy().into_owned(),
        tool: tool.into(),
        input,
        ..crate::agents::Request::default()
    })
}

fn approval_choice(options: &Value, allow: bool) -> Option<String> {
    options.as_array()?.iter().find_map(|option| {
        let label = option.as_str()?;
        let matches = if allow {
            matches!(label.to_lowercase().as_str(), "approve" | "allow")
        } else {
            label.eq_ignore_ascii_case("deny")
        };
        matches.then(|| label.to_owned())
    })
}

/// Reads a `get_available_models` response into picker values. The wire
/// schema wraps the catalog as `data.models` of `ModelInfo` records
/// (`provider`, `id`, `name`, ...); a bare array is accepted too, so an older
/// server shape still yields a list instead of an error. Entries without an
/// id are skipped; the value is `provider/id` when a provider is present.
fn parse_available_models(response: &Value) -> Vec<Listed> {
    let models = response["data"]["models"]
        .as_array()
        .or_else(|| response["data"].as_array())
        .or_else(|| response["models"].as_array());
    let Some(models) = models else {
        return Vec::new();
    };
    models
        .iter()
        .filter_map(|model| parse_listed_model(model, false))
        .collect()
}

fn parse_current_model(response: &Value) -> Option<Listed> {
    if response["success"] != true {
        return None;
    }
    parse_listed_model(&response["data"]["model"], true)
}

fn merge_current_model(models: &mut Vec<Listed>, current: Option<Listed>) {
    let Some(current) = current else {
        return;
    };
    for model in models.iter_mut() {
        model.current = false;
    }
    if let Some(existing) = models.iter_mut().find(|model| model.id == current.id) {
        *existing = current;
    } else {
        models.push(current);
    }
}

fn parse_listed_model(model: &Value, current: bool) -> Option<Listed> {
    let model_id = model["id"].as_str().filter(|id| !id.is_empty())?;
    let id = match model["provider"].as_str().filter(|p| !p.is_empty()) {
        Some(provider) => format!("{provider}/{model_id}"),
        None => model_id.to_owned(),
    };
    let name = model["name"]
        .as_str()
        .filter(|name| !name.is_empty())
        .unwrap_or(&id)
        .to_owned();
    let thinking = &model["thinking"];
    let verified = model["reasoning"].as_bool() == Some(true)
        && matches!(thinking["unverified"], Value::Null | Value::Bool(false));
    let mut thinking_levels = Vec::new();
    if verified {
        for level in thinking["efforts"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .map(str::trim)
            .filter(|level| !level.is_empty())
            .filter(|level| EFFORT_LEVELS.contains(level))
        {
            if !thinking_levels.iter().any(|existing| existing == level) {
                thinking_levels.push(level.to_owned());
            }
        }
    }
    let thinking_default = thinking["defaultLevel"]
        .as_str()
        .filter(|default| thinking_levels.iter().any(|level| level == default))
        .unwrap_or_default()
        .to_owned();
    Some(Listed {
        id,
        name,
        thinking_levels,
        thinking_default,
        current,
    })
}

fn message_text(message: &Value) -> String {
    match &message["content"] {
        Value::String(text) => text.clone(),
        Value::Array(parts) => parts
            .iter()
            .filter_map(|part| part["text"].as_str())
            .collect(),
        _ => String::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_the_wire_catalog_shape() {
        let response = json!({
            "type": "response", "id": "notchfolk-1", "command": "get_available_models", "success": true,
            "data": {"models": [
                {"id": "claude-sonnet-4-5", "name": "Claude Sonnet", "api": "anthropic",
                 "provider": "anthropic", "baseUrl": "", "reasoning": false, "input": ["text"],
                 "contextWindow": null, "maxTokens": null},
                {"id": "gpt-5", "name": "GPT-5", "api": "openai", "provider": "openai",
                 "baseUrl": "", "reasoning": false, "input": ["text"],
                 "contextWindow": null, "maxTokens": null},
                {"name": "No id, skipped", "provider": "anthropic"}
            ]}
        });
        let models = parse_available_models(&response);
        let ids: Vec<&str> = models.iter().map(|model| model.id.as_str()).collect();
        assert_eq!(ids, ["anthropic/claude-sonnet-4-5", "openai/gpt-5"]);
    }

    #[test]
    fn parses_a_bare_array_and_ignores_unknown_shapes() {
        let bare = json!({"data": [{"id": "x-1"}]});
        let models = parse_available_models(&bare);
        assert_eq!(models[0].id, "x-1");
        assert!(parse_available_models(&json!({"data": {}})).is_empty());
        assert!(parse_available_models(&json!({})).is_empty());
    }

    #[test]
    fn reads_only_verified_thinking_ladders() {
        let response = json!({"data": {"models": [
            {"id": "reasoning", "provider": "p", "name": "Reasoning", "reasoning": true,
             "thinking": {"efforts": ["low", "medium", "high", "low", "", 3, "turbo", "--config"], "defaultLevel": "medium"}},
            {"id": "unverified", "provider": "p", "reasoning": true,
             "thinking": {"efforts": ["high"], "unverified": true}},
            {"id": "plain", "provider": "p", "reasoning": false,
             "thinking": {"efforts": ["high"]}},
            {"id": "unknown", "provider": "p", "reasoning": true}
        ]}});
        let models = parse_available_models(&response);
        assert_eq!(models[0].thinking_levels, ["low", "medium", "high"]);
        assert_eq!(models[0].thinking_default, "medium");
        assert!(models[1].thinking_levels.is_empty());
        assert!(models[2].thinking_levels.is_empty());
        assert!(models[3].thinking_levels.is_empty());
    }

    #[test]
    fn reads_the_current_models_thinking() {
        let state = json!({"success": true, "data": {"model": {
            "id": "gpt-6", "provider": "openai", "name": "GPT-6", "reasoning": true,
            "thinking": {"efforts": ["low", "high"], "defaultLevel": "high"}
        }}});
        let current = parse_current_model(&state).unwrap();
        assert_eq!(current.id, "openai/gpt-6");
        assert_eq!(current.thinking_levels, ["low", "high"]);
        assert_eq!(current.thinking_default, "high");
        assert!(current.current);
        assert!(parse_current_model(&json!({"success": false})).is_none());
    }

    #[test]
    fn current_model_replaces_or_joins_the_catalog_without_duplicates() {
        fn listed(id: &str, name: &str, current: bool) -> Listed {
            Listed {
                id: id.into(),
                name: name.into(),
                thinking_levels: Vec::new(),
                thinking_default: String::new(),
                current,
            }
        }

        let mut models = vec![listed("openai/gpt-6", "GPT-6", false)];
        let mut current = listed("openai/gpt-6", "GPT-6 live", true);
        current.thinking_levels = vec!["high".into()];
        merge_current_model(&mut models, Some(current));
        assert_eq!(models.len(), 1);
        assert_eq!(models[0].name, "GPT-6 live");
        assert_eq!(models[0].thinking_levels, ["high"]);
        assert!(models[0].current);
        merge_current_model(
            &mut models,
            Some(listed("anthropic/claude", "Claude", true)),
        );
        assert_eq!(models.len(), 2);
        assert!(!models[0].current);
        assert_eq!(models[1].id, "anthropic/claude");
        assert!(models[1].current);
    }

    #[test]
    fn passes_only_advertised_thinking_to_a_new_omp() {
        use super::super::brain::{Thinking, ThinkingCapabilities};

        fn args(
            thinking: &Thinking,
            capabilities: Option<&ThinkingCapabilities>,
            resume: Option<&str>,
        ) -> Vec<String> {
            let mut command = Command::new("omp");
            super::thinking_args(&mut command, thinking, capabilities, resume);
            command
                .as_std()
                .get_args()
                .map(|arg| arg.to_string_lossy().into_owned())
                .collect()
        }

        let capabilities = ThinkingCapabilities {
            levels: vec!["low".into(), "medium".into(), "high".into()],
            default: "medium".into(),
        };
        assert_eq!(
            args(&Thinking::Level("high".into()), Some(&capabilities), None),
            ["--thinking", "high"]
        );
        assert!(args(&Thinking::ProviderDefault, Some(&capabilities), None).is_empty());
        assert!(args(&Thinking::Level("max".into()), Some(&capabilities), None).is_empty());
        assert!(args(&Thinking::Level("high".into()), None, None).is_empty());
        assert!(
            args(
                &Thinking::Level("high".into()),
                Some(&capabilities),
                Some("session"),
            )
            .is_empty()
        );
    }
}
