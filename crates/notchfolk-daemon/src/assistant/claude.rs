// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

//! Claude Code (`claude`) in stream-json print mode, with the user's own sign-in: one process per
//! conversation, kept to the web tools, without the user's settings, hooks, memory or MCP servers.

use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Arc, Mutex};

use anyhow::{Context, bail};
use chrono::{DateTime, Local, NaiveDate};
use serde::Deserialize;
use serde_json::Value;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{ChildStdin, ChildStdout, Command};
use tokio::sync::mpsc::UnboundedSender;

use super::answer::{Answer, SCHEMA};
use super::brain::{Thinking, ThinkingCapabilities};
use super::child::{self, Events, Group};

/// The tools it may use: the web, nothing on this computer.
const TOOLS: &str = "WebSearch,WebFetch";
const STDERR_LINES: usize = 20;

/// A running `claude`, with the last lines of its stderr kept to explain a failure.
pub struct Claude {
    _child: Group,
    stdin: ChildStdin,
    events: Events<ChildStdout>,
    stderr: Arc<Mutex<VecDeque<String>>>,
    pub conversation: Option<String>,
}

fn effort_args(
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
    match capabilities {
        Some(capabilities) if !capabilities.levels.is_empty() => {
            if capabilities
                .levels
                .iter()
                .any(|candidate| candidate == level)
            {
                command.args(["--effort", level]);
            }
        }
        _ => {
            command.args(["--effort", super::brain::EFFORT]);
        }
    }
}

impl Claude {
    /// Starts Claude Code with Notchfolk's job (`instructions`) in place of its own coding-agent prompt.
    pub fn start(
        program: &Path,
        model: &str,
        thinking: &Thinking,
        capabilities: Option<&ThinkingCapabilities>,
        resume: Option<&str>,
        workspace: &Path,
        instructions: &str,
    ) -> anyhow::Result<Self> {
        std::fs::create_dir_all(workspace)?;
        let mut command = Command::new(program);
        command
            .args([
                "-p",
                "--input-format",
                "stream-json",
                "--output-format",
                "stream-json",
                "--verbose",
                // Its words as they come, for the island to show while it writes.
                "--include-partial-messages",
            ])
            .args(["--tools", TOOLS, "--allowedTools", TOOLS])
            // None of the user's settings, hooks, CLAUDE.md or MCP servers: only its sign-in, and how they
            // sign in (an API key helper, Bedrock or Vertex in their settings' `env`).
            .args(["--setting-sources", "", "--strict-mcp-config"])
            .args(["--system-prompt", instructions, "--json-schema", SCHEMA]);
        // A file only the user can read: on the command line, any user could read an API key in it.
        let sign_in = crate::store::data_dir().join("claude-sign-in.json");
        match sign_in_settings() {
            Some(json) => {
                write_sign_in(&sign_in, &json).context("could not hand Claude its sign-in")?;
                command.arg("--settings").arg(&sign_in);
            }
            None => {
                std::fs::remove_file(&sign_in).ok();
            }
        }
        if !model.is_empty() {
            command.args(["--model", model]);
        }
        if let Some(id) = resume {
            command.args(["--resume", id]);
        }
        // The user's own effort setting is not read (no setting sources): Notchfolk's, for every model.
        effort_args(&mut command, thinking, capabilities, resume);
        command
            .current_dir(workspace)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        let mut child = child::spawn(&mut command)
            .context("could not start claude; is Claude Code installed?")?;
        let stdin = child.stdin.take().expect("piped stdin");
        let events = Events::new(child.stdout.take().expect("piped stdout"));
        let stderr = Arc::new(Mutex::new(VecDeque::new()));
        let mut lines = BufReader::new(child.stderr.take().expect("piped stderr")).lines();
        let kept = stderr.clone();
        tokio::spawn(async move {
            while let Ok(Some(line)) = lines.next_line().await {
                let mut kept = kept.lock().unwrap();
                if kept.len() == STDERR_LINES {
                    kept.pop_front();
                }
                kept.push_back(line);
            }
        });
        Ok(Self {
            _child: child,
            stdin,
            events,
            stderr,
            conversation: resume.map(str::to_owned),
        })
    }

    /// One turn; an error carries what Claude Code printed to stderr meanwhile.
    pub async fn ask(
        &mut self,
        prompt: &str,
        activity: Option<&UnboundedSender<String>>,
        draft: Option<&UnboundedSender<String>>,
    ) -> anyhow::Result<Answer> {
        self.ask_with_images(prompt, &[], activity, draft).await
    }

    /// One turn with PNG images attached before the text in Claude Code's stream-JSON content array.
    pub async fn ask_with_images(
        &mut self,
        prompt: &str,
        images: &[PathBuf],
        activity: Option<&UnboundedSender<String>>,
        draft: Option<&UnboundedSender<String>>,
    ) -> anyhow::Result<Answer> {
        self.stderr.lock().unwrap().clear();
        self.turn(prompt, images, activity, draft)
            .await
            .map_err(|err| {
                let stderr = Vec::from(self.stderr.lock().unwrap().clone()).join(" | ");
                if stderr.is_empty() {
                    err
                } else {
                    err.context(stderr)
                }
            })
    }

    /// Sends the prompt and reads events until the result, passing on steps and the draft as they come.
    async fn turn(
        &mut self,
        prompt: &str,
        images: &[PathBuf],
        activity: Option<&UnboundedSender<String>>,
        draft: Option<&UnboundedSender<String>>,
    ) -> anyhow::Result<Answer> {
        let payload =
            message_with_images(prompt, images).context("could not read attached image")?;
        // Claude Code that quit at once (signed out) still left its reason on stdout: read it then.
        let sent = self.stdin.write_all(payload.as_bytes()).await;
        // Its first event and its answer carry the conversation's id; tool results, the bulk, are skipped.
        // Its answer is written into the StructuredOutput tool: that JSON, as it comes, is the draft.
        let words: &[&str] = &[
            "\"init\"",
            "\"result\"",
            "\"tool_use\"",
            "\"input_json_delta\"",
        ];
        let mut written = String::new();
        let mut shown = String::new();
        while let Some(event) = self.events.next(words).await? {
            if let Some(id) = event["session_id"].as_str() {
                self.conversation = Some(id.to_owned());
            }
            match event["type"].as_str() {
                Some("result") => return parse_result(&event),
                Some("stream_event") => {
                    let delta = &event["event"]["delta"];
                    if delta["type"] == "input_json_delta" {
                        written.push_str(delta["partial_json"].as_str().unwrap_or_default());
                        if let (Some(draft), Some(say)) =
                            (draft, super::answer::partial_say(&written))
                            && say != shown
                        {
                            draft.send(say.clone()).ok();
                            shown = say;
                        }
                    } else if event["event"]["type"] == "content_block_start" {
                        written.clear();
                    }
                }
                Some("assistant") => {
                    if let Some(activity) = activity {
                        steps(&event).into_iter().for_each(|step| {
                            activity.send(step).ok();
                        });
                    }
                }
                _ => {}
            }
        }
        sent.context("claude stopped")?;
        bail!("claude stopped")
    }
}

/// A request as Claude Code reads it on stdin: one line of JSON, with the original text-only shape.
fn message(prompt: &str) -> String {
    let message =
        serde_json::json!({"type": "user", "message": {"role": "user", "content": prompt}});
    format!("{message}\n")
}

/// A request with attached PNG images as Claude Code reads it on stdin: image parts, then the text part.
fn message_with_images(prompt: &str, images: &[PathBuf]) -> std::io::Result<String> {
    if images.is_empty() {
        return Ok(message(prompt));
    }
    let mut content = Vec::with_capacity(images.len() + 1);
    for path in images {
        let bytes = std::fs::read(path)?;
        content.push(serde_json::json!({
            "type": "image",
            "source": {
                "type": "base64",
                "media_type": "image/png",
                "data": encode_base64(&bytes),
            }
        }));
    }
    content.push(serde_json::json!({"type": "text", "text": prompt}));
    let message =
        serde_json::json!({"type": "user", "message": {"role": "user", "content": content}});
    Ok(format!("{message}\n"))
}

/// Standard base64, without pulling a second implementation into this small wire formatter.
pub(super) fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = u32::from(chunk[0]);
        let b1 = chunk.get(1).copied().map_or(0, u32::from);
        let b2 = chunk.get(2).copied().map_or(0, u32::from);
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3f) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((triple >> 6) & 0x3f) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(triple & 0x3f) as usize] as char
        } else {
            '='
        });
    }
    out
}

/// What Claude starts doing in a message, for the island: its web searches and the pages it reads.
fn steps(event: &Value) -> Vec<String> {
    let Some(content) = event["message"]["content"].as_array() else {
        return Vec::new();
    };
    content
        .iter()
        .filter(|part| part["type"] == "tool_use")
        .filter_map(|tool| match tool["name"].as_str()? {
            "WebSearch" => Some(match tool["input"]["query"].as_str() {
                Some(query) => format!("Searching the web for “{query}”…"),
                None => "Searching the web…".into(),
            }),
            "WebFetch" => {
                let url = tool["input"]["url"].as_str().unwrap_or_default();
                let host = url
                    .split("://")
                    .nth(1)
                    .and_then(|rest| rest.split('/').next());
                Some(format!("Reading {}…", host.unwrap_or("a page")))
            }
            _ => None,
        })
        .collect()
}

/// The answer from the `result` event: its structured output, else its plain text.
fn parse_result(event: &Value) -> anyhow::Result<Answer> {
    if event["is_error"].as_bool() == Some(true) || event["subtype"] != "success" {
        let reason = event["result"]
            .as_str()
            .or(event["error"].as_str())
            .unwrap_or("claude failed")
            .to_owned();
        bail!("{reason}");
    }
    if let Ok(answer) = Answer::deserialize(&event["structured_output"]) {
        return Ok(answer);
    }
    Ok(super::answer::from_text(
        event["result"].as_str().unwrap_or_default(),
    ))
}

/// `$CLAUDE_CONFIG_DIR`, else `~/.claude`: where Claude Code keeps its sign-in, settings and chats.
pub fn config_dir() -> PathBuf {
    std::env::var_os("CLAUDE_CONFIG_DIR")
        .filter(|dir| !dir.is_empty())
        .map_or_else(
            || dirs::home_dir().unwrap_or_default().join(".claude"),
            PathBuf::from,
        )
}

/// The parts of the user's settings.json that say how they sign in, as `--settings` JSON, if any.
fn sign_in_settings() -> Option<String> {
    let text = std::fs::read_to_string(config_dir().join("settings.json")).ok()?;
    let settings: Value = serde_json::from_str(&text).ok()?;
    let kept: serde_json::Map<String, Value> = SIGN_IN_KEYS
        .iter()
        .filter_map(|key| Some(((*key).to_owned(), settings.get(*key)?.clone())))
        .collect();
    (!kept.is_empty()).then(|| Value::Object(kept).to_string())
}

/// Writes `json` to `path` made anew, so it is the user's alone whatever an older file was.
fn write_sign_in(path: &Path, json: &str) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        crate::store::create_private_dir(dir)?;
    }
    match std::fs::remove_file(path) {
        Err(err) if err.kind() != std::io::ErrorKind::NotFound => return Err(err),
        _ => {}
    }
    crate::store::write_private(path, json.as_bytes())
}

const SIGN_IN_KEYS: &[&str] = &[
    "env",
    "apiKeyHelper",
    "awsAuthRefresh",
    "awsCredentialExport",
    "forceLoginMethod",
];

/// Whether Claude Code has a way to sign in: its own sign-in, an API key, or a cloud it is set to use.
pub fn signed_in() -> bool {
    config_dir().join(".credentials.json").exists() || uses_api_key()
}

/// Whether it signs in with an API key or a cloud (Bedrock, Vertex), from notchfolkd's environment or the
/// user's settings, rather than with a Claude plan.
pub fn uses_api_key() -> bool {
    let env_says = [
        "ANTHROPIC_API_KEY",
        "ANTHROPIC_AUTH_TOKEN",
        "CLAUDE_CODE_USE_BEDROCK",
        "CLAUDE_CODE_USE_VERTEX",
    ]
    .iter()
    .any(|name| std::env::var_os(name).is_some_and(|value| !value.is_empty()));
    let settings_say = sign_in_settings().is_some_and(|json| {
        [
            "apiKeyHelper",
            "ANTHROPIC_API_KEY",
            "ANTHROPIC_AUTH_TOKEN",
            "CLAUDE_CODE_USE_",
        ]
        .iter()
        .any(|key| json.contains(key))
    });
    env_says || settings_say
}

/// Claude Code's own state (the account, its plan): `.claude.json` in `$CLAUDE_CONFIG_DIR`, else in home.
pub fn state_file() -> PathBuf {
    std::env::var_os("CLAUDE_CONFIG_DIR")
        .filter(|dir| !dir.is_empty())
        .map_or_else(|| dirs::home_dir().unwrap_or_default(), PathBuf::from)
        .join(".claude.json")
}

/// Where Claude Code keeps the conversations it had in Notchfolk's workspace (and only those).
fn store() -> Option<PathBuf> {
    let workspace = crate::store::data_dir().join("assistant");
    // Claude Code names a project's folder after its path, every character but letters and digits a dash.
    let name: String = workspace
        .to_string_lossy()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    Some(config_dir().join("projects").join(name))
}

/// Deletes Notchfolk's Claude conversation `id` now (an id as Claude makes them, never a path).
pub fn forget(id: &str) {
    if id.is_empty() || !id.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
        return;
    }
    if let Some(dir) = store() {
        std::fs::remove_file(dir.join(format!("{id}.jsonl"))).ok();
    }
}

/// Deletes Notchfolk's Claude conversations last changed before `today`.
pub fn prune(today: NaiveDate) {
    let Some(entries) = store().and_then(|dir| std::fs::read_dir(dir).ok()) else {
        return;
    };
    for entry in entries.flatten() {
        let old = entry
            .metadata()
            .and_then(|meta| meta.modified())
            .is_ok_and(|time| DateTime::<Local>::from(time).date_naive() < today);
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if !old || kind.is_symlink() {
            continue;
        }
        // A conversation is `<id>.jsonl`, and a `<id>/` folder beside it for what its tools kept.
        if kind.is_dir() {
            std::fs::remove_dir_all(entry.path()).ok();
        } else if entry.path().extension().is_some_and(|e| e == "jsonl") {
            std::fs::remove_file(entry.path()).ok();
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn effort_is_verified_for_the_model_and_new_conversations_only() {
        use super::super::brain::{Thinking, ThinkingCapabilities};

        fn args(
            thinking: &Thinking,
            capabilities: Option<&ThinkingCapabilities>,
            resume: Option<&str>,
        ) -> Vec<String> {
            let mut command = Command::new("claude");
            super::effort_args(&mut command, thinking, capabilities, resume);
            command
                .as_std()
                .get_args()
                .map(|arg| arg.to_string_lossy().into_owned())
                .collect()
        }

        let current = ThinkingCapabilities {
            levels: vec![
                "low".into(),
                "medium".into(),
                "high".into(),
                "xhigh".into(),
                "max".into(),
            ],
            default: "medium".into(),
        };
        assert_eq!(
            args(&Thinking::Level("xhigh".into()), Some(&current), None),
            ["--effort", "xhigh"]
        );
        assert!(args(&Thinking::ProviderDefault, Some(&current), None).is_empty());
        assert!(
            args(
                &Thinking::Level("xhigh".into()),
                Some(&current),
                Some("conversation"),
            )
            .is_empty()
        );
        assert_eq!(
            args(&Thinking::Level("high".into()), None, None),
            ["--effort", "medium"]
        );
        assert_eq!(
            args(
                &Thinking::Level("high".into()),
                Some(&ThinkingCapabilities::default()),
                None,
            ),
            ["--effort", "medium"]
        );
        let legacy = ThinkingCapabilities {
            levels: vec!["low".into(), "medium".into(), "high".into(), "max".into()],
            default: "high".into(),
        };
        assert!(args(&Thinking::Level("xhigh".into()), Some(&legacy), None).is_empty());
        assert!(
            args(&Thinking::Level("medium".into()), Some(&legacy), None) == ["--effort", "medium"]
        );
    }

    #[test]
    fn its_sign_in_is_the_users_alone() {
        use std::os::unix::fs::PermissionsExt;
        let dir = std::env::temp_dir().join(format!("notchfolk-claude-{}", std::process::id()));
        let path = dir.join("claude-sign-in.json");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(&path, "old").unwrap();
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o644)).unwrap();
        write_sign_in(&path, r#"{"env":{"ANTHROPIC_API_KEY":"k"}}"#).unwrap();
        let mode = std::fs::metadata(&path).unwrap().permissions().mode();
        assert_eq!(mode & 0o777, 0o600);
        assert!(
            std::fs::read_to_string(&path)
                .unwrap()
                .contains("ANTHROPIC_API_KEY")
        );
        std::fs::remove_dir_all(dir).ok();
    }

    #[test]
    fn reads_claudes_answer_and_steps() {
        let done = json!({"type": "result", "subtype": "success", "is_error": false, "result": "{}",
            "structured_output": {"say": "Oke, aku bukain YouTube.", "actions": [{"type": "open_url", "url": "https://youtube.com"}]}});
        let answer = parse_result(&done).unwrap();
        assert_eq!(
            (answer.say.as_str(), answer.actions.len()),
            ("Oke, aku bukain YouTube.", 1)
        );
        let signed_out = json!({"type": "result", "subtype": "success", "is_error": true, "result": "Invalid API key · Please run /login"});
        assert!(
            parse_result(&signed_out)
                .unwrap_err()
                .to_string()
                .contains("/login")
        );
        let search = json!({"type": "assistant", "message": {"content": [{"type": "text", "text": "x"},
            {"type": "tool_use", "name": "WebSearch", "input": {"query": "cuaca jakarta"}}]}});
        assert_eq!(steps(&search), ["Searching the web for “cuaca jakarta”…"]);
    }

    #[test]
    fn image_messages_carry_base64_png_parts_then_text() {
        let dir =
            std::env::temp_dir().join(format!("notchfolk-claude-image-{}", std::process::id()));
        std::fs::remove_dir_all(&dir).ok();
        std::fs::create_dir_all(&dir).unwrap();
        let first = dir.join("first.png");
        let second = dir.join("second.png");
        std::fs::write(&first, b"\x89PNG\r\n\x1a\n").unwrap();
        std::fs::write(&second, [0, 1, 2, 253, 254, 255]).unwrap();

        let line = message_with_images("what is this?", &[first, second]).unwrap();
        assert!(line.ends_with('\n'));
        let wire: Value = serde_json::from_str(line.trim_end()).unwrap();
        let content = wire["message"]["content"].as_array().unwrap();
        assert_eq!(content.len(), 3);
        assert_eq!(content[0]["type"], "image");
        assert_eq!(content[0]["source"]["media_type"], "image/png");
        assert_eq!(content[0]["source"]["data"], "iVBORw0KGgo=");
        assert_eq!(content[1]["source"]["data"], "AAEC/f7/");
        assert_eq!(content[2], json!({"type": "text", "text": "what is this?"}));

        // No images means byte-for-byte the old text-only request, not an array with one text part.
        let plain = message_with_images("hello", &[]).unwrap();
        assert_eq!(plain, message("hello"));
        let plain: Value = serde_json::from_str(plain.trim_end()).unwrap();
        assert_eq!(plain["message"]["content"], "hello");
        assert_eq!(
            encode_base64(b"any carnal pleasure."),
            "YW55IGNhcm5hbCBwbGVhc3VyZS4="
        );
        assert_eq!(encode_base64(b"f"), "Zg==");
        assert_eq!(encode_base64(b"fo"), "Zm8=");
        std::fs::remove_dir_all(dir).ok();
    }

    #[test]
    fn keeps_to_notchfolks_own_conversations() {
        let dir = store().unwrap();
        assert!(dir.starts_with(dirs::home_dir().unwrap().join(".claude/projects")));
        // Named after Notchfolk's own workspace, wherever its data folder is (XDG_DATA_HOME moves it).
        let workspace = crate::store::data_dir().join("assistant");
        assert!(
            dir.to_string_lossy()
                .ends_with(&*workspace.to_string_lossy().replace(['/', '.'], "-")),
            "{}",
            dir.display()
        );
    }
}
