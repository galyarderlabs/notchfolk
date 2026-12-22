// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, SystemTime};

use anyhow::{Context, bail};
use serde_json::{Value, json};
use tokio::io::{AsyncWrite, AsyncWriteExt};
use tokio::process::{ChildStdin, ChildStdout, Command};
use tokio::sync::mpsc::UnboundedSender;

use super::answer::{Answer, partial_say};
use super::brain::{Thinking, ThinkingCapabilities};
use super::child::{self, Events, Group};

const MIN_VERSION: [u32; 3] = [3, 2, 1];
const VERSION_TIMEOUT: Duration = Duration::from_secs(10);
static VERSION: Mutex<Option<(PathBuf, SystemTime, [u32; 3])>> = Mutex::new(None);

#[derive(Clone)]
pub struct Models {
    pub default: String,
    pub default_name: String,
    pub models: Vec<(String, String)>,
    pub thinking: BTreeMap<String, ThinkingCapabilities>,
}

pub struct Vibe<R = ChildStdout, W = ChildStdin> {
    events: Events<R>,
    writer: W,
    _child: Option<Group>,
    request: u64,
    session: String,
    created_here: bool,
    workspace: PathBuf,
    capabilities: Value,
    catalog: Models,
    active_prompt: Option<u64>,
    pending_permissions: Vec<Value>,
    images: bool,
    #[cfg(test)]
    decision: Option<String>,
}

impl Vibe<ChildStdout, ChildStdin> {
    async fn connect(program: &Path, model: &str, workspace: &Path) -> anyhow::Result<Self> {
        check_version(program).await?;
        std::fs::create_dir_all(workspace)?;
        let mut command = Command::new(program);
        configure(&mut command, model);
        command
            .current_dir(workspace)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        let mut child = child::spawn(&mut command)
            .context("could not start vibe-acp; is Mistral Vibe 3.2.1 or newer installed?")?;
        let writer = child.stdin.take().expect("piped stdin");
        let events = Events::new(child.stdout.take().expect("piped stdout"));
        let mut this = Self::with_io(events, writer, workspace, Some(child));
        this.initialize().await?;
        Ok(this)
    }

    pub async fn start(
        program: &Path,
        model: &str,
        thinking: Thinking,
        resume: Option<&str>,
        workspace: &Path,
    ) -> anyhow::Result<Self> {
        let mut this = Self::connect(program, model, workspace).await?;
        this.open_session(model, resume, thinking).await?;
        Ok(this)
    }

    pub async fn models(program: &Path) -> anyhow::Result<Models> {
        let workspace = crate::store::data_dir().join("assistant");
        let mut this = Self::connect(program, "", &workspace).await?;
        this.open_session("", None, Thinking::ProviderDefault)
            .await?;
        let models = this.catalog.clone();
        let id = this.conversation().unwrap_or_default();
        this.delete(&id).await?;
        Ok(models)
    }

    pub fn forget(program: &Path, id: &str) {
        let program = program.to_owned();
        let id = id.to_owned();
        std::thread::spawn(move || {
            let result = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
                .map_err(anyhow::Error::from)
                .and_then(|runtime| {
                    runtime.block_on(async move {
                        let workspace = crate::store::data_dir().join("assistant");
                        let mut this = Self::connect(&program, "", &workspace).await?;
                        this.delete(&id).await.map(drop)
                    })
                });
            if let Err(error) = result {
                log::warn!("could not forget Mistral Vibe's conversation: {error:#}");
            }
        })
        .join()
        .ok();
    }

    pub fn prune(program: &Path, today: chrono::NaiveDate) {
        let program = program.to_owned();
        std::thread::spawn(move || {
            let result = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
                .map_err(anyhow::Error::from)
                .and_then(|runtime| {
                    runtime.block_on(async move {
                        let workspace = crate::store::data_dir().join("assistant");
                        let mut this = Self::connect(&program, "", &workspace).await?;
                        this.prune_sessions(today).await
                    })
                });
            if let Err(error) = result {
                log::warn!("could not prune Mistral Vibe's conversations: {error:#}");
            }
        })
        .join()
        .ok();
    }
}

impl<R, W> Vibe<R, W>
where
    R: tokio::io::AsyncRead + Unpin,
    W: AsyncWrite + Unpin,
{
    fn with_io(events: Events<R>, writer: W, workspace: &Path, child: Option<Group>) -> Self {
        Self {
            events,
            writer,
            _child: child,
            request: 1,
            session: String::new(),
            created_here: false,
            workspace: std::fs::canonicalize(workspace).unwrap_or_else(|_| workspace.to_owned()),
            capabilities: Value::Null,
            catalog: Models {
                default: String::new(),
                default_name: String::new(),
                models: Vec::new(),
                thinking: BTreeMap::new(),
            },
            active_prompt: None,
            pending_permissions: Vec::new(),
            images: false,
            #[cfg(test)]
            decision: None,
        }
    }

    #[cfg(test)]
    pub async fn open(&mut self, model: &str, resume: Option<&str>) -> anyhow::Result<()> {
        self.open_with_thinking(model, resume, Thinking::ProviderDefault)
            .await
    }

    #[cfg(test)]
    pub async fn open_with_thinking(
        &mut self,
        model: &str,
        resume: Option<&str>,
        thinking: Thinking,
    ) -> anyhow::Result<()> {
        self.initialize().await?;
        self.open_session(model, resume, thinking).await
    }

    async fn initialize(&mut self) -> anyhow::Result<()> {
        let initialized = self
            .call(
                "initialize",
                json!({
                    "protocolVersion": 1,
                    "clientCapabilities": {},
                    "clientInfo": {
                        "name": "Notchfolk",
                        "version": env!("CARGO_PKG_VERSION")
                    }
                }),
            )
            .await?;
        if initialized["protocolVersion"] != 1 {
            bail!(
                "Mistral Vibe spoke ACP version {}, not version 1",
                initialized["protocolVersion"]
            );
        }
        self.capabilities = initialized["agentCapabilities"].clone();
        self.images = self.capabilities["promptCapabilities"]["image"] == true;
        Ok(())
    }

    async fn open_session(
        &mut self,
        model: &str,
        resume: Option<&str>,
        thinking: Thinking,
    ) -> anyhow::Result<()> {
        let load = resume.filter(|_| self.capabilities["loadSession"] == true);
        let (method, params) = match load {
            Some(session) => (
                "session/load",
                json!({
                    "cwd": self.workspace,
                    "sessionId": session,
                    "mcpServers": []
                }),
            ),
            None => (
                "session/new",
                json!({"cwd": self.workspace, "mcpServers": []}),
            ),
        };
        let opened = self.call(method, params).await?;
        self.created_here = load.is_none();
        self.session = load.map_or_else(
            || opened["sessionId"].as_str().unwrap_or_default().to_owned(),
            str::to_owned,
        );
        if self.session.is_empty() {
            bail!("Mistral Vibe returned no session id");
        }
        self.catalog = parse_models(&opened);
        verify_session(&opened, model)?;
        if load.is_none() {
            self.apply_thinking(&opened, &thinking).await?;
        }
        Ok(())
    }

    async fn apply_thinking(&mut self, opened: &Value, thinking: &Thinking) -> anyhow::Result<()> {
        let Thinking::Level(level) = thinking else {
            return Ok(());
        };
        let Some(option) = thinking_option(opened) else {
            return Ok(());
        };
        if !offers_thinking(option, level) {
            return Ok(());
        }
        let response = self
            .call(
                "session/set_config_option",
                json!({
                    "sessionId": self.session,
                    "configId": "thinking",
                    "value": level
                }),
            )
            .await?;
        verify_thinking(&response, level)
    }

    pub fn conversation(&self) -> Option<String> {
        (!self.session.is_empty()).then(|| self.session.clone())
    }

    pub fn takes_images(&self) -> bool {
        self.images
    }

    pub async fn delete(&mut self, id: &str) -> anyhow::Result<bool> {
        if self.created_here && id == self.session {
            self.delete_known(id).await?;
            return Ok(true);
        }
        let found = self
            .sessions()
            .await?
            .iter()
            .any(|session| session["sessionId"] == id);
        if !found {
            return Ok(false);
        }
        self.delete_known(id).await?;
        Ok(true)
    }

    pub async fn prune_sessions(&mut self, today: chrono::NaiveDate) -> anyhow::Result<()> {
        for session in self.sessions().await? {
            let Some(id) = session["sessionId"].as_str() else {
                continue;
            };
            let old = session["updatedAt"]
                .as_str()
                .and_then(|updated| chrono::DateTime::parse_from_rfc3339(updated).ok())
                .is_some_and(|updated| updated.with_timezone(&chrono::Local).date_naive() < today);
            if old {
                self.delete_known(id).await?;
            }
        }
        Ok(())
    }

    async fn sessions(&mut self) -> anyhow::Result<Vec<Value>> {
        if !self.capabilities["sessionCapabilities"]["list"].is_object() {
            bail!("Mistral Vibe cannot list sessions");
        }
        let mut sessions = Vec::new();
        let mut cursor: Option<String> = None;
        let mut seen = std::collections::HashSet::new();
        for _ in 0..32 {
            let mut params = json!({"cwd": self.workspace});
            if let Some(cursor) = &cursor {
                params["cursor"] = json!(cursor);
            }
            let page = self.call("session/list", params).await?;
            sessions.extend(
                page["sessions"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter(|session| session["cwd"].as_str() == self.workspace.to_str())
                    .cloned(),
            );
            let next = page["nextCursor"]
                .as_str()
                .filter(|cursor| !cursor.is_empty())
                .map(str::to_owned);
            let Some(next) = next else {
                return Ok(sessions);
            };
            if !seen.insert(next.clone()) {
                bail!("Mistral Vibe repeated a session-list cursor");
            }
            cursor = Some(next);
        }
        bail!("Mistral Vibe returned too many session-list pages")
    }

    async fn delete_known(&mut self, id: &str) -> anyhow::Result<()> {
        if !self.capabilities["sessionCapabilities"]["delete"].is_object() {
            bail!("Mistral Vibe cannot delete sessions");
        }
        match self.call("session/delete", json!({"sessionId": id})).await {
            Err(error) if error.to_string().contains("-32002") => Ok(()),
            result => result.map(drop),
        }
    }

    pub async fn ask(
        &mut self,
        prompt: &str,
        activity: Option<&UnboundedSender<String>>,
        draft: Option<&UnboundedSender<String>>,
    ) -> anyhow::Result<Answer> {
        self.prompt(json!([{"type": "text", "text": prompt}]), activity, draft)
            .await
    }

    pub async fn ask_with_images(
        &mut self,
        prompt: &str,
        images: &[PathBuf],
        activity: Option<&UnboundedSender<String>>,
        draft: Option<&UnboundedSender<String>>,
    ) -> anyhow::Result<Answer> {
        if images.is_empty() {
            return self.ask(prompt, activity, draft).await;
        }
        if !self.images {
            bail!("Mistral Vibe can’t read pictures");
        }
        let mut content = Vec::new();
        for path in images {
            let bytes = tokio::fs::read(path)
                .await
                .with_context(|| format!("could not read {}", path.display()))?;
            content.push(json!({
                "type": "image",
                "mimeType": "image/png",
                "data": super::claude::encode_base64(&bytes)
            }));
        }
        content.push(json!({"type": "text", "text": prompt}));
        self.prompt(Value::Array(content), activity, draft).await
    }

    pub async fn cancel(&mut self) -> anyhow::Result<()> {
        let id = self.active_prompt.take();
        let pending = std::mem::take(&mut self.pending_permissions);
        if let Some(id) = id {
            self.send(json!({
                "jsonrpc": "2.0",
                "method": "session/cancel",
                "params": {"sessionId": self.session}
            }))
            .await?;
            for permission in pending {
                self.send(json!({
                    "jsonrpc": "2.0",
                    "id": permission,
                    "result": {"outcome": {"outcome": "cancelled"}}
                }))
                .await?;
            }
            let wait =
                tokio::time::timeout(std::time::Duration::from_secs(2), self.wait_cancelled(id))
                    .await;
            if let Ok(result) = wait {
                result?;
            }
        }
        Ok(())
    }

    async fn wait_cancelled(&mut self, id: u64) -> anyhow::Result<()> {
        loop {
            let message = self.next().await?;
            if message["id"].as_u64() == Some(id)
                && (message.get("result").is_some() || message.get("error").is_some())
            {
                result(message)?;
                return Ok(());
            }
            if message["method"] == "session/request_permission" {
                self.send(json!({
                    "jsonrpc": "2.0",
                    "id": message["id"],
                    "result": {"outcome": {"outcome": "cancelled"}}
                }))
                .await?;
            } else if message.get("method").is_some() && message.get("id").is_some() {
                self.reject_request(&message).await?;
            }
        }
    }

    async fn prompt(
        &mut self,
        content: Value,
        activity: Option<&UnboundedSender<String>>,
        draft: Option<&UnboundedSender<String>>,
    ) -> anyhow::Result<Answer> {
        let id = self.next_request();
        self.active_prompt = Some(id);
        let result = self
            .prompt_turn(
                id,
                json!({"sessionId": self.session, "prompt": content}),
                activity,
                draft,
            )
            .await;
        self.active_prompt = None;
        result
    }

    async fn prompt_turn(
        &mut self,
        id: u64,
        params: Value,
        activity: Option<&UnboundedSender<String>>,
        draft: Option<&UnboundedSender<String>>,
    ) -> anyhow::Result<Answer> {
        self.send(json!({
            "jsonrpc": "2.0",
            "id": id,
            "method": "session/prompt",
            "params": params
        }))
        .await?;
        let mut output = String::new();
        loop {
            let message = self.next().await?;
            if message["id"].as_u64() == Some(id)
                && (message.get("result").is_some() || message.get("error").is_some())
            {
                let result = result(message)?;
                if let Some(draft) = draft {
                    draft.send(String::new()).ok();
                }
                match result["stopReason"].as_str().unwrap_or_default() {
                    "end_turn" if !output.trim().is_empty() => {
                        return Ok(super::answer::from_text(&output));
                    }
                    "end_turn" => bail!("Mistral Vibe returned no answer"),
                    "cancelled" => bail!("Mistral Vibe cancelled the turn"),
                    "max_tokens" => bail!("Mistral Vibe reached its output limit"),
                    other => bail!("Mistral Vibe stopped the turn: {other}"),
                }
            }
            if message["method"] == "session/update"
                && message["params"]["sessionId"].as_str() == Some(&self.session)
            {
                let update = &message["params"]["update"];
                match update["sessionUpdate"].as_str().unwrap_or_default() {
                    "agent_message_chunk" => {
                        if let Some(text) = update["content"]["text"].as_str() {
                            output.push_str(text);
                            if let Some(draft) = draft {
                                draft.send(draft_text(&output)).ok();
                            }
                        }
                    }
                    "tool_call" | "tool_call_update" => {
                        if let Some(activity) = activity
                            && let Some(title) = update["title"].as_str()
                        {
                            activity.send(display(title)).ok();
                        }
                    }
                    _ => {}
                }
            }
            if message.get("method").is_some() && message.get("id").is_some() {
                self.handle_request(message).await?;
            }
        }
    }

    async fn call(&mut self, method: &str, params: Value) -> anyhow::Result<Value> {
        let id = self.next_request();
        self.send(json!({
            "jsonrpc": "2.0",
            "id": id,
            "method": method,
            "params": params
        }))
        .await?;
        loop {
            let message = self.next().await?;
            if message["id"].as_u64() == Some(id)
                && (message.get("result").is_some() || message.get("error").is_some())
            {
                return result(message);
            }
            if message.get("method").is_some() && message.get("id").is_some() {
                self.handle_request(message).await?;
            }
        }
    }

    async fn handle_request(&mut self, message: Value) -> anyhow::Result<()> {
        if message["method"] == "session/request_permission"
            && message["params"]["sessionId"].as_str() == Some(&self.session)
        {
            return self.permission(message).await;
        }
        self.reject_request(&message).await
    }

    async fn permission(&mut self, message: Value) -> anyhow::Result<()> {
        let id = message["id"].clone();
        self.pending_permissions.push(id.clone());
        let request = permission_request(&message, &self.workspace, &self.session);
        let decision = if super::tasks::shows_whole(&request.input, 300) {
            self.decide(&request).await
        } else {
            "deny".into()
        };
        let options = message["params"]["options"].as_array();
        let selected =
            permission_option(options, &decision).or_else(|| permission_option(options, "deny"));
        let outcome = match selected {
            Some(option) => json!({"outcome": "selected", "optionId": option}),
            None => json!({"outcome": "cancelled"}),
        };
        self.send(json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {"outcome": outcome}
        }))
        .await?;
        self.pending_permissions
            .retain(|pending| pending != &message["id"]);
        Ok(())
    }

    async fn decide(&self, request: &crate::agents::Request) -> String {
        #[cfg(test)]
        if let Some(decision) = &self.decision {
            if decision == "wait" {
                std::future::pending::<()>().await;
            }
            return decision.clone();
        }
        crate::agents::hook::decide(request)
            .await
            .unwrap_or_default()
    }

    async fn reject_request(&mut self, message: &Value) -> anyhow::Result<()> {
        self.send(json!({
            "jsonrpc": "2.0",
            "id": message["id"],
            "error": {"code": -32601, "message": "Method not found"}
        }))
        .await
    }

    fn next_request(&mut self) -> u64 {
        let id = self.request;
        self.request += 1;
        id
    }

    async fn send(&mut self, message: Value) -> anyhow::Result<()> {
        self.writer
            .write_all(format!("{message}\n").as_bytes())
            .await
            .context("could not write to Mistral Vibe")
    }

    async fn next(&mut self) -> anyhow::Result<Value> {
        self.events
            .next(&["\"jsonrpc\""])
            .await?
            .ok_or_else(|| anyhow::anyhow!("Mistral Vibe closed its ACP stream"))
    }
}

#[cfg(test)]
impl Vibe<tokio::io::DuplexStream, tokio::io::DuplexStream> {
    fn for_test(
        workspace: PathBuf,
    ) -> (
        Self,
        (
            tokio::io::BufReader<tokio::io::DuplexStream>,
            tokio::io::DuplexStream,
        ),
    ) {
        let (client_write, agent_read) = tokio::io::duplex(1024 * 1024);
        let (agent_write, client_read) = tokio::io::duplex(1024 * 1024);
        (
            Vibe::with_io(Events::new(client_read), client_write, &workspace, None),
            (tokio::io::BufReader::new(agent_read), agent_write),
        )
    }
}

fn permission_request(message: &Value, workspace: &Path, session: &str) -> crate::agents::Request {
    let call = &message["params"]["toolCall"];
    let options = message["params"]["options"]
        .as_array()
        .into_iter()
        .flatten();
    crate::agents::Request {
        provider: "vibe".into(),
        cwd: workspace.to_string_lossy().into_owned(),
        session: session.to_owned(),
        tool: call["name"]
            .as_str()
            .or_else(|| call["kind"].as_str())
            .unwrap_or("tool")
            .to_owned(),
        input: permission_input(call),
        always: options
            .into_iter()
            .any(|option| option["kind"] == "allow_always"),
        ..crate::agents::Request::default()
    }
}

fn permission_input(call: &Value) -> String {
    let raw = &call["rawInput"];
    let parsed = raw
        .as_str()
        .and_then(|text| serde_json::from_str::<Value>(text).ok())
        .unwrap_or_else(|| raw.clone());
    let input = match &parsed {
        Value::Null => String::new(),
        Value::String(text) => text.clone(),
        Value::Object(fields) => fields
            .iter()
            .map(|(key, value)| match value {
                Value::String(text) => format!("{key}: {text}"),
                other => format!("{key}: {other}"),
            })
            .collect::<Vec<_>>()
            .join(", "),
        other => other.to_string(),
    };
    let locations = call["locations"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|location| location["path"].as_str())
        .map(|path| format!("path: {path}"))
        .collect::<Vec<_>>()
        .join(", ");
    let input = [input, locations]
        .into_iter()
        .filter(|part| !part.is_empty())
        .collect::<Vec<_>>()
        .join(", ");
    if input.is_empty() {
        call["title"].as_str().unwrap_or_default().to_owned()
    } else {
        input
    }
}

fn permission_option(options: Option<&Vec<Value>>, decision: &str) -> Option<String> {
    let kind = match decision {
        "allow" => "allow_once",
        "always" => "allow_always",
        _ => "reject_once",
    };
    options?.iter().find_map(|option| {
        let id = option["optionId"].as_str()?;
        (option["kind"] == kind && !id.to_ascii_lowercase().contains("permanent"))
            .then(|| id.to_owned())
    })
}

fn version_key(program: &Path) -> Option<(PathBuf, SystemTime)> {
    let changed = std::fs::metadata(program)
        .and_then(|metadata| metadata.modified())
        .ok()?;
    Some((program.to_owned(), changed))
}

fn known_version(program: &Path) -> Option<[u32; 3]> {
    let key = version_key(program)?;
    VERSION
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_ref()
        .filter(|(path, changed, _)| *path == key.0 && *changed == key.1)
        .map(|(_, _, version)| *version)
}

pub async fn learn_version(program: &Path) {
    let _ = check_version(program).await;
}

async fn check_version(program: &Path) -> anyhow::Result<[u32; 3]> {
    if let Some(found) = known_version(program) {
        return supported(found, "");
    }
    let key = version_key(program);
    let mut command = Command::new(program);
    command
        .arg("--version")
        .stdin(Stdio::null())
        .stderr(Stdio::null());
    configure(&mut command, "");
    let output = child::output(&mut command, VERSION_TIMEOUT)
        .await
        .context("could not start vibe-acp")?
        .ok_or_else(|| anyhow::anyhow!("vibe-acp did not say its version in time"))?;
    let text = String::from_utf8_lossy(&output.stdout);
    if !output.status.success() {
        bail!("vibe-acp --version failed; reinstall Mistral Vibe 3.2.1 or newer");
    }
    let found =
        version(&text).ok_or_else(|| anyhow::anyhow!("vibe-acp returned no readable version"))?;
    if let Some((path, changed)) = key {
        *VERSION.lock().unwrap_or_else(PoisonError::into_inner) = Some((path, changed, found));
    }
    supported(found, &text)
}

fn supported(found: [u32; 3], text: &str) -> anyhow::Result<[u32; 3]> {
    if found < MIN_VERSION {
        bail!(
            "Mistral Vibe {} is too old; Notchfolk needs 3.2.1 or newer",
            display(text)
        );
    }
    Ok(found)
}

fn version(text: &str) -> Option<[u32; 3]> {
    let word = text.split_whitespace().find(|word| {
        word.trim_start_matches('v')
            .starts_with(|c: char| c.is_ascii_digit())
    })?;
    let mut parts = word.trim_start_matches('v').split('.').map(|part| {
        let digits: String = part.chars().take_while(char::is_ascii_digit).collect();
        digits.parse::<u32>().ok()
    });
    Some([
        parts.next()??,
        parts.next()??,
        parts.next().flatten().unwrap_or(0),
    ])
}

fn configure(command: &mut Command, model: &str) {
    command
        .env("VIBE_DEFAULT_AGENT", "default")
        .env("VIBE_DEFAULT_APPROVAL_POLICY", "ask")
        .env("VIBE_OUTSIDE_WORKDIR", "deny")
        .env("VIBE_BYPASS_TOOL_PERMISSIONS", "false")
        .env("VIBE_ENABLE_TELEMETRY", "false")
        .env("VIBE_ENABLE_MODEL_CATALOG", "true")
        .env("VIBE_ENABLE_UPDATE_CHECKS", "false")
        .env("VIBE_ENABLE_OTEL", "false");
    if !model.is_empty() {
        command.env("VIBE_ACTIVE_MODEL", model);
    }
}

fn result(message: Value) -> anyhow::Result<Value> {
    if let Some(error) = message.get("error") {
        bail!(
            "Mistral Vibe ACP error {}: {}",
            error["code"].as_i64().unwrap_or_default(),
            error["message"].as_str().unwrap_or("unknown ACP error")
        );
    }
    Ok(message["result"].clone())
}

fn thinking_option(opened: &Value) -> Option<&Value> {
    opened["configOptions"]
        .as_array()?
        .iter()
        .find(|option| option["id"] == "thinking" && option["category"] == "thought_level")
}

fn offers_thinking(option: &Value, level: &str) -> bool {
    option["options"]
        .as_array()
        .into_iter()
        .flatten()
        .any(|option| option["value"].as_str() == Some(level))
}

fn verify_thinking(opened: &Value, level: &str) -> anyhow::Result<()> {
    let option = thinking_option(opened)
        .ok_or_else(|| anyhow::anyhow!("Mistral Vibe returned no thinking option"))?;
    let actual = option["currentValue"].as_str().unwrap_or_default();
    if actual != level {
        bail!("Mistral Vibe selected thinking level {actual:?} instead of {level:?}");
    }
    if !offers_thinking(option, level) {
        bail!("Mistral Vibe did not offer thinking level {level:?}");
    }
    Ok(())
}

fn verify_session(opened: &Value, model: &str) -> anyhow::Result<()> {
    let options = opened["configOptions"].as_array();
    let option = |id: &str| {
        options.and_then(|options| {
            options
                .iter()
                .find(|option| option["id"] == id || option["category"] == id)
        })
    };
    let mode = option("mode")
        .map(|option| option["currentValue"].as_str().unwrap_or_default())
        .or_else(|| opened["modes"]["currentModeId"].as_str())
        .unwrap_or_default();
    if mode != "ask" {
        bail!("Mistral Vibe did not confirm ask mode (got {mode:?})");
    }
    if !model.is_empty() {
        let actual = option("model")
            .map(|option| option["currentValue"].as_str().unwrap_or_default())
            .or_else(|| opened["models"]["currentModelId"].as_str())
            .unwrap_or_default();
        if actual != model {
            bail!("Mistral Vibe selected model {actual:?} instead of {model:?}");
        }
    }
    Ok(())
}

fn parse_models(opened: &Value) -> Models {
    let option = opened["configOptions"]
        .as_array()
        .into_iter()
        .flatten()
        .find(|option| option["id"] == "model" || option["category"] == "model");
    if let Some(option) = option {
        let mut models = Vec::new();
        let mut thinking = BTreeMap::new();
        for entry in option["options"].as_array().into_iter().flatten() {
            if let Some(group) = entry["options"].as_array() {
                for model in group {
                    push_model(&mut models, &mut thinking, model);
                }
            } else {
                push_model(&mut models, &mut thinking, entry);
            }
        }
        let default = option["currentValue"]
            .as_str()
            .unwrap_or_default()
            .to_owned();
        let default_name = models
            .iter()
            .find(|(id, _)| id == &default)
            .map(|(_, name)| name.clone())
            .unwrap_or_default();
        if let Some(capabilities) = thinking.get_mut(&default) {
            capabilities.default = thinking_option(opened)
                .map(|option| {
                    option["currentValue"]
                        .as_str()
                        .unwrap_or_default()
                        .to_owned()
                })
                .unwrap_or_default();
        }
        return Models {
            default,
            default_name,
            models,
            thinking,
        };
    }
    let state = &opened["models"];
    let models = state["availableModels"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|model| {
            let id = model["modelId"].as_str()?.to_owned();
            let name = model["name"].as_str().unwrap_or(&id).to_owned();
            Some((id, name))
        })
        .collect::<Vec<_>>();
    let default = state["currentModelId"]
        .as_str()
        .unwrap_or_default()
        .to_owned();
    let default_name = models
        .iter()
        .find(|(id, _)| id == &default)
        .map(|(_, name)| name.clone())
        .unwrap_or_default();
    Models {
        default,
        default_name,
        models,
        thinking: BTreeMap::new(),
    }
}

fn push_model(
    models: &mut Vec<(String, String)>,
    thinking: &mut BTreeMap<String, ThinkingCapabilities>,
    model: &Value,
) {
    if let Some(id) = model["value"].as_str().filter(|id| !id.is_empty()) {
        models.push((
            id.to_owned(),
            model["name"].as_str().unwrap_or(id).to_owned(),
        ));
        let levels = level_values(&model["_meta"]["thinking_levels"]);
        if !levels.is_empty() {
            thinking.insert(
                id.to_owned(),
                ThinkingCapabilities {
                    levels,
                    default: String::new(),
                },
            );
        }
    }
}

fn level_values(value: &Value) -> Vec<String> {
    let mut levels: Vec<String> = Vec::new();
    for level in value
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .filter(|level| !level.is_empty())
    {
        if !levels.iter().any(|existing| existing == level) {
            levels.push(level.to_owned());
        }
    }
    levels
}

fn draft_text(output: &str) -> String {
    let trimmed = output.trim_start();
    if trimmed.starts_with('{') || trimmed.starts_with("```") {
        partial_say(output).unwrap_or_default()
    } else {
        output.to_owned()
    }
}

fn display(text: &str) -> String {
    let clean = text
        .split_whitespace()
        .map(|word| word.chars().filter(|c| !c.is_control()).collect::<String>())
        .filter(|word| !word.is_empty())
        .collect::<Vec<_>>()
        .join(" ");
    clean.chars().take(160).collect()
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use serde_json::{Value, json};
    use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader, DuplexStream};
    use tokio::process::Command;
    use tokio::sync::mpsc;

    use super::Vibe;
    use crate::assistant::answer::Answer;
    use crate::assistant::brain::Thinking;

    fn workspace(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("notchfolk-vibe-{}-{name}", std::process::id()));
        std::fs::remove_dir_all(&dir).ok();
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    async fn read(reader: &mut BufReader<DuplexStream>) -> Value {
        let mut line = String::new();
        reader.read_line(&mut line).await.unwrap();
        assert!(!line.is_empty(), "the ACP client closed its input");
        serde_json::from_str(&line).unwrap()
    }

    async fn write(writer: &mut DuplexStream, message: Value) {
        writer
            .write_all(format!("{message}\n").as_bytes())
            .await
            .unwrap();
    }

    fn initialized(id: Value) -> Value {
        json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "protocolVersion": 1,
                "agentCapabilities": {
                    "loadSession": true,
                    "promptCapabilities": {"image": true},
                    "sessionCapabilities": {"list": {}, "delete": {}}
                }
            }
        })
    }

    fn opened(id: Value) -> Value {
        json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "sessionId": "session-1",
                "modes": {"currentModeId": "ask", "availableModes": []},
                "configOptions": [{
                    "id": "model",
                    "type": "select",
                    "currentValue": "model-a",
                    "options": [{"value": "model-a", "name": "Model A"}]
                }]
            }
        })
    }

    fn thinking_options(current: &str) -> Value {
        json!([
            {
                "id": "model",
                "category": "model",
                "currentValue": "model-a",
                "options": [{
                    "value": "model-a",
                    "name": "Model A",
                    "_meta": {"thinking_levels": ["low", "medium", "high"]}
                }]
            },
            {
                "id": "thinking",
                "category": "thought_level",
                "currentValue": current,
                "options": [
                    {"value": "low", "name": "Low"},
                    {"value": "medium", "name": "Medium"},
                    {"value": "high", "name": "High"}
                ]
            }
        ])
    }

    fn opened_with_thinking(id: Value) -> Value {
        let mut opened = opened(id);
        opened["result"]["configOptions"] = thinking_options("medium");
        opened
    }

    fn switched_thinking_options(current: &str) -> Value {
        json!([
            {
                "id": "model",
                "category": "model",
                "currentValue": "model-b",
                "options": [
                    {
                        "value": "model-a",
                        "name": "Model A",
                        "_meta": {"thinking_levels": ["low", "medium", "high"]}
                    },
                    {
                        "value": "model-b",
                        "name": "Model B",
                        "_meta": {"thinking_levels": ["off", "max"]}
                    }
                ]
            },
            {
                "id": "thinking",
                "category": "thought_level",
                "currentValue": current,
                "options": [
                    {"value": "off", "name": "Off"},
                    {"value": "max", "name": "Max"}
                ]
            }
        ])
    }

    async fn answer_prompt(writer: &mut DuplexStream, prompt: &Value) {
        write(
            writer,
            json!({
                "jsonrpc": "2.0",
                "method": "session/update",
                "params": {
                    "sessionId": "session-1",
                    "update": {
                        "sessionUpdate": "agent_message_chunk",
                        "content": {"type": "text", "text": "{\"say\":\"Done\",\"actions\":[]}"}
                    }
                }
            }),
        )
        .await;
        write(
            writer,
            json!({
                "jsonrpc": "2.0",
                "id": prompt["id"],
                "result": {"stopReason": "end_turn"}
            }),
        )
        .await;
    }

    #[tokio::test]
    async fn initializes_opens_a_session_and_streams_an_answer() {
        let (mut vibe, agent) = Vibe::for_test(workspace("stream"));
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            assert_eq!(initialize["method"], "initialize");
            assert_eq!(initialize["params"]["protocolVersion"], 1);
            assert!(initialize["params"]["clientCapabilities"]["fs"].is_null());
            assert!(initialize["params"]["clientCapabilities"]["terminal"].is_null());
            write(&mut writer, initialized(initialize["id"].clone())).await;

            let new = read(&mut reader).await;
            assert_eq!(new["method"], "session/new");
            assert!(new["params"]["cwd"].as_str().unwrap().starts_with('/'));
            assert_eq!(new["params"]["mcpServers"], json!([]));
            write(&mut writer, opened(new["id"].clone())).await;

            let prompt = read(&mut reader).await;
            assert_eq!(prompt["method"], "session/prompt");
            assert_eq!(prompt["params"]["sessionId"], "session-1");
            assert_eq!(prompt["params"]["prompt"][0]["text"], "Hello");
            for text in ["{\"say\":\"Hel", "lo\",\"actions\":[]}"] {
                write(
                    &mut writer,
                    json!({
                        "jsonrpc": "2.0",
                        "method": "session/update",
                        "params": {
                            "sessionId": "session-1",
                            "update": {
                                "sessionUpdate": "agent_message_chunk",
                                "content": {"type": "text", "text": text}
                            }
                        }
                    }),
                )
                .await;
            }
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": prompt["id"],
                    "result": {"stopReason": "end_turn"}
                }),
            )
            .await;
        });

        vibe.open("model-a", None).await.unwrap();
        let (activity, _) = mpsc::unbounded_channel();
        let (draft, mut drafts) = mpsc::unbounded_channel();
        let answer: Answer = vibe
            .ask("Hello", Some(&activity), Some(&draft))
            .await
            .unwrap();
        assert_eq!(answer.say, "Hello");
        assert_eq!(drafts.recv().await.as_deref(), Some("Hel"));
        fake.await.unwrap();
    }

    async fn approval_round(decision: &str, command: &str) -> Value {
        let (mut vibe, agent) = Vibe::for_test(workspace("approval"));
        vibe.decision = Some(decision.to_owned());
        let command = command.to_owned();
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened(new["id"].clone())).await;
            let prompt = read(&mut reader).await;
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "method": "session/update",
                    "params": {
                        "sessionId": "session-1",
                        "update": {
                            "sessionUpdate": "tool_call",
                            "toolCallId": "call-1",
                            "title": "Run tests",
                            "kind": "execute",
                            "status": "pending"
                        }
                    }
                }),
            )
            .await;
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": "permission-1",
                    "method": "session/request_permission",
                    "params": {
                        "sessionId": "session-1",
                        "toolCall": {
                            "toolCallId": "call-1",
                            "title": "Run tests",
                            "kind": "execute",
                            "rawInput": {"command": command}
                        },
                        "options": [
                            {"optionId": "allow-once", "name": "Allow once", "kind": "allow_once"},
                            {"optionId": "allow_always_permanent", "name": "Always allow", "kind": "allow_always"},
                            {"optionId": "allow_session_exact", "name": "Allow for this session", "kind": "allow_always"},
                            {"optionId": "reject-once", "name": "Deny", "kind": "reject_once"}
                        ]
                    }
                }),
            )
            .await;
            let response = read(&mut reader).await;
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "method": "session/update",
                    "params": {
                        "sessionId": "session-1",
                        "update": {
                            "sessionUpdate": "agent_message_chunk",
                            "content": {"type": "text", "text": "{\"say\":\"Done\",\"actions\":[]}"}
                        }
                    }
                }),
            )
            .await;
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": prompt["id"],
                    "result": {"stopReason": "end_turn"}
                }),
            )
            .await;
            response
        });
        vibe.open("model-a", None).await.unwrap();
        let (activity, mut activities) = mpsc::unbounded_channel();
        let answer = vibe.ask("Test", Some(&activity), None).await.unwrap();
        assert_eq!(answer.say, "Done");
        assert_eq!(activities.recv().await.as_deref(), Some("Run tests"));
        fake.await.unwrap()
    }

    #[tokio::test]
    async fn allows_a_tool_once_by_option_kind() {
        let response = approval_round("allow", "cargo test").await;
        assert_eq!(response["result"]["outcome"]["outcome"], "selected");
        assert_eq!(response["result"]["outcome"]["optionId"], "allow-once");
    }

    #[tokio::test]
    async fn always_is_session_scoped_never_permanent() {
        let response = approval_round("always", "cargo test").await;
        assert_eq!(
            response["result"]["outcome"]["optionId"],
            "allow_session_exact"
        );
    }

    #[tokio::test]
    async fn denies_a_tool_by_option_kind() {
        let response = approval_round("deny", "cargo test").await;
        assert_eq!(response["result"]["outcome"]["optionId"], "reject-once");
    }

    #[tokio::test]
    async fn missing_an_answer_denies_once() {
        let response = approval_round("", "cargo test").await;
        assert_eq!(response["result"]["outcome"]["optionId"], "reject-once");
    }

    #[tokio::test]
    async fn rejects_a_command_that_cannot_be_shown_whole() {
        let response = approval_round("allow", "cargo test\nrm -rf ~").await;
        assert_eq!(response["result"]["outcome"]["optionId"], "reject-once");
    }

    #[tokio::test]
    async fn cancel_cancels_the_prompt_and_a_pending_permission() {
        let (mut vibe, agent) = Vibe::for_test(workspace("cancel"));
        vibe.decision = Some("wait".into());
        let (started_tx, started_rx) = tokio::sync::oneshot::channel();
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened(new["id"].clone())).await;
            let prompt = read(&mut reader).await;
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": "permission-1",
                    "method": "session/request_permission",
                    "params": {
                        "sessionId": "session-1",
                        "toolCall": {"toolCallId": "call-1", "rawInput": {"command": "cargo test"}},
                        "options": [
                            {"optionId": "allow-once", "kind": "allow_once"},
                            {"optionId": "reject-once", "kind": "reject_once"}
                        ]
                    }
                }),
            )
            .await;
            started_tx.send(()).unwrap();
            let mut cancelled = false;
            let mut permission_cancelled = false;
            for _ in 0..2 {
                let message = read(&mut reader).await;
                if message["method"] == "session/cancel" {
                    cancelled = true;
                }
                if message["id"] == "permission-1"
                    && message["result"]["outcome"]["outcome"] == "cancelled"
                {
                    permission_cancelled = true;
                }
            }
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": prompt["id"],
                    "result": {"stopReason": "cancelled"}
                }),
            )
            .await;
            (cancelled, permission_cancelled)
        });
        vibe.open("model-a", None).await.unwrap();
        let mut ask = Box::pin(vibe.ask("Test", None, None));
        tokio::select! {
            _ = &mut ask => panic!("the prompt ended before cancellation"),
            _ = started_rx => {}
        }
        drop(ask);
        vibe.cancel().await.unwrap();
        let (cancelled, permission_cancelled) =
            tokio::time::timeout(std::time::Duration::from_secs(2), fake)
                .await
                .unwrap()
                .unwrap();
        assert!(cancelled);
        assert!(permission_cancelled);
    }

    #[tokio::test]
    async fn sends_png_images_before_the_text_prompt() {
        let dir = workspace("images");
        let image = dir.join("pasted.png");
        std::fs::write(&image, b"png").unwrap();
        let (mut vibe, agent) = Vibe::for_test(dir);
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened(new["id"].clone())).await;
            let prompt = read(&mut reader).await;
            assert_eq!(prompt["params"]["prompt"][0]["type"], "image");
            assert_eq!(prompt["params"]["prompt"][0]["mimeType"], "image/png");
            assert_eq!(prompt["params"]["prompt"][0]["data"], "cG5n");
            assert_eq!(prompt["params"]["prompt"][1]["text"], "Look");
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "method": "session/update",
                    "params": {
                        "sessionId": "session-1",
                        "update": {
                            "sessionUpdate": "agent_message_chunk",
                            "content": {"type": "text", "text": "{\"say\":\"Seen\",\"actions\":[]}"}
                        }
                    }
                }),
            )
            .await;
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": prompt["id"],
                    "result": {"stopReason": "end_turn"}
                }),
            )
            .await;
        });
        vibe.open("model-a", None).await.unwrap();
        let answer = vibe
            .ask_with_images("Look", &[image], None, None)
            .await
            .unwrap();
        assert_eq!(answer.say, "Seen");
        fake.await.unwrap();
    }

    #[tokio::test]
    async fn resumes_a_session_when_the_agent_supports_it() {
        let (mut vibe, agent) = Vibe::for_test(workspace("resume"));
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let load = read(&mut reader).await;
            assert_eq!(load["method"], "session/load");
            assert_eq!(load["params"]["sessionId"], "session-1");
            assert!(load["params"]["cwd"].as_str().unwrap().starts_with('/'));
            write(&mut writer, opened(load["id"].clone())).await;
        });
        vibe.open("model-a", Some("session-1")).await.unwrap();
        assert_eq!(vibe.conversation().as_deref(), Some("session-1"));
        fake.await.unwrap();
    }

    #[test]
    fn reads_grouped_model_options_and_their_default_name() {
        let opened = json!({
            "configOptions": [{
                "category": "model",
                "currentValue": "model-a",
                "options": [
                    {"label": "Mistral", "options": [
                        {"value": "model-a", "name": "Model A"},
                        {"value": "model-b", "name": "Model B"}
                    ]},
                    {"value": "model-c", "name": "Model C"}
                ]
            }]
        });
        let models = super::parse_models(&opened);
        assert_eq!(models.default, "model-a");
        assert_eq!(models.default_name, "Model A");
        assert_eq!(
            models.models,
            vec![
                ("model-a".to_owned(), "Model A".to_owned()),
                ("model-b".to_owned(), "Model B".to_owned()),
                ("model-c".to_owned(), "Model C".to_owned()),
            ]
        );
    }

    #[test]
    fn rejects_unconfirmed_ask_mode_and_a_different_model() {
        for opened in [
            json!({"modes": {"currentModeId": "auto"}}),
            json!({"configOptions": [{"id": "model", "currentValue": "model-a"}]}),
        ] {
            let error = super::verify_session(&opened, "").unwrap_err();
            assert!(error.to_string().contains("ask mode"), "{error}");
        }
        let opened = json!({
            "modes": {"currentModeId": "ask"},
            "configOptions": [{"id": "model", "currentValue": "model-a"}]
        });
        assert!(super::verify_session(&opened, "model-a").is_ok());
        let error = super::verify_session(&opened, "model-b").unwrap_err();
        assert!(error.to_string().contains("instead of"), "{error}");
    }

    #[tokio::test]
    async fn refuses_images_when_the_agent_does_not_advertise_image_input() {
        let dir = workspace("images-refused");
        let image = dir.join("pasted.png");
        std::fs::write(&image, b"png").unwrap();
        let (mut vibe, agent) = Vibe::for_test(dir);
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            let mut response = initialized(initialize["id"].clone());
            response["result"]["agentCapabilities"]["promptCapabilities"]["image"] = json!(false);
            write(&mut writer, response).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened(new["id"].clone())).await;
        });
        vibe.open("model-a", None).await.unwrap();
        let error = vibe
            .ask_with_images("Look", &[image], None, None)
            .await
            .unwrap_err();
        assert!(error.to_string().contains("can’t read pictures"), "{error}");
        fake.await.unwrap();
    }

    #[test]
    fn reads_only_well_formed_advertised_thinking_levels() {
        let response = opened_with_thinking(json!(1));
        let models = super::parse_models(&response["result"]);
        let thinking = &models.thinking["model-a"];
        assert_eq!(thinking.levels, ["low", "medium", "high"]);
        assert_eq!(thinking.default, "medium");

        let mut malformed = opened_with_thinking(json!(1));
        malformed["result"]["configOptions"][0]["options"][0]["_meta"]["thinking_levels"] =
            json!(["low", "", 3, "low", null]);
        let models = super::parse_models(&malformed["result"]);
        assert_eq!(models.thinking["model-a"].levels, ["low"]);

        let legacy = opened(json!(1));
        assert!(super::parse_models(&legacy["result"]).thinking.is_empty());
    }

    #[tokio::test]
    async fn applies_thinking_and_verifies_it_before_the_first_prompt() {
        let (mut vibe, agent) = Vibe::for_test(workspace("thinking"));
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened_with_thinking(new["id"].clone())).await;
            let set = read(&mut reader).await;
            assert_eq!(set["method"], "session/set_config_option");
            assert_eq!(set["params"]["sessionId"], "session-1");
            assert_eq!(set["params"]["configId"], "thinking");
            assert_eq!(set["params"]["value"], "high");
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": set["id"],
                    "result": {"configOptions": thinking_options("high")}
                }),
            )
            .await;
            let prompt = read(&mut reader).await;
            assert_eq!(prompt["method"], "session/prompt");
            answer_prompt(&mut writer, &prompt).await;
        });
        vibe.open_with_thinking("model-a", None, Thinking::Level("high".into()))
            .await
            .unwrap();
        vibe.ask("Hello", None, None).await.unwrap();
        fake.await.unwrap();
    }

    async fn opens_without_setting_thinking(
        name: &str,
        resume: Option<&str>,
        thinking: Thinking,
        capable: bool,
    ) {
        let (mut vibe, agent) = Vibe::for_test(workspace(name));
        let resumed = resume.is_some();
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let open = read(&mut reader).await;
            assert_eq!(
                open["method"],
                if resumed {
                    "session/load"
                } else {
                    "session/new"
                }
            );
            let response = if capable {
                opened_with_thinking(open["id"].clone())
            } else {
                opened(open["id"].clone())
            };
            write(&mut writer, response).await;
            let prompt = read(&mut reader).await;
            assert_eq!(prompt["method"], "session/prompt");
            answer_prompt(&mut writer, &prompt).await;
        });
        vibe.open_with_thinking("model-a", resume, thinking)
            .await
            .unwrap();
        vibe.ask("Hello", None, None).await.unwrap();
        fake.await.unwrap();
    }

    #[tokio::test]
    async fn default_resumed_legacy_and_unsupported_sessions_keep_their_thinking() {
        opens_without_setting_thinking("thinking-default", None, Thinking::ProviderDefault, true)
            .await;
        opens_without_setting_thinking(
            "thinking-resumed",
            Some("session-1"),
            Thinking::Level("high".into()),
            true,
        )
        .await;
        opens_without_setting_thinking(
            "thinking-legacy",
            None,
            Thinking::Level("high".into()),
            false,
        )
        .await;
        opens_without_setting_thinking(
            "thinking-unsupported",
            None,
            Thinking::Level("max".into()),
            true,
        )
        .await;
    }

    #[tokio::test]
    async fn model_switch_uses_only_the_new_models_thinking_levels() {
        let (mut vibe, agent) = Vibe::for_test(workspace("thinking-model-switch"));
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            let mut response = opened(new["id"].clone());
            response["result"]["configOptions"] = switched_thinking_options("off");
            write(&mut writer, response).await;
            let set = read(&mut reader).await;
            assert_eq!(set["method"], "session/set_config_option");
            assert_eq!(set["params"]["configId"], "thinking");
            assert_eq!(set["params"]["value"], "max");
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": set["id"],
                    "result": {"configOptions": switched_thinking_options("max")}
                }),
            )
            .await;
        });
        vibe.open_with_thinking("model-b", None, Thinking::Level("max".into()))
            .await
            .unwrap();
        assert_eq!(vibe.catalog.thinking["model-b"].levels, ["off", "max"]);
        assert_eq!(
            vibe.catalog.thinking["model-a"].levels,
            ["low", "medium", "high"]
        );
        fake.await.unwrap();
    }

    #[tokio::test]
    async fn refuses_an_unconfirmed_thinking_response() {
        let (mut vibe, agent) = Vibe::for_test(workspace("thinking-mismatch"));
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened_with_thinking(new["id"].clone())).await;
            let set = read(&mut reader).await;
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": set["id"],
                    "result": {"configOptions": thinking_options("medium")}
                }),
            )
            .await;
        });
        let error = vibe
            .open_with_thinking("model-a", None, Thinking::Level("high".into()))
            .await
            .unwrap_err();
        assert!(error.to_string().contains("thinking"), "{error}");
        fake.await.unwrap();
    }

    #[test]
    fn parses_versions_and_enforces_the_safety_minimum() {
        assert_eq!(super::version("vibe-acp 3.2.1\n"), Some([3, 2, 1]));
        assert_eq!(super::version("vibe-acp 3.2.7\n"), Some([3, 2, 7]));
        assert!(super::version("vibe-acp 3.2.0\n").unwrap() < [3, 2, 1]);
        assert_eq!(super::version("ImportError: broken installation"), None);
    }

    #[test]
    fn child_environment_cannot_loosen_notchfolks_safety_policy() {
        let mut command = Command::new("vibe-acp");
        command
            .env("VIBE_DEFAULT_AGENT", "auto-approve")
            .env("VIBE_DEFAULT_APPROVAL_POLICY", "auto-approve")
            .env("VIBE_OUTSIDE_WORKDIR", "ask")
            .env("VIBE_ENABLE_TELEMETRY", "true")
            .env("VIBE_ACTIVE_MODEL", "user-model");
        super::configure(&mut command, "chosen-model");
        let env = |name| {
            command
                .as_std()
                .get_envs()
                .find(|(key, _)| *key == name)
                .and_then(|(_, value)| value)
                .map(|value| value.to_string_lossy().into_owned())
        };
        assert_eq!(env("VIBE_DEFAULT_AGENT").as_deref(), Some("default"));
        assert_eq!(env("VIBE_DEFAULT_APPROVAL_POLICY").as_deref(), Some("ask"));
        assert_eq!(env("VIBE_OUTSIDE_WORKDIR").as_deref(), Some("deny"));
        assert_eq!(
            env("VIBE_BYPASS_TOOL_PERMISSIONS").as_deref(),
            Some("false")
        );
        assert_eq!(env("VIBE_ENABLE_TELEMETRY").as_deref(), Some("false"));
        assert_eq!(env("VIBE_ENABLE_MODEL_CATALOG").as_deref(), Some("true"));
        assert_eq!(env("VIBE_ENABLE_UPDATE_CHECKS").as_deref(), Some("false"));
        assert_eq!(env("VIBE_ENABLE_OTEL").as_deref(), Some("false"));
        assert_eq!(env("VIBE_ACTIVE_MODEL").as_deref(), Some("chosen-model"));
    }

    #[tokio::test]
    async fn version_check_rejects_an_old_agent() {
        let dir = workspace("version");
        let program = dir.join("vibe-acp");
        std::fs::write(&program, "#!/bin/sh\necho 'vibe-acp 3.2.0'\n").unwrap();
        use std::os::unix::fs::PermissionsExt as _;
        std::fs::set_permissions(&program, std::fs::Permissions::from_mode(0o755)).unwrap();
        let error = super::check_version(&program).await.unwrap_err();
        assert!(error.to_string().contains("3.2.1 or newer"));
    }

    #[tokio::test]
    async fn deletes_a_new_session_before_it_appears_in_the_list() {
        let dir = workspace("delete-new");
        let (mut vibe, agent) = Vibe::for_test(dir);
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened(new["id"].clone())).await;
            let delete = read(&mut reader).await;
            assert_eq!(delete["method"], "session/delete");
            assert_eq!(delete["params"]["sessionId"], "session-1");
            write(
                &mut writer,
                json!({"jsonrpc": "2.0", "id": delete["id"], "result": {}}),
            )
            .await;
        });
        vibe.open("model-a", None).await.unwrap();
        assert!(vibe.delete("session-1").await.unwrap());
        fake.await.unwrap();
    }

    #[tokio::test]
    async fn deletes_only_a_session_in_notchfolks_workspace() {
        let dir = workspace("delete");
        let (mut vibe, agent) = Vibe::for_test(dir.clone());
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened(new["id"].clone())).await;
            let list = read(&mut reader).await;
            assert_eq!(list["method"], "session/list");
            assert_eq!(list["params"]["cwd"].as_str(), dir.to_str());
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": list["id"],
                    "result": {"sessions": [
                        {"sessionId": "session-1", "cwd": dir.to_string_lossy()},
                        {"sessionId": "outside", "cwd": "/outside"}
                    ]}
                }),
            )
            .await;
            let delete = read(&mut reader).await;
            assert_eq!(delete["method"], "session/delete");
            assert_eq!(delete["params"]["sessionId"], "session-1");
            write(
                &mut writer,
                json!({"jsonrpc": "2.0", "id": delete["id"], "result": {}}),
            )
            .await;
        });
        vibe.open("model-a", Some("session-1")).await.unwrap();
        assert!(vibe.delete("session-1").await.unwrap());
        fake.await.unwrap();
    }

    #[tokio::test]
    async fn does_not_delete_a_session_outside_notchfolks_workspace() {
        let dir = workspace("delete-outside");
        let (mut vibe, agent) = Vibe::for_test(dir.clone());
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened(new["id"].clone())).await;
            let list = read(&mut reader).await;
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": list["id"],
                    "result": {"sessions": [{"sessionId": "outside", "cwd": "/outside"}]}
                }),
            )
            .await;
        });
        vibe.open("model-a", None).await.unwrap();
        assert!(!vibe.delete("outside").await.unwrap());
        fake.await.unwrap();
    }

    #[tokio::test]
    async fn prunes_only_old_sessions_in_notchfolks_workspace() {
        let dir = workspace("prune");
        let (mut vibe, agent) = Vibe::for_test(dir.clone());
        let fake = tokio::spawn(async move {
            let (mut reader, mut writer) = agent;
            let initialize = read(&mut reader).await;
            write(&mut writer, initialized(initialize["id"].clone())).await;
            let new = read(&mut reader).await;
            write(&mut writer, opened(new["id"].clone())).await;
            let list = read(&mut reader).await;
            write(
                &mut writer,
                json!({
                    "jsonrpc": "2.0",
                    "id": list["id"],
                    "result": {"sessions": [
                        {"sessionId": "old", "cwd": dir.to_string_lossy(), "updatedAt": "2026-01-01T23:00:00Z"},
                        {"sessionId": "new", "cwd": dir.to_string_lossy(), "updatedAt": "2026-01-02T12:00:00Z"},
                        {"sessionId": "outside", "cwd": "/outside", "updatedAt": "2025-01-01T00:00:00Z"}
                    ]}
                }),
            )
            .await;
            let delete = read(&mut reader).await;
            assert_eq!(delete["method"], "session/delete");
            assert_eq!(delete["params"]["sessionId"], "old");
            write(
                &mut writer,
                json!({"jsonrpc": "2.0", "id": delete["id"], "result": {}}),
            )
            .await;
        });
        vibe.open("model-a", None).await.unwrap();
        vibe.prune_sessions(chrono::NaiveDate::from_ymd_opt(2026, 1, 2).unwrap())
            .await
            .unwrap();
        fake.await.unwrap();
    }
}
