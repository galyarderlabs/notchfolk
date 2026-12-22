// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

//! Which models each AI's plan allows, by their own names, and the plan: Claude Code's cached catalog,
//! Codex's `model/list`, `agy models`, `grok models`, `opencode models`, Vibe's ACP session options.
//! Looked at only when due (see `due`); kept in models.json.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{LazyLock, Mutex, MutexGuard, OnceLock, PoisonError};
use std::time::{Duration, Instant};

use log::warn;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::mpsc;
use zbus::object_server::InterfaceRef;

use super::AssistantService;
use super::brain::{EFFORT, Provider, ThinkingCapabilities};
use crate::clock::now_ms;
use crate::store::Store;

/// Claude's aliases Notchfolk offers, in order; never Fable (the user's decision).
pub const CLAUDE_ALIASES: [&str; 3] = ["opus", "sonnet", "haiku"];
/// Settings or a refused model asks again no sooner than this after the last look.
const ASKED_EVERY: Duration = Duration::from_secs(60);
/// A plan change seen in the usage: no sooner than this after the last look.
const PLAN_EVERY: Duration = Duration::from_secs(10 * 60);
/// As the assistant opens: agy's, Grok's, opencode's and Vibe's lists (they ask servers) at most this
/// often, and Codex's only if never.
const WARM_EVERY: Duration = Duration::from_secs(6 * 3600);
/// How long a model the AI refused stays out of Settings' list.
const REFUSED_FOR: i64 = 7 * 24 * 60 * 60 * 1000;
const CODEX_TIMEOUT: Duration = Duration::from_secs(30);
const AGY_TIMEOUT: Duration = Duration::from_secs(20);
const GROK_TIMEOUT: Duration = Duration::from_secs(30);
const HERMES_TIMEOUT: Duration = Duration::from_secs(30);
const OPENCODE_TIMEOUT: Duration = Duration::from_secs(30);
const OMP_TIMEOUT: Duration = Duration::from_secs(60);
const VIBE_TIMEOUT: Duration = Duration::from_secs(60);

/// One AI's plan and the models it allows.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Catalog {
    /// As the account has it ("Team", "Pro"); empty when it cannot be read (agy) or there is none (opencode).
    pub plan: String,
    /// What it answers with when Settings says "default" (empty: the CLI's own choice), and its name.
    pub default: String,
    pub default_name: String,
    /// The gateway route used by an empty provider and model choice.
    pub default_provider: String,
    /// Gateway provider names by their route IDs.
    pub providers: BTreeMap<String, String>,
    pub models: Vec<Model>,
    pub checked_ms: i64,
}

/// A model as the CLI lists it: the id it takes and the name people see.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Model {
    pub id: String,
    pub name: String,
    /// The gateway provider route when one model ID is offered by several providers.
    pub provider: String,
    /// Thinking levels the provider advertises for this model; empty when they are unknown.
    pub thinking_levels: Vec<String>,
    /// The model's own thinking default, or empty when the provider chooses it.
    pub thinking_default: String,
}

/// By provider id ("claude", "codex", "agy"): only those installed and signed in.
pub type Catalogs = BTreeMap<String, Catalog>;

impl Catalog {
    /// Whether the plan allows `model`: listed, or its default (empty: the CLI's own).
    pub fn allows(&self, model: &str) -> bool {
        model.is_empty() || model == self.default || self.models.iter().any(|m| m.id == model)
    }

    /// What it says, the time it was looked at aside: to tell whether it changed.
    pub fn signature(&self) -> String {
        let ids: Vec<&str> = self.models.iter().map(|m| m.id.as_str()).collect();
        let thinking = self
            .models
            .iter()
            .map(|model| {
                format!(
                    "{}:{}:{}:{}",
                    model.id,
                    model.provider,
                    model.thinking_levels.join(","),
                    model.thinking_default
                )
            })
            .collect::<Vec<_>>()
            .join(",");
        format!(
            "{}|{}|{}|{:?}|{}|{}",
            self.plan,
            self.default,
            self.default_provider,
            self.providers,
            ids.join(","),
            thinking
        )
    }

    /// The thinking levels this catalog advertised for `model`, when known.
    pub fn thinking(&self, model: &str) -> Option<ThinkingCapabilities> {
        self.models
            .iter()
            .find(|candidate| candidate.id == model)
            .map(Self::capabilities)
    }

    /// The thinking levels advertised for one exact gateway provider/model route.
    pub fn thinking_in(&self, model: &str, provider: &str) -> Option<ThinkingCapabilities> {
        self.models
            .iter()
            .find(|candidate| candidate.id == model && candidate.provider == provider)
            .map(Self::capabilities)
    }

    fn capabilities(model: &Model) -> ThinkingCapabilities {
        ThinkingCapabilities {
            levels: model.thinking_levels.clone(),
            default: model.thinking_default.clone(),
        }
    }

    /// A listed model's name, or the default's.
    fn name_of(&self, id: &str) -> Option<&str> {
        let listed = self
            .models
            .iter()
            .find(|m| m.id == id)
            .map(|m| m.name.as_str());
        listed.or((id == self.default).then_some(self.default_name.as_str()))
    }
}

/// Why its models are looked at; each has its own pace (see `due`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Why {
    /// Settings opened (`RefreshModels`).
    Asked,
    /// The usage shows another plan than the catalog's.
    Plan,
    /// The assistant opens.
    Warm,
    /// The AI refused the model it was asked with.
    Refused,
}

/// What is kept in models.json.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(default)]
struct Saved {
    catalogs: Catalogs,
    /// Every model's name once listed ("codex/gpt-6-astra"), to name a pick the plan no longer has.
    names: BTreeMap<String, String>,
    /// Per provider, the pick last told as stood in for (see `tell`).
    switched: BTreeMap<String, String>,
    /// Per provider, the models it refused and when (ms): left out of its list for [`REFUSED_FOR`], then
    /// offered again (a plan may have changed meanwhile).
    refused: BTreeMap<String, BTreeMap<String, i64>>,
}

impl Saved {
    /// `provider` refused `model` at `now` (ms): left out of its list for a while (see [`Saved::refused`]).
    fn refuse(&mut self, provider: Provider, model: &str, now: i64) {
        if model.is_empty() {
            return;
        }
        self.refused
            .entry(provider.id().to_owned())
            .or_default()
            .insert(model.to_owned(), now);
    }

    /// Takes in what was found for `provider` at `now` (ms); whether its catalog changed.
    fn take(&mut self, provider: Provider, found: Found, now: i64) -> bool {
        let id = provider.id();
        let before = self.catalogs.get(id).cloned();
        match found {
            Found::Failed => return false,
            Found::Gone => {
                self.catalogs.remove(id);
            }
            Found::Catalog(mut catalog) => {
                // What it refused lately is not offered (its default stays: it answers when nothing else does).
                if let Some(refused) = self.refused.get_mut(id) {
                    refused.retain(|_, at| now - *at < REFUSED_FOR);
                    catalog
                        .models
                        .retain(|m| m.id == catalog.default || !refused.contains_key(&m.id));
                }
                // Claude's is read whenever asked: unchanged, it is not news.
                if let Some(before) = before.as_ref().filter(|_| provider == Provider::Claude)
                    && before.signature() == catalog.signature()
                {
                    catalog.checked_ms = before.checked_ms;
                }
                for model in &catalog.models {
                    let key = format!("{id}/{}", model.id);
                    self.names.insert(key, model.name.clone());
                }
                self.catalogs.insert(id.to_owned(), catalog);
            }
        }
        self.catalogs.get(id) != before.as_ref()
    }
}

/// The catalogs and the plan looks in progress, behind one lock.
struct Shared {
    saved: Saved,
    store: Store<Saved>,
    /// The plan the usage read saw last, per AI, until a look for it runs (see `run`).
    plan_pending: HashMap<&'static str, String>,
    /// The plan a look ran for last, per AI: not looked at again for it, even if looking failed.
    plan_looked: HashMap<&'static str, String>,
}

static SHARED: LazyLock<Mutex<Shared>> = LazyLock::new(|| {
    let mut store = Store::new("models");
    Mutex::new(Shared {
        saved: store.load(),
        store,
        plan_pending: HashMap::new(),
        plan_looked: HashMap::new(),
    })
});

/// Where `refresh` hands its requests to `run`.
static REQUESTS: OnceLock<mpsc::UnboundedSender<(Provider, Why)>> = OnceLock::new();

/// Locks the shared state, carrying on past a panic that poisoned it.
fn shared() -> MutexGuard<'static, Shared> {
    SHARED.lock().unwrap_or_else(PoisonError::into_inner)
}

/// `provider` refused `model`: left out of its list for a while (see [`Saved::refused`]); its list is looked
/// at again by the caller.
pub fn refused(provider: Provider, model: &str) {
    // Unit tests refuse models too: they must not write the user's own models.json.
    if model.is_empty() || cfg!(test) {
        return;
    }
    let mut shared = shared();
    shared.saved.refuse(provider, model, now_ms());
    shared.store.save(&shared.saved);
}

/// Every catalog as last found.
pub fn current() -> Catalogs {
    shared().saved.catalogs.clone()
}

/// The `Models` property: JSON `{claude: {plan, default, default_name, models: [{id, name}], checked_ms}, …}`.
pub fn json() -> String {
    serde_json::to_string(&shared().saved.catalogs).unwrap_or_else(|_| "{}".into())
}

/// Asks `run` to look at `providers`' models again, in the background, as `why` allows.
pub fn refresh(providers: &[Provider], why: Why) {
    if let Some(requests) = REQUESTS.get() {
        for provider in providers {
            requests.send((*provider, why)).ok();
        }
    }
}

/// Whether the AI assistant is turned on in Settings (see `plan_seen`).
static ASSISTANT_ON: AtomicBool = AtomicBool::new(true);

/// The assistant turned on or off in Settings: off, no AI is started to list its models for a plan.
pub fn set_assistant_on(on: bool) {
    ASSISTANT_ON.store(on, Ordering::Relaxed);
}

/// The usage read `provider`'s plan: if it differs from the catalog's, the models are looked at again.
/// Only for a catalog already listed, so no AI is started while the assistant is unused or off.
pub fn plan_seen(provider: &str, plan: &str) {
    let Some(provider) = Provider::from_id(provider) else {
        return;
    };
    if !ASSISTANT_ON.load(Ordering::Relaxed) {
        return;
    }
    let mut shared = shared();
    let other = shared
        .saved
        .catalogs
        .get(provider.id())
        .is_some_and(|c| c.plan != plan);
    // A look that ran for this plan (failed, or the CLI names the plan otherwise) is not asked for again.
    let looked = shared
        .plan_looked
        .get(provider.id())
        .is_some_and(|last| last == plan);
    if plan.is_empty() || !other || looked {
        return;
    }
    shared.plan_pending.insert(provider.id(), plan.to_owned());
    drop(shared);
    refresh(&[provider], Why::Plan);
}

/// `model`'s name for `provider` ("Opus 5.5", "GPT-6-Astra"), as last listed; "" is its default.
pub fn name(provider: Provider, model: &str) -> String {
    let shared = shared();
    let catalog = shared.saved.catalogs.get(provider.id());
    if let Some(name) = catalog
        .and_then(|c| c.name_of(model))
        .filter(|n| !n.is_empty())
    {
        return name.to_owned();
    }
    if model.is_empty() {
        return format!("{}’s default", provider.name());
    }
    let known = shared
        .saved
        .names
        .get(&format!("{}/{model}", provider.id()));
    known.cloned().unwrap_or_else(|| match provider {
        Provider::Claude => title_case(model),
        // "grok-4.6", never listed here: "Grok 4.6", as Grok names its models.
        Provider::Grok => title_case(&model.replace('-', " ")),
        _ => model.to_owned(),
    })
}

/// What the island is told of a model stood in for: (plan, picked, used), by their names.
pub type Switch = (String, String, String);

/// `provider` runs `used` instead of `instead_of` (`None`: what was picked). Told once per pick, and
/// anew once it was allowed again in between.
pub fn tell(provider: Provider, instead_of: Option<&str>, used: &str) -> Option<Switch> {
    let tell = {
        let mut shared = shared();
        let before = shared.saved.switched.clone();
        let tell = told(&mut shared.saved.switched, provider.id(), instead_of);
        if shared.saved.switched != before {
            let shared = &*shared;
            shared.store.save(&shared.saved);
        }
        tell
    };
    let picked = instead_of.filter(|_| tell)?;
    // Refused though its plan lists it, or Fable (Notchfolk's choice, not the plan's): no plan is named.
    let plan = current()
        .remove(provider.id())
        .filter(|c| !c.allows(picked) && !is_fable(picked))
        .map(|c| c.plan)
        .unwrap_or_default();
    Some((plan, name(provider, picked), name(provider, used)))
}

/// Whether `instead_of` is news for `provider`, kept in `switched` (see `tell`).
fn told(switched: &mut BTreeMap<String, String>, provider: &str, instead_of: Option<&str>) -> bool {
    match instead_of {
        None => {
            switched.remove(provider);
            false
        }
        Some(picked) => {
            switched
                .insert(provider.to_owned(), picked.to_owned())
                .as_deref()
                != Some(picked)
        }
    }
}

/// What `provider` answers with when what was wanted cannot be: its catalog's default, else Claude's
/// Opus (never Fable), else the CLI's own.
pub fn fallback(provider: Provider, catalog: Option<&Catalog>) -> String {
    match catalog
        .map(|c| c.default.as_str())
        .filter(|d| !d.is_empty())
    {
        Some(default) => default.to_owned(),
        None if provider == Provider::Claude => "opus".into(),
        None => String::new(),
    }
}

/// Whether `model` is a Fable one, which Notchfolk never uses.
pub fn is_fable(model: &str) -> bool {
    model.to_lowercase().contains("fable")
}

/// Looks at the models as `refresh` asks, one AI at a time, and publishes what changed (`Models`).
pub async fn run(iface: InterfaceRef<AssistantService>) {
    let (sender, mut requests) = mpsc::unbounded_channel();
    if REQUESTS.set(sender).is_err() {
        return;
    }
    let mut tried: HashMap<&'static str, Instant> = HashMap::new();
    while let Some((provider, why)) = requests.recv().await {
        let catalog = current().remove(provider.id());
        let since = tried.get(provider.id()).map(Instant::elapsed);
        if !due(provider, why, catalog.as_ref(), since, now_ms()) {
            continue;
        }
        tried.insert(provider.id(), Instant::now());
        // Any look counts for the plan the usage saw: it is not asked for again.
        {
            let mut shared = shared();
            if let Some(plan) = shared.plan_pending.remove(provider.id()) {
                shared.plan_looked.insert(provider.id(), plan);
            }
        }
        let found = read(provider).await;
        if !shared().update(provider, found) {
            continue;
        }
        let service = iface.get().await;
        if let Err(err) = service.models_changed(iface.signal_emitter()).await {
            warn!("could not publish the AIs' models: {err}");
        }
    }
}

/// Whether to look at `provider`'s models now, for `why`, last tried `since` ago (`None`: never).
fn due(
    provider: Provider,
    why: Why,
    catalog: Option<&Catalog>,
    since: Option<Duration>,
    now: i64,
) -> bool {
    let waited = |least: Duration| since.is_none_or(|since| since >= least);
    if provider == Provider::Claude {
        // A file of Claude Code's own: nothing to start, so whenever asked.
        return true;
    }
    match why {
        Why::Asked | Why::Refused => waited(ASKED_EVERY),
        Why::Plan => waited(PLAN_EVERY),
        Why::Warm => {
            let old = catalog.is_none_or(|c| {
                matches!(
                    provider,
                    Provider::Agy
                        | Provider::Grok
                        | Provider::Hermes
                        | Provider::OhMyPi
                        | Provider::Opencode
                        | Provider::Vibe
                ) && now - c.checked_ms >= i64::try_from(WARM_EVERY.as_millis()).unwrap_or(0)
            });
            old && waited(WARM_EVERY)
        }
    }
}

/// What looking found.
enum Found {
    /// Not installed, or signed out: it is left out.
    Gone,
    Catalog(Catalog),
    /// Offline, or it failed: the last catalog stands.
    Failed,
}

impl Shared {
    /// Takes in what was found for `provider`; whether `Models` changed.
    fn update(&mut self, provider: Provider, found: Found) -> bool {
        let changed = self.saved.take(provider, found, now_ms());
        if changed {
            self.store.save(&self.saved);
        }
        changed
    }
}

fn hermes_catalog_from_value(body: &Value) -> Catalog {
    let mut catalog = Catalog {
        default: body["model"].as_str().unwrap_or_default().to_owned(),
        default_provider: body["provider"].as_str().unwrap_or_default().to_owned(),
        ..Catalog::default()
    };
    catalog.default_name = catalog.default.clone();
    let Some(rows) = body["providers"].as_array() else {
        return catalog;
    };
    let mut seen = HashSet::new();
    for row in rows {
        let Some(slug) = row["slug"]
            .as_str()
            .map(str::trim)
            .filter(|slug| !slug.is_empty() && *slug != "moa")
        else {
            continue;
        };
        let Some(models) = row["models"].as_array() else {
            continue;
        };
        let name = row["name"]
            .as_str()
            .map(str::trim)
            .filter(|name| !name.is_empty())
            .unwrap_or(slug);
        let mut listed = false;
        for id in models
            .iter()
            .filter_map(Value::as_str)
            .map(str::trim)
            .filter(|id| !id.is_empty())
        {
            if !seen.insert((slug, id)) {
                continue;
            }
            let capabilities = &row["capabilities"][id];
            let thinking_levels = if capabilities["reasoning"].as_bool() == Some(true) {
                hermes_efforts(&capabilities["reasoning_efforts"])
            } else {
                Vec::new()
            };
            catalog.models.push(Model {
                id: id.to_owned(),
                name: id.to_owned(),
                provider: slug.to_owned(),
                thinking_levels,
                ..Model::default()
            });
            listed = true;
        }
        if listed {
            catalog.providers.insert(slug.to_owned(), name.to_owned());
        }
    }
    catalog
}

fn hermes_efforts(value: &Value) -> Vec<String> {
    const ADVERTISED: [&str; 7] = ["none", "minimal", "low", "medium", "high", "xhigh", "max"];
    let mut levels = Vec::new();
    for level in value
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .map(str::trim)
        .map(str::to_lowercase)
    {
        if ADVERTISED.contains(&level.as_str()) && !levels.contains(&level) {
            levels.push(level);
        }
    }
    levels
}

async fn read_hermes() -> Found {
    if !Provider::Hermes.signed_in() {
        return Found::Gone;
    }
    let read = tokio::time::timeout(HERMES_TIMEOUT, async {
        tokio::task::spawn_blocking(|| {
            super::openai::hermes_model_options().map(|body| hermes_catalog_from_value(&body))
        })
        .await
    })
    .await;
    let catalog = match read {
        Ok(Ok(catalog)) => catalog,
        Ok(Err(err)) => {
            warn!("could not list Hermes' models: {err}");
            return Found::Failed;
        }
        Err(_) => {
            warn!("could not list Hermes' models: no answer in time");
            return Found::Failed;
        }
    };
    match catalog {
        Ok(catalog) if !catalog.models.is_empty() => Found::Catalog(Catalog {
            checked_ms: now_ms(),
            ..catalog
        }),
        Ok(_) => {
            warn!("Hermes listed no models");
            Found::Failed
        }
        Err(err) => {
            warn!("could not list Hermes' models: {err:#}");
            Found::Failed
        }
    }
}

/// `provider`'s plan and models now.
async fn read(provider: Provider) -> Found {
    if provider == Provider::Hermes {
        return read_hermes().await;
    }
    // OpenAI-compatible endpoints expose their own model lists through `ListModels`.
    if provider == Provider::OpenAi {
        return Found::Gone;
    }
    // opencode answers with OpenCode's free models signed in or not.
    let usable = provider == Provider::Opencode || provider.signed_in();
    let Some(program) = provider.program().filter(|_| usable) else {
        return Found::Gone;
    };
    let read = match provider {
        Provider::Claude => tokio::task::spawn_blocking(read_claude)
            .await
            .map_err(anyhow::Error::from),
        Provider::Codex => {
            tokio::time::timeout(CODEX_TIMEOUT, super::codex::Codex::models(&program))
                .await
                .unwrap_or_else(|_| Err(anyhow::anyhow!("no answer in time")))
                .map(|(account, pages)| {
                    let mut catalog = codex_catalog(&account, &pages);
                    prefer(&mut catalog, super::codex::user_model().as_deref());
                    catalog
                })
        }
        Provider::Agy => tokio::time::timeout(AGY_TIMEOUT, super::agy::models(&program))
            .await
            .unwrap_or_else(|_| Err(anyhow::anyhow!("no answer in time")))
            .map(|listed| {
                let mut catalog = agy_catalog(&listed);
                prefer(&mut catalog, super::agy::user_model().as_deref());
                catalog
            }),
        Provider::Grok => tokio::time::timeout(GROK_TIMEOUT, super::grok::models(&program))
            .await
            .unwrap_or_else(|_| Err(anyhow::anyhow!("no answer in time")))
            .map(|(listed, cache, settings)| {
                let mut catalog = grok_catalog(&listed, &cache, &settings);
                prefer(&mut catalog, super::grok::user_model().as_deref());
                catalog
            }),
        Provider::Opencode => {
            let listed = tokio::time::timeout(OPENCODE_TIMEOUT, super::opencode::models(&program))
                .await
                .unwrap_or_else(|_| Err(anyhow::anyhow!("no answer in time")));
            let plan = tokio::task::spawn_blocking(super::opencode::plan)
                .await
                .unwrap_or("Free models");
            // Go's own list, for a Go plan only: a model Go dropped is not offered though opencode lists it.
            let go = match (&listed, plan) {
                (Ok(_), "OpenCode Go") => super::opencode::go_models().await,
                _ => None,
            };
            // Signed in to OpenAI with ChatGPT, opencode can use only what Codex lists for that account.
            // The 2.x-aware read can start `opencode auth export`, so it belongs on a blocking thread.
            let chatgpt = tokio::task::spawn_blocking(super::opencode::chatgpt_sign_in)
                .await
                .unwrap_or(false);
            let codex: Option<Vec<String>> = chatgpt
                .then(|| current().remove(Provider::Codex.id()))
                .flatten()
                .map(|codex| codex.models.into_iter().map(|m| m.id).collect())
                .filter(|ids: &Vec<String>| !ids.is_empty());
            listed.map(|listed| {
                opencode_catalog(
                    &listed,
                    &super::opencode::preferred(),
                    plan,
                    go.as_deref(),
                    codex.as_deref(),
                )
            })
        }
        Provider::OhMyPi => tokio::time::timeout(OMP_TIMEOUT, super::omp::Omp::discover(&program))
            .await
            .unwrap_or_else(|_| Err(anyhow::anyhow!("no answer in time")))
            .map(|listed| omp_catalog(&listed)),
        Provider::Vibe => tokio::time::timeout(VIBE_TIMEOUT, super::vibe::Vibe::models(&program))
            .await
            .unwrap_or_else(|_| Err(anyhow::anyhow!("no answer in time")))
            .map(|listed| vibe_catalog(&listed)),
        Provider::Hermes | Provider::OpenAi => return Found::Gone,
    };
    match read {
        Ok(catalog) if !catalog.models.is_empty() => Found::Catalog(Catalog {
            checked_ms: now_ms(),
            ..catalog
        }),
        Ok(_) => {
            warn!("{} listed no models", provider.name());
            Found::Failed
        }
        Err(err) => {
            warn!("could not list {}'s models: {err:#}", provider.name());
            Found::Failed
        }
    }
}

/// Null when the file is missing or not JSON.
fn read_json(path: &std::path::Path) -> Value {
    std::fs::read(path)
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

/// Claude's plan as its sign-in says and Claude Code names it ("Team", "Max"); empty without one.
pub fn claude_plan() -> String {
    let credentials = read_json(&super::claude::config_dir().join(".credentials.json"));
    let state = read_json(&super::claude::state_file());
    claude_plan_of(&credentials["claudeAiOauth"], &state["oauthAccount"])
}

/// The plan of a sign-in (`claudeAiOauth`) and its account (`oauthAccount` in `.claude.json`).
fn claude_plan_of(sign_in: &Value, account: &Value) -> String {
    let named = ["plan_display_name", "planDisplayName"]
        .iter()
        .find_map(|key| {
            account[key]
                .as_str()
                .or(account["organization"][key].as_str())
        });
    if let Some(name) = named.filter(|name| !name.is_empty()) {
        return name.to_owned();
    }
    let text = |value: &Value| value.as_str().unwrap_or_default().to_lowercase();
    let mut kind = text(&sign_in["subscriptionType"]);
    if kind.is_empty() {
        kind = text(&account["organizationType"])
            .trim_start_matches("claude_")
            .to_owned();
    }
    // As Claude Code names them ("Claude Team"): no seat or usage tier.
    match kind.as_str() {
        "" => String::new(),
        "pro" => "Pro".into(),
        "max" => "Max".into(),
        "team" => "Team".into(),
        "enterprise" => "Enterprise".into(),
        other => title_case(other),
    }
}

/// Claude's catalog as Claude Code keeps it for the account signed in, else its aliases by family name.
fn read_claude() -> Catalog {
    let state = read_json(&super::claude::state_file());
    let plan = if super::claude::uses_api_key() {
        "API key".to_owned()
    } else {
        let credentials = read_json(&super::claude::config_dir().join(".credentials.json"));
        match claude_plan_of(&credentials["claudeAiOauth"], &state["oauthAccount"]) {
            plan if plan.is_empty() => "API key".to_owned(),
            plan => plan,
        }
    };
    // `<orgUuid>-<hash>-cc.json`, the newest for this organization: another one is another account's.
    let org = state["oauthAccount"]["organizationUuid"]
        .as_str()
        .filter(|org| !org.is_empty() && plan != "API key");
    let dir = super::claude::config_dir().join("cache/model-catalog");
    let cached = org.and_then(|org| {
        let modified =
            |path: &std::path::PathBuf| std::fs::metadata(path).and_then(|m| m.modified()).ok();
        std::fs::read_dir(&dir)
            .ok()?
            .flatten()
            .map(|entry| entry.path())
            .filter(|path| {
                let name = path.file_name().unwrap_or_default().to_string_lossy();
                name.starts_with(&format!("{org}-")) && name.ends_with("-cc.json")
            })
            .max_by_key(modified)
    });
    claude_catalog(
        &cached.map(|path| read_json(&path)).unwrap_or_default(),
        plan,
    )
}

fn claude_thinking(id: &str) -> ThinkingCapabilities {
    const ALL: [&str; 5] = ["low", "medium", "high", "xhigh", "max"];
    const LEGACY: [&str; 4] = ["low", "medium", "high", "max"];
    let capabilities = |levels: &[&str], default: &str| ThinkingCapabilities {
        levels: levels.iter().map(|level| (*level).to_owned()).collect(),
        default: default.to_owned(),
    };
    let id = id.split('[').next().unwrap_or_default();
    let Some((family, version)) = id.strip_prefix("claude-").and_then(|id| id.split_once('-'))
    else {
        return ThinkingCapabilities::default();
    };
    let mut parts = version.split('-');
    let Some(major) = parts.next().and_then(|part| part.parse::<u32>().ok()) else {
        return ThinkingCapabilities::default();
    };
    let minor = match parts.next() {
        Some(part) => match part.parse::<u8>() {
            Ok(minor) => minor,
            Err(_) => return ThinkingCapabilities::default(),
        },
        None => 0,
    };
    match family {
        "fable" if major >= 5 => capabilities(
            &ALL,
            if (major, minor) == (5, 2) {
                "medium"
            } else {
                "high"
            },
        ),
        "opus" if (major, minor) >= (4, 7) => capabilities(
            &ALL,
            if (major, minor) == (4, 7) {
                "xhigh"
            } else if (major, minor) >= (5, 5) {
                "medium"
            } else {
                "high"
            },
        ),
        "opus" if (major, minor) == (4, 6) => capabilities(&LEGACY, "high"),
        "sonnet" if major >= 5 => capabilities(
            &ALL,
            if (major, minor) >= (5, 5) {
                "medium"
            } else {
                "high"
            },
        ),
        "sonnet" if (major, minor) == (4, 6) => capabilities(&LEGACY, "high"),
        "haiku" if (major, minor) == (5, 5) => capabilities(&ALL, "medium"),
        _ => ThinkingCapabilities::default(),
    }
}

/// Claude's aliases this plan has, each named as the model it means now ("opus": "Opus 5.5"), and the
/// account's default (Fable's stands as Opus). Without a catalog, the aliases by family name.
fn claude_catalog(cached: &Value, plan: String) -> Catalog {
    // As cached: `{catalog: {config, state}}`; as the server sends it, `model_selector_config: [{…}]`.
    let root = if cached["catalog"].is_object() {
        &cached["catalog"]
    } else {
        cached
    };
    let first = |key: &str| match &root[key] {
        Value::Array(items) => items.first().cloned().unwrap_or_default(),
        other => other.clone(),
    };
    let config = match first("config") {
        Value::Null => first("model_selector_config"),
        config => config,
    };
    let state = match first("state") {
        Value::Null => first("model_selector_state"),
        state => state,
    };
    let listed: Vec<&Value> = config["models"].as_array().into_iter().flatten().collect();
    let model = |id: &str| listed.iter().find(|m| m["id"] == id).copied();
    let family = |m: &Value| {
        m["runtime"]["family"]
            .as_str()
            .or(m["short_name"].as_str())
            .unwrap_or_default()
            .to_lowercase()
    };
    // What each alias means now: as the catalog says, else its family's newest main model.
    let targets: Vec<(&str, &Value)> = CLAUDE_ALIASES
        .iter()
        .filter_map(|alias| {
            let target = config["provider_alias_targets"][alias]["default"].as_str();
            let found = match target {
                Some(id) => model(id),
                None => listed
                    .iter()
                    .find(|m| m["section"] == "main" && family(m) == *alias)
                    .copied(),
            };
            Some((*alias, found?))
        })
        .collect();
    let name_of = |m: &Value| m["name"].as_str().unwrap_or_default().to_owned();
    let mut models: Vec<Model> = if listed.is_empty() {
        CLAUDE_ALIASES
            .iter()
            .map(|alias| Model {
                id: (*alias).into(),
                name: title_case(alias),
                ..Model::default()
            })
            .collect()
    } else {
        targets
            .iter()
            .map(|(alias, m)| {
                let thinking = claude_thinking(m["id"].as_str().unwrap_or_default());
                Model {
                    id: (*alias).into(),
                    name: name_of(m),
                    thinking_levels: thinking.levels,
                    thinking_default: thinking.default,
                    ..Model::default()
                }
            })
            .collect()
    };
    let wanted = state["model"].as_str().unwrap_or_default();
    // "claude-opus-5-5[1m]" is Opus 5.5 with more context.
    let wanted = wanted.split('[').next().unwrap_or_default();
    let alias = |id: &str| targets.iter().find(|(_, m)| m["id"] == id);
    let (default, default_name) = if wanted.is_empty() {
        (String::new(), String::new())
    } else if is_fable(wanted) || model(wanted).is_some_and(|m| is_fable(&family(m))) {
        let opus = models.iter().find(|m| m.id == "opus");
        opus.map_or_else(Default::default, |m| (m.id.clone(), m.name.clone()))
    } else if let Some((alias, m)) = alias(wanted) {
        ((*alias).into(), name_of(m))
    } else {
        (
            wanted.to_owned(),
            model(wanted).map(name_of).unwrap_or_default(),
        )
    };
    let thinking = claude_thinking(&default);
    if !thinking.levels.is_empty() && !models.iter().any(|model| model.id == default) {
        models.push(Model {
            id: default.clone(),
            name: default_name.clone(),
            thinking_levels: thinking.levels,
            thinking_default: thinking.default,
            ..Model::default()
        });
    }
    Catalog {
        plan,
        default,
        default_name,
        models,
        checked_ms: 0,
        ..Catalog::default()
    }
}

/// ChatGPT's plan as Codex names it ("prolite" is Pro, "pro" Pro (More)).
pub fn codex_plan(plan: &str) -> String {
    match plan.to_lowercase().as_str() {
        "free" => "Free".into(),
        "go" => "Go".into(),
        "plus" => "Plus".into(),
        "prolite" | "pro_lite" => "Pro".into(),
        "pro" => "Pro (More)".into(),
        "promax" | "pro_max" => "Pro (Max)".into(),
        "team" => "Team".into(),
        "business" => "Business".into(),
        "enterprise" => "Enterprise".into(),
        "edu" => "Edu".into(),
        other => title_case(other),
    }
}

/// Makes `wanted`, the model the user's own CLI uses (its config, or agy's settings by name), the catalog's
/// default when the catalog lists it, so Settings' "Default (…)" names the model a turn really uses.
pub fn prefer(catalog: &mut Catalog, wanted: Option<&str>) {
    let Some(wanted) = wanted.map(str::trim).filter(|w| !w.is_empty()) else {
        return;
    };
    // agy keeps one model per effort; Notchfolk groups them under the first published variant.
    let medium = agy_medium(wanted);
    let named = wanted
        .trim_end_matches(" (Medium)")
        .trim_end_matches(" (medium)");
    let found = catalog.models.iter().find(|m| m.id == wanted).or_else(|| {
        catalog
            .models
            .iter()
            .find(|m| m.id == medium || m.name == wanted || m.name == named)
    });
    if let Some(model) = found {
        catalog.default.clone_from(&model.id);
        catalog.default_name.clone_from(&model.name);
    }
}

fn codex_thinking(model: &Value) -> ThinkingCapabilities {
    let Some(options) = model["supportedReasoningEfforts"].as_array() else {
        return ThinkingCapabilities::default();
    };
    let default = model["defaultReasoningEffort"].as_str().unwrap_or_default();
    if options.is_empty() {
        return if default.is_empty() {
            ThinkingCapabilities::default()
        } else {
            ThinkingCapabilities {
                levels: vec![default.to_owned()],
                default: default.to_owned(),
            }
        };
    }
    let mut levels: Vec<String> = Vec::new();
    for option in options {
        let Some(level) = option["reasoningEffort"]
            .as_str()
            .filter(|level| !level.is_empty())
        else {
            continue;
        };
        if !levels.iter().any(|existing| existing == level) {
            levels.push(level.to_owned());
        }
    }
    if levels.is_empty() {
        ThinkingCapabilities::default()
    } else {
        ThinkingCapabilities {
            levels,
            default: default.to_owned(),
        }
    }
}

/// Codex's catalog from `account/read` and the pages of `model/list`: the models it shows, by name.
fn codex_catalog(account: &Value, pages: &[Value]) -> Catalog {
    let account = &account["account"];
    let plan = match account["planType"].as_str() {
        Some(plan) if !plan.is_empty() => codex_plan(plan),
        _ if account["type"] == "apiKey" => "API key".into(),
        _ => String::new(),
    };
    let mut catalog = Catalog {
        plan,
        ..Catalog::default()
    };
    let listed = pages
        .iter()
        .flat_map(|page| page["data"].as_array().into_iter().flatten());
    for model in listed.filter(|m| m["hidden"] != true) {
        let Some(id) = model["model"].as_str().or(model["id"].as_str()) else {
            continue;
        };
        let name = model["displayName"]
            .as_str()
            .filter(|n| !n.is_empty())
            .unwrap_or(id);
        if model["isDefault"] == true {
            catalog.default = id.to_owned();
            catalog.default_name = name.to_owned();
        }
        let thinking = codex_thinking(model);
        catalog.models.push(Model {
            id: id.to_owned(),
            name: name.to_owned(),
            thinking_levels: thinking.levels,
            thinking_default: thinking.default,
            ..Model::default()
        });
    }
    catalog
}

/// The efforts agy puts at the end of a model's id ("gemini-4-argon-high"), each a model of its own.
const AGY_EFFORTS: [&str; 7] = ["none", "minimal", "low", "medium", "high", "xhigh", "max"];

/// An agy model's id without its effort, and the effort: ("gemini-4-argon", "high").
fn agy_effort(id: &str) -> (&str, &str) {
    AGY_EFFORTS
        .iter()
        .filter_map(|effort| Some((id.strip_suffix(effort)?.strip_suffix('-')?, *effort)))
        .max_by_key(|(_, effort)| effort.len())
        .unwrap_or((id, ""))
}

/// The medium of an agy model picked at another effort (a pick from before Notchfolk offered medium only).
pub fn agy_medium(id: &str) -> String {
    match agy_effort(id) {
        (base, effort) if !effort.is_empty() => format!("{base}-{EFFORT}"),
        _ => id.to_owned(),
    }
}

/// Vibe's ACP session model options, with the default its own configuration selected and no plan quota.
fn vibe_catalog(listed: &super::vibe::Models) -> Catalog {
    Catalog {
        plan: String::new(),
        default: listed.default.clone(),
        default_name: listed.default_name.clone(),
        models: listed
            .models
            .iter()
            .map(|(id, name)| {
                let thinking = listed.thinking.get(id).cloned().unwrap_or_default();
                Model {
                    id: id.clone(),
                    name: name.clone(),
                    thinking_levels: thinking.levels,
                    thinking_default: thinking.default,
                    ..Model::default()
                }
            })
            .collect(),
        checked_ms: 0,
        ..Catalog::default()
    }
}

/// A published effort suffix in an agy display name, which is shared by every variant of the base model.
fn agy_base_name(name: &str) -> &str {
    let Some(start) = name.rfind(" (") else {
        return name;
    };
    if !name.ends_with(')') {
        return name;
    }
    let effort = &name[start + 2..name.len() - 1];
    if AGY_EFFORTS
        .iter()
        .any(|candidate| candidate.eq_ignore_ascii_case(effort))
    {
        &name[..start]
    } else {
        name
    }
}

/// agy's catalog from `agy models` (`id<TAB>name` lines); its plan cannot be read. Variants of one base model
/// share their first published id, keeping that default distinct from Medium and listing only published efforts.
fn agy_catalog(listed: &str) -> Catalog {
    let listed: Vec<Model> = listed
        .lines()
        .filter_map(|line| {
            let (id, name) = line.split_once('\t')?;
            let (id, name) = (id.trim(), name.trim());
            (!id.is_empty() && !id.contains(char::is_whitespace)).then(|| Model {
                id: id.to_owned(),
                name: if name.is_empty() { id } else { name }.to_owned(),
                ..Model::default()
            })
        })
        .collect();
    let mut models: Vec<Model> = Vec::new();
    for model in &listed {
        let (base, effort) = agy_effort(&model.id);
        if effort.is_empty() {
            models.push(model.clone());
            continue;
        }
        if let Some(existing) = models.iter_mut().find(|candidate| {
            let (candidate_base, candidate_effort) = agy_effort(&candidate.id);
            !candidate_effort.is_empty() && candidate_base == base
        }) {
            if !existing
                .thinking_levels
                .iter()
                .any(|candidate| candidate == effort)
            {
                existing.thinking_levels.push(effort.to_owned());
            }
        } else {
            models.push(Model {
                id: model.id.clone(),
                name: agy_base_name(&model.name).to_owned(),
                thinking_levels: vec![effort.to_owned()],
                thinking_default: effort.to_owned(),
                ..Model::default()
            });
        }
    }
    for model in &mut models {
        model.thinking_levels.sort_by_key(|level| {
            AGY_EFFORTS
                .iter()
                .position(|candidate| candidate == level)
                .unwrap_or(AGY_EFFORTS.len())
        });
    }
    let (default, default_name) = models
        .first()
        .map(|m| (m.id.clone(), m.name.clone()))
        .unwrap_or_default();
    Catalog {
        default,
        default_name,
        models,
        ..Catalog::default()
    }
}

fn grok_thinking(model: &Value) -> ThinkingCapabilities {
    const VALUES: [&str; 7] = ["none", "minimal", "low", "medium", "high", "xhigh", "max"];
    let info = &model["info"];
    if info["model"].as_str() == Some("grok-4.20-multi-agent")
        || info["id"].as_str() == Some("grok-4.20-multi-agent")
    {
        return ThinkingCapabilities::default();
    }
    let Some(options) = info["reasoning_efforts"].as_array() else {
        return ThinkingCapabilities::default();
    };
    let mut levels: Vec<String> = Vec::new();
    let mut values: Vec<String> = Vec::new();
    let mut marked: Vec<bool> = Vec::new();
    for option in options {
        let (id, value, default) = match option {
            Value::String(value) => (value.as_str(), value.as_str(), false),
            Value::Object(_) => {
                let Some(value) = option["value"].as_str() else {
                    continue;
                };
                let id = option["id"].as_str().unwrap_or(value);
                (id, value, option["default"].as_bool().unwrap_or(false))
            }
            _ => continue,
        };
        if id.is_empty() || !VALUES.contains(&value) || levels.iter().any(|level| level == id) {
            continue;
        }
        levels.push(id.to_owned());
        values.push(value.to_owned());
        marked.push(default);
    }
    if levels.is_empty() {
        return ThinkingCapabilities::default();
    }
    let default = if info["reasoning_effort_server_default"].as_bool() == Some(true) {
        String::new()
    } else if let Some(canonical) = info["reasoning_effort"]
        .as_str()
        .filter(|value| !value.is_empty())
    {
        values
            .iter()
            .position(|value| value == canonical)
            .map(|index| levels[index].clone())
            .unwrap_or_default()
    } else {
        let index = marked.iter().position(|default| *default).unwrap_or(0);
        levels[index].clone()
    };
    ThinkingCapabilities { levels, default }
}

/// `grok models` ("* grok-4.7 (default)", "- grok-4.6"), named from its cache, with the plan its
/// settings cache names ("Free", "SuperGrok").
fn grok_catalog(listed: &str, cache: &Value, settings: &Value) -> Catalog {
    let mut catalog = Catalog::default();
    for line in listed.lines().map(str::trim) {
        // "* grok-4.7 (default)", "- grok-4.6", or another bullet a newer Grok may use.
        let Some(rest) = ['*', '-', '•']
            .iter()
            .find_map(|bullet| line.strip_prefix(*bullet))
            .map(str::trim_start)
        else {
            continue;
        };
        let (id, default) = match rest.strip_suffix(" (default)") {
            Some(id) => (id.trim(), true),
            None => (rest.trim(), false),
        };
        if id.is_empty() || id.contains(' ') {
            continue;
        }
        let name = cache["models"][id]["info"]["name"]
            .as_str()
            .filter(|n| !n.is_empty())
            .map_or_else(|| title_case(&id.replace('-', " ")), str::to_owned);
        if default {
            catalog.default = id.to_owned();
            catalog.default_name.clone_from(&name);
        }
        let thinking = grok_thinking(&cache["models"][id]);
        catalog.models.push(Model {
            id: id.to_owned(),
            name,
            thinking_levels: thinking.levels,
            thinking_default: thinking.default,
            ..Model::default()
        });
    }
    catalog.plan = super::grok::plan_in(settings);
    catalog
}

fn omp_catalog(listed: &[super::omp::Listed]) -> Catalog {
    let mut catalog = Catalog::default();
    for model in listed
        .iter()
        .filter(|model| model.current || !model.thinking_levels.is_empty())
    {
        if model.current {
            catalog.default = model.id.clone();
            catalog.default_name = model.name.clone();
        }
        catalog.models.push(Model {
            id: model.id.clone(),
            name: model.name.clone(),
            thinking_levels: model.thinking_levels.clone(),
            thinking_default: model.thinking_default.clone(),
            ..Model::default()
        });
    }
    catalog
}

/// Most of the user's recent opencode models offered.
const OPENCODE_RECENT: usize = 8;

/// `opencode models`, kept to what the user uses: the models they used last in opencode, OpenCode's free
/// ones, and their plan's (Zen's; Go's as OpenCode Go lists them now, `go`, when known). Never a model opencode
/// doesn't list now. The default is their own pick. With a ChatGPT sign-in (`chatgpt`: what Codex lists for
/// the account), an OpenAI model Codex does not list is refused when asked, so it is not offered.
fn opencode_catalog(
    listed: &str,
    preferred: &[String],
    plan: &str,
    go: Option<&[String]>,
    chatgpt: Option<&[String]>,
) -> Catalog {
    let mut listed = super::opencode::listed_models(listed);
    // With a ChatGPT sign-in, an OpenAI model Codex does not list for the account is refused when asked.
    if let Some(allowed) = chatgpt {
        listed.retain(|m| m.provider != "openai" || allowed.contains(&m.base));
    }
    // Free: OpenCode's own free models. A plan's (ChatGPT's) lists at no cost too, but is not free.
    let label = |model: &super::opencode::Listed| {
        if model.free && model.provider == "opencode" {
            format!("{} · free", model.name)
        } else {
            model.name.clone()
        }
    };
    let mut models: Vec<Model> = Vec::new();
    let mut add = |model: &super::opencode::Listed, name: String| {
        if !models.iter().any(|m| m.id == model.id) {
            models.push(Model {
                id: model.id.clone(),
                name,
                thinking_levels: model.thinking_levels.clone(),
                ..Model::default()
            });
        }
    };
    preferred
        .iter()
        .filter_map(|id| listed.iter().find(|m| m.id == *id))
        .take(OPENCODE_RECENT)
        .for_each(|m| add(m, format!("Recent · {}", label(m))));
    // Then each provider the user signed in to in opencode (it lists those alone), newest version first.
    let mut theirs: Vec<_> = listed
        .iter()
        .filter(|m| !matches!(m.provider.as_str(), "opencode" | "opencode-go"))
        .collect();
    theirs.sort_by(|a, b| {
        a.provider
            .cmp(&b.provider)
            .then(version(&b.id).total_cmp(&version(&a.id)))
    });
    for m in theirs {
        add(m, format!("{} · {}", provider_name(&m.provider), m.name));
    }
    for m in &listed {
        if m.provider == "opencode" && m.free {
            add(m, format!("Free · {}", m.name));
        } else if m.provider == "opencode" && plan == "OpenCode Zen" {
            add(m, format!("Zen · {}", m.name));
        } else if m.provider == "opencode-go"
            && plan == "OpenCode Go"
            && go.is_none_or(|go| go.contains(&m.id))
        {
            add(m, format!("Go · {}", m.name));
        }
    }
    let default = preferred
        .iter()
        .find_map(|id| listed.iter().find(|m| m.id == *id))
        .map(|m| (m.id.clone(), label(m)))
        .unwrap_or_default();
    Catalog {
        plan: plan.to_owned(),
        default: default.0,
        default_name: default.1,
        models,
        ..Catalog::default()
    }
}

/// The first version number in a model id: "openai/gpt-6.1-sol" is 6.1; none is 0.
fn version(id: &str) -> f64 {
    let model = id.split_once('/').map_or(id, |(_, model)| model);
    model
        .find(|c: char| c.is_ascii_digit())
        .map(|at| {
            let digits: String = model[at..]
                .chars()
                .take_while(|c| c.is_ascii_digit() || *c == '.')
                .collect();
            digits.trim_end_matches('.').parse().unwrap_or(0.0)
        })
        .unwrap_or(0.0)
}

/// An opencode provider id as people write it: "openai" as "OpenAI", "my-proxy" as "My Proxy".
fn provider_name(id: &str) -> String {
    match id {
        "openai" => "OpenAI".into(),
        "anthropic" => "Anthropic".into(),
        "google" => "Google".into(),
        "openrouter" => "OpenRouter".into(),
        "github-copilot" => "GitHub Copilot".into(),
        "xai" => "xAI".into(),
        "deepseek" => "DeepSeek".into(),
        "mistral" => "Mistral".into(),
        "groq" => "Groq".into(),
        "amazon-bedrock" => "Amazon Bedrock".into(),
        "azure" => "Azure".into(),
        _ => title_case(&id.replace('-', " ")),
    }
}

/// "opus" as "Opus", "gpt_5" as "Gpt 5".
fn title_case(text: &str) -> String {
    text.split(['_', ' '])
        .filter(|word| !word.is_empty())
        .map(|word| {
            let mut chars = word.chars();
            chars.next().map_or(String::new(), |first| {
                first.to_uppercase().chain(chars).collect()
            })
        })
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn hermes_catalog_preserves_routes_and_only_advertised_efforts() {
        let catalog = hermes_catalog_from_value(&json!({
            "model": "vendor/shared",
            "provider": "openrouter",
            "providers": [
                {
                    "slug": "openrouter",
                    "name": "OpenRouter",
                    "models": ["vendor/shared", "vendor/plain"],
                    "capabilities": {
                        "vendor/shared": {
                            "reasoning": true,
                            "reasoning_efforts": ["none", "low", "HIGH", "high", "ultra", 3, ""]
                        },
                        "vendor/plain": {"reasoning": false, "reasoning_efforts": ["high"]}
                    }
                },
                {
                    "slug": "custom:lab",
                    "name": "Lab",
                    "models": ["vendor/shared", "local"],
                    "capabilities": {
                        "vendor/shared": {
                            "reasoning": true,
                            "reasoning_efforts": ["medium", "max", "persistent"]
                        }
                    }
                },
                {"slug": "moa", "name": "MoA", "models": ["default"]},
                {"slug": 7, "models": "not-an-array"}
            ]
        }));

        assert_eq!(catalog.default, "vendor/shared");
        assert_eq!(catalog.default_provider, "openrouter");
        assert_eq!(
            catalog.providers.get("openrouter").map(String::as_str),
            Some("OpenRouter")
        );
        assert!(!catalog.providers.contains_key("moa"));
        assert_eq!(catalog.models.len(), 4);
        assert_eq!(
            catalog
                .thinking_in("vendor/shared", "openrouter")
                .unwrap()
                .levels,
            ["none", "low", "high"]
        );
        assert_eq!(
            catalog
                .thinking_in("vendor/shared", "custom:lab")
                .unwrap()
                .levels,
            ["medium", "max"]
        );
        assert!(
            catalog
                .thinking_in("vendor/plain", "openrouter")
                .unwrap()
                .levels
                .is_empty()
        );
        assert!(catalog.thinking_in("vendor/shared", "missing").is_none());
        assert!(hermes_catalog_from_value(&json!({})).models.is_empty());
    }

    #[test]
    fn vibe_catalog_preserves_its_models_and_default() {
        let listed = crate::assistant::vibe::Models {
            default: "mistral-large".into(),
            default_name: "Mistral Large".into(),
            models: vec![
                ("mistral-large".into(), "Mistral Large".into()),
                ("devstral".into(), "Devstral".into()),
            ],
            thinking: BTreeMap::from([(
                "mistral-large".into(),
                crate::assistant::brain::ThinkingCapabilities {
                    levels: vec!["low".into(), "medium".into(), "high".into()],
                    default: "medium".into(),
                },
            )]),
        };
        let catalog = vibe_catalog(&listed);
        assert_eq!(catalog.plan, "");
        assert_eq!(catalog.default, "mistral-large");
        assert_eq!(catalog.default_name, "Mistral Large");
        assert_eq!(catalog.models[0].thinking_levels, ["low", "medium", "high"]);
        assert_eq!(catalog.models[0].thinking_default, "medium");
        assert!(catalog.models[1].thinking_levels.is_empty());
        assert_eq!(
            ids_and_names(&catalog),
            [("mistral-large", "Mistral Large"), ("devstral", "Devstral")]
        );
        assert!(catalog.allows("devstral") && catalog.allows(""));
    }

    #[test]
    fn model_thinking_capabilities_are_additive() {
        let legacy: Model = serde_json::from_value(json!({"id": "m", "name": "Model"})).unwrap();
        assert!(legacy.thinking_levels.is_empty());
        assert_eq!(legacy.thinking_default, "");

        let capable: Model = serde_json::from_value(json!({
            "id": "m",
            "name": "Model",
            "thinking_levels": ["low", "high"],
            "thinking_default": "high"
        }))
        .unwrap();
        assert_eq!(capable.thinking_levels, ["low", "high"]);
        assert_eq!(capable.thinking_default, "high");
        assert_eq!(
            serde_json::to_value(capable).unwrap()["thinking_levels"],
            json!(["low", "high"])
        );
    }

    #[test]
    fn grok_lists_with_any_bullet() {
        let catalog = grok_catalog(
            "Available models:\n* grok-4.7 (default)\n•grok-4.6\n-  grok-code\n",
            &Value::Null,
            &Value::Null,
        );
        let ids: Vec<&str> = catalog.models.iter().map(|m| m.id.as_str()).collect();
        assert_eq!(ids, ["grok-4.7", "grok-4.6", "grok-code"]);
        assert_eq!(catalog.default, "grok-4.7");
    }

    #[test]
    fn the_default_is_the_model_the_users_own_cli_uses() {
        let model = |id: &str, name: &str| Model {
            id: id.into(),
            name: name.into(),
            ..Model::default()
        };
        let catalog = || Catalog {
            default: "gemini-4-neon-medium".into(),
            default_name: "Gemini 4 Neon".into(),
            models: vec![
                model("gemini-4-neon-medium", "Gemini 4 Neon"),
                model("gemini-4-argon-medium", "Gemini 4 Argon"),
                model("gemini-pro-orchestrator-g1-pro", "Orchestrator (Argon)"),
            ],
            ..Catalog::default()
        };
        // By name, as agy keeps it.
        let mut by_name = catalog();
        prefer(&mut by_name, Some("Orchestrator (Argon)"));
        assert_eq!(by_name.default, "gemini-pro-orchestrator-g1-pro");
        // By id at another effort: its medium.
        let mut by_effort = catalog();
        prefer(&mut by_effort, Some("gemini-4-argon-high"));
        assert_eq!(
            (by_effort.default.as_str(), by_effort.default_name.as_str()),
            ("gemini-4-argon-medium", "Gemini 4 Argon")
        );
        // Not on the account, or none: the CLI's own default stays.
        let mut missing = catalog();
        prefer(&mut missing, Some("gpt-5.3-codex-spark"));
        prefer(&mut missing, None);
        assert_eq!(missing.default, "gemini-4-neon-medium");
    }

    #[test]
    fn offers_a_chatgpt_sign_in_only_the_models_codex_lists() {
        let listed = "openai/gpt-6.1-sol\n{\"name\": \"GPT-6.1 Sol\", \"api\": {\"id\": \"gpt-6.1-sol\"}}\n\
                      openai/gpt-6.1-sol-fast\n{\"name\": \"GPT-6.1 Sol Fast\", \"api\": {\"id\": \"gpt-6.1-sol\"}}\n\
                      openai/gpt-5.5\n{\"name\": \"GPT-5.5\", \"api\": {\"id\": \"gpt-5.5\"}}\n\
                      opencode/big-pickle\n{\"name\": \"Big Pickle\", \"cost\": {\"input\": 0, \"output\": 0}}\n";
        let ids = |catalog: Catalog| catalog.models.into_iter().map(|m| m.id).collect::<Vec<_>>();
        let codex = ["gpt-6.1-sol".to_owned(), "gpt-6-astra".to_owned()];
        assert_eq!(
            ids(opencode_catalog(
                listed,
                &[],
                "Free models",
                None,
                Some(&codex)
            )),
            [
                "openai/gpt-6.1-sol",
                "openai/gpt-6.1-sol-fast",
                "opencode/big-pickle"
            ]
        );
        // An API key, or no Codex to ask: all of them.
        assert_eq!(
            ids(opencode_catalog(listed, &[], "Free models", None, None)).len(),
            4
        );
    }

    /// Claude Code's cached catalog for a Team account, as on 2026-10-26 (trimmed).
    fn claude_cached(default: &str) -> Value {
        let model = |id: &str, name: &str, section: &str, family: &str| {
            json!({"id": id, "name": name, "short_name": title_case(family), "section": section,
                "runtime": {"family": family}})
        };
        json!({"version": 2, "catalog": {"surface": "cc", "config": {"id": "cc", "models": [
            model("claude-opus-5-5", "Opus 5.5", "main", "opus"),
            model("claude-fable-5-1", "Fable 5.1", "main", "fable"),
            model("claude-sonnet-5-5", "Sonnet 5.5", "main", "sonnet"),
            model("claude-haiku-5-5", "Haiku 5.5", "main", "haiku"),
            model("claude-opus-5", "Opus 5", "overflow", "opus"),
            model("claude-sonnet-4-6", "Sonnet 4.6", "overflow", "sonnet")],
            "provider_alias_targets": {"fable": {"default": "claude-fable-5-1"},
                "haiku": {"default": "claude-haiku-5-5"}, "opus": {"default": "claude-opus-5-5"},
                "sonnet": {"default": "claude-sonnet-5-5"}}},
            "state": {"id": "cc", "model": default}}})
    }

    fn ids_and_names(catalog: &Catalog) -> Vec<(&str, &str)> {
        let models = catalog.models.iter();
        models.map(|m| (m.id.as_str(), m.name.as_str())).collect()
    }

    #[test]
    fn reads_claudes_catalog_without_fable() {
        let catalog = claude_catalog(&claude_cached("claude-opus-5-5"), "Team".into());
        assert_eq!(
            ids_and_names(&catalog),
            [
                ("opus", "Opus 5.5"),
                ("sonnet", "Sonnet 5.5"),
                ("haiku", "Haiku 5.5")
            ]
        );
        assert_eq!(
            (catalog.default.as_str(), catalog.default_name.as_str()),
            ("opus", "Opus 5.5")
        );
        assert_eq!(catalog.plan, "Team");
        // An account whose default is Fable runs with Opus.
        let fable = claude_catalog(&claude_cached("claude-fable-5-1[1m]"), String::new());
        assert_eq!(
            (fable.default.as_str(), fable.default_name.as_str()),
            ("opus", "Opus 5.5")
        );
        assert!(!fable.allows("fable") && fable.allows("sonnet") && fable.allows(""));
        // A default that is no alias's stays as it is.
        let older = claude_catalog(&claude_cached("claude-sonnet-4-6"), String::new());
        assert_eq!(older.default, "claude-sonnet-4-6");
        assert_eq!(older.default_name, "Sonnet 4.6");
        assert!(older.allows("claude-sonnet-4-6"));
    }

    #[test]
    fn claude_efforts_follow_the_documented_model_versions() {
        let all = ["low", "medium", "high", "xhigh", "max"];
        let legacy = ["low", "medium", "high", "max"];
        for (id, levels, default) in [
            ("claude-fable-5-1", &all[..], "high"),
            ("claude-fable-5-2", &all[..], "medium"),
            ("claude-opus-4-5", &[][..], ""),
            ("claude-opus-4-6", &legacy[..], "high"),
            ("claude-opus-4-7", &all[..], "xhigh"),
            ("claude-opus-4-7-20260101", &all[..], "xhigh"),
            ("claude-opus-4-8", &all[..], "high"),
            ("claude-opus-5", &all[..], "high"),
            ("claude-opus-5-5", &all[..], "medium"),
            ("claude-opus-5-6", &all[..], "medium"),
            ("claude-sonnet-4-5", &[][..], ""),
            ("claude-sonnet-4-6", &legacy[..], "high"),
            ("claude-sonnet-5", &all[..], "high"),
            ("claude-sonnet-5-5", &all[..], "medium"),
            ("claude-sonnet-5-6", &all[..], "medium"),
            ("claude-haiku-4-5", &[][..], ""),
            ("claude-haiku-5-5", &all[..], "medium"),
            ("claude-opus-five", &[][..], ""),
            ("another-provider/model", &[][..], ""),
        ] {
            let thinking = claude_thinking(id);
            assert_eq!(thinking.levels, levels, "{id}");
            assert_eq!(thinking.default, default, "{id}");
        }

        let catalog = claude_catalog(&claude_cached("claude-opus-5-5"), "Team".into());
        for alias in ["opus", "sonnet", "haiku"] {
            let model = catalog
                .models
                .iter()
                .find(|model| model.id == alias)
                .unwrap();
            assert_eq!(model.thinking_levels, all, "{alias}");
            assert_eq!(model.thinking_default, "medium", "{alias}");
        }
        let older = claude_catalog(&claude_cached("claude-sonnet-4-6"), String::new());
        let custom = older
            .models
            .iter()
            .find(|model| model.id == "claude-sonnet-4-6")
            .unwrap();
        assert_eq!(custom.thinking_levels, legacy);
        assert_eq!(custom.thinking_default, "high");
        assert!(
            claude_catalog(&Value::Null, "API key".into())
                .models
                .iter()
                .all(|model| model.thinking_levels.is_empty())
        );
        let unknown = claude_catalog(&claude_cached("another-provider/model"), String::new());
        assert!(
            !unknown
                .models
                .iter()
                .any(|model| model.id == unknown.default)
        );
    }

    #[test]
    fn reads_claudes_catalog_in_its_other_shapes() {
        // As the server sends it, and from a Claude Code that kept no alias targets.
        let cached = claude_cached("claude-haiku-5-5");
        let mut config = cached["catalog"]["config"].clone();
        config
            .as_object_mut()
            .unwrap()
            .remove("provider_alias_targets");
        let sent = json!({"model_selector_config": [config],
            "model_selector_state": [cached["catalog"]["state"]]});
        let catalog = claude_catalog(&sent, String::new());
        assert_eq!(
            ids_and_names(&catalog),
            [
                ("opus", "Opus 5.5"),
                ("sonnet", "Sonnet 5.5"),
                ("haiku", "Haiku 5.5")
            ]
        );
        assert_eq!(catalog.default, "haiku");
        // No catalog at all: the aliases by family name, Claude Code's own default.
        let none = claude_catalog(&Value::Null, "API key".into());
        assert_eq!(
            ids_and_names(&none),
            [("opus", "Opus"), ("sonnet", "Sonnet"), ("haiku", "Haiku")]
        );
        assert_eq!(none.default, "");
    }

    #[test]
    fn names_claudes_plans_as_the_account_has_them() {
        let plan = |kind: &str, tier: &str, account: Value| {
            claude_plan_of(
                &json!({"subscriptionType": kind, "rateLimitTier": tier}),
                &account,
            )
        };
        assert_eq!(plan("pro", "default_claude_pro", Value::Null), "Pro");
        // Claude Code says "Claude Max" and "Claude Team" whatever the usage tier or seat.
        assert_eq!(plan("max", "default_claude_max_20x", Value::Null), "Max");
        let team = json!({"seatTier": "team_tier_1", "organizationType": "claude_team"});
        assert_eq!(plan("team", "default_claude_max_5x", team), "Team");
        assert_eq!(plan("enterprise", "", Value::Null), "Enterprise");
        // The account's own words win; without a sign-in's word, its organization's kind.
        let named = json!({"organization": {"plan_display_name": "Team Plus"}});
        assert_eq!(plan("team", "", named), "Team Plus");
        let only_account = json!({"organizationType": "claude_team"});
        assert_eq!(plan("", "", only_account), "Team");
        assert_eq!(plan("", "", Value::Null), "");
    }

    #[test]
    fn reads_codexs_models_and_plan() {
        let model = |id: &str, name: &str, default: bool, hidden: bool| {
            json!({"id": id, "model": id, "displayName": name, "hidden": hidden, "isDefault": default,
                "upgrade": null, "supportedReasoningEfforts": []})
        };
        let pages = [
            json!({"data": [model("gpt-6.1-sol", "GPT-6.1-Sol", true, false),
                model("gpt-6-astra", "GPT-6-Astra", false, false)], "nextCursor": "2"}),
            json!({"data": [model("gpt-5.6-luna", "GPT-5.6-Luna", false, false),
                model("codex-auto-review", "Auto review", false, true)], "nextCursor": null}),
        ];
        let account = json!({"account": {"type": "chatgpt", "planType": "prolite"}});
        let catalog = codex_catalog(&account, &pages);
        assert_eq!(catalog.plan, "Pro");
        assert_eq!(
            ids_and_names(&catalog),
            [
                ("gpt-6.1-sol", "GPT-6.1-Sol"),
                ("gpt-6-astra", "GPT-6-Astra"),
                ("gpt-5.6-luna", "GPT-5.6-Luna")
            ]
        );
        assert_eq!(
            (catalog.default.as_str(), catalog.default_name.as_str()),
            ("gpt-6.1-sol", "GPT-6.1-Sol")
        );
        let api_key = json!({"account": {"type": "apiKey"}});
        assert_eq!(codex_catalog(&api_key, &[]).plan, "API key");
        let names: Vec<String> = [
            "free", "go", "plus", "prolite", "pro", "promax", "team", "business",
        ]
        .into_iter()
        .map(codex_plan)
        .collect();
        assert_eq!(
            names,
            [
                "Free",
                "Go",
                "Plus",
                "Pro",
                "Pro (More)",
                "Pro (Max)",
                "Team",
                "Business"
            ]
        );
        assert_eq!(
            (codex_plan("enterprise"), codex_plan("edu")),
            ("Enterprise".into(), "Edu".into())
        );
    }

    #[test]
    fn codex_catalog_preserves_only_advertised_efforts() {
        let model = |id: &str, efforts: Value, default: &str| {
            json!({"id": id, "model": id, "displayName": id, "hidden": false,
                "supportedReasoningEfforts": efforts, "defaultReasoningEffort": default})
        };
        let pages = [json!({"data": [
            model("gpt-6", json!([
                {"reasoningEffort": "low", "description": "Low"},
                {"reasoningEffort": "medium", "description": "Medium"},
                {"reasoningEffort": "high", "description": "High"},
                {"reasoningEffort": "low", "description": "Duplicate"}
            ]), "medium"),
            model("gpt-fixed", json!([]), "high"),
            model("gpt-unknown", json!([]), ""),
            model("gpt-malformed", json!({"reasoningEffort": "high"}), "medium"),
            model("gpt-bad-options", json!(["high", {"reasoningEffort": 7}]), "medium")
        ]})];
        let catalog = codex_catalog(&json!({"account": {"planType": "pro"}}), &pages);
        let model = |id: &str| catalog.models.iter().find(|model| model.id == id).unwrap();
        assert_eq!(model("gpt-6").thinking_levels, ["low", "medium", "high"]);
        assert_eq!(model("gpt-6").thinking_default, "medium");
        assert_eq!(model("gpt-fixed").thinking_levels, ["high"]);
        assert_eq!(model("gpt-fixed").thinking_default, "high");
        for id in ["gpt-unknown", "gpt-malformed", "gpt-bad-options"] {
            assert!(model(id).thinking_levels.is_empty(), "{id}");
            assert!(model(id).thinking_default.is_empty(), "{id}");
        }
    }

    #[test]
    fn reads_agys_models() {
        let listed = "gemini-3.8-flash-high\tGemini 3.8 Flash (High)\n\
                      gemini-3.8-flash-low\tGemini 3.8 Flash (Low)\n\
                      claude-sonnet-4-6\tClaude Sonnet 4.6 (Thinking)\n\
                      Fetching available models...\n\
                      gpt-oss-120b-medium\t\n";
        let catalog = agy_catalog(listed);
        assert_eq!(
            ids_and_names(&catalog),
            [
                ("gemini-3.8-flash-high", "Gemini 3.8 Flash"),
                ("claude-sonnet-4-6", "Claude Sonnet 4.6 (Thinking)"),
                ("gpt-oss-120b-medium", "gpt-oss-120b-medium")
            ]
        );
        assert_eq!(catalog.models[0].thinking_levels, ["low", "high"]);
        assert_eq!(catalog.models[0].thinking_default, "high");
        assert!(catalog.models[1].thinking_levels.is_empty());
        assert_eq!(catalog.models[2].thinking_levels, ["medium"]);
        assert_eq!(
            (catalog.plan.as_str(), catalog.default.as_str()),
            ("", "gemini-3.8-flash-high")
        );
    }

    #[test]
    fn groups_agy_variants_under_one_canonical_model() {
        let listed = "gemini-4-argon-high\tGemini 4 Argon (High)\n\
                      gemini-4-argon-low\tGemini 4 Argon (Low)\n\
                      gemini-4-argon-medium\tGemini 4 Argon (Medium)\n\
                      gemini-4-argon-xhigh\tGemini 4 Argon (XHigh)\n\
                      claude-opus-5-5-low\tClaude Opus 5.5 (Low)\n\
                      claude-opus-5-5-high\tClaude Opus 5.5 (High)\n\
                      gpt-oss-120b-medium\tGPT-OSS 120B (Medium)\n";
        let catalog = agy_catalog(listed);
        assert_eq!(
            ids_and_names(&catalog),
            [
                ("gemini-4-argon-high", "Gemini 4 Argon"),
                ("claude-opus-5-5-low", "Claude Opus 5.5"),
                ("gpt-oss-120b-medium", "GPT-OSS 120B")
            ]
        );
        assert_eq!(
            catalog.models[0].thinking_levels,
            ["low", "medium", "high", "xhigh"]
        );
        assert_eq!(catalog.models[0].thinking_default, "high");
        assert_eq!(catalog.models[1].thinking_levels, ["low", "high"]);
        assert_eq!(catalog.models[1].thinking_default, "low");
        assert_eq!(catalog.models[2].thinking_levels, ["medium"]);
        assert_eq!(
            (catalog.default.as_str(), catalog.default_name.as_str()),
            ("gemini-4-argon-high", "Gemini 4 Argon")
        );
        assert_eq!(agy_medium("gemini-4-argon-high"), "gemini-4-argon-medium");
        assert_eq!(agy_medium("gemini-4-argon-xhigh"), "gemini-4-argon-medium");
        assert_eq!(agy_medium("claude-opus-5-5-low"), "claude-opus-5-5-medium");
        assert_eq!(agy_medium("claude-sonnet-4-6"), "claude-sonnet-4-6");
    }

    #[test]
    fn catalog_signature_includes_thinking_capabilities() {
        let mut catalog = agy_catalog(
            "gemini-4-argon-low\tGemini 4 Argon (Low)\n\
             gemini-4-argon-medium\tGemini 4 Argon (Medium)\n",
        );
        let before = catalog.signature();
        assert_eq!(before, catalog.clone().signature());
        catalog.models[0].thinking_levels.push("high".into());
        assert_ne!(before, catalog.signature());
    }

    #[test]
    fn a_refused_model_is_left_out_for_a_week() {
        let mut saved = Saved::default();
        let listed = Catalog {
            plan: "Plus".into(),
            default: "gpt-6.1-sol".into(),
            default_name: "GPT-6.1-Sol".into(),
            models: vec![Model {
                id: "gpt-6.1-sol".into(),
                name: "GPT-6.1-Sol".into(),
                ..Model::default()
            }],
            checked_ms: 1,
            ..Catalog::default()
        };
        assert!(saved.take(Provider::Codex, Found::Catalog(listed.clone()), 5));
        // Refused though listed: left out a while, never its default.
        saved.refuse(Provider::Codex, "gpt-6.1-sol", 10);
        saved.refuse(Provider::Codex, "gpt-5.6-luna", 10);
        let more = Catalog {
            models: vec![
                listed.models[0].clone(),
                Model {
                    id: "gpt-5.6-luna".into(),
                    name: "GPT-5.6-Luna".into(),
                    ..Model::default()
                },
            ],
            ..listed
        };
        // The one it refused is left out: the list is as it was.
        assert!(!saved.take(Provider::Codex, Found::Catalog(more.clone()), 20));
        assert_eq!(saved.catalogs["codex"].models.len(), 1);
        // A week on, offered again.
        assert!(saved.take(Provider::Codex, Found::Catalog(more), 20 + REFUSED_FOR));
        assert_eq!(saved.catalogs["codex"].models.len(), 2);
        // An empty model is never recorded.
        saved.refuse(Provider::Codex, "", 30);
        assert!(!saved.refused["codex"].contains_key(""));
    }

    #[test]
    fn tells_of_a_stand_in_once_per_pick() {
        let mut switched = BTreeMap::new();
        assert!(told(&mut switched, "codex", Some("gpt-6-astra")));
        assert!(!told(&mut switched, "codex", Some("gpt-6-astra")));
        // Another pick is news; so is the same one after it was allowed again.
        assert!(told(&mut switched, "codex", Some("gpt-6-sol")));
        assert!(!told(&mut switched, "codex", None));
        assert!(told(&mut switched, "codex", Some("gpt-6-sol")));
        assert!(told(&mut switched, "claude", Some("opus")));
    }

    #[test]
    fn looks_again_only_as_often_as_each_reason_allows() {
        let minutes = |m: u64| Some(Duration::from_secs(m * 60));
        let now = 100 * 3_600_000;
        let fresh = Catalog {
            checked_ms: now - 3_600_000,
            ..Catalog::default()
        };
        let stale = Catalog {
            checked_ms: now - 7 * 3_600_000,
            ..Catalog::default()
        };
        // Claude's own file: whenever.
        assert!(due(
            Provider::Claude,
            Why::Warm,
            Some(&fresh),
            minutes(0),
            now
        ));
        assert!(due(Provider::Codex, Why::Asked, None, None, now));
        assert!(!due(
            Provider::Codex,
            Why::Asked,
            None,
            Some(Duration::from_secs(5)),
            now
        ));
        assert!(!due(Provider::Codex, Why::Plan, None, minutes(5), now));
        assert!(due(Provider::Codex, Why::Plan, None, minutes(10), now));
        // Opening the assistant: agy's list every 6 hours, Codex's only when there is none.
        assert!(!due(Provider::Agy, Why::Warm, Some(&fresh), None, now));
        assert!(due(Provider::Agy, Why::Warm, Some(&stale), None, now));
        assert!(!due(
            Provider::Agy,
            Why::Warm,
            Some(&stale),
            minutes(30),
            now
        ));
        assert!(!due(Provider::Codex, Why::Warm, Some(&stale), None, now));
        assert!(due(Provider::Codex, Why::Warm, None, None, now));
    }

    /// The real catalogs on this computer, as Settings would get them.
    #[tokio::test]
    #[ignore = "asks the real AIs' CLIs"]
    async fn lists_the_real_models() {
        for provider in Provider::all() {
            match read(provider).await {
                Found::Catalog(catalog) => println!(
                    "{}: {}",
                    provider.id(),
                    serde_json::to_string(&catalog).unwrap()
                ),
                Found::Gone => println!("{}: not installed or signed out", provider.id()),
                Found::Failed => println!("{}: failed", provider.id()),
            }
        }
    }

    #[test]
    fn a_providers_newest_models_come_first() {
        let listed: String = [
            "gpt-5.4",
            "gpt-5.4-mini",
            "gpt-6-sol",
            "gpt-6.1-sol",
            "gpt-6.1-sol-fast",
        ]
        .iter()
        .map(|id| format!("openai/{id}\n{{\n  \"name\": \"{id}\"\n}}\n"))
        .collect();
        let names: Vec<String> = opencode_catalog(&listed, &[], "Free models", None, None)
            .models
            .into_iter()
            .map(|m| m.name)
            .collect();
        assert_eq!(
            names,
            [
                "OpenAI · gpt-6.1-sol",
                "OpenAI · gpt-6.1-sol-fast",
                "OpenAI · gpt-6-sol",
                "OpenAI · gpt-5.4",
                "OpenAI · gpt-5.4-mini"
            ]
        );
    }

    #[test]
    fn opencode_offers_recent_your_providers_free_and_go_models_only() {
        let free = "\"cost\": {\"input\": 0, \"output\": 0}";
        let paid = "\"cost\": {\"input\": 3, \"output\": 15}";
        let listed = format!(
            "opencode/big-pickle\n{{\n  \"name\": \"Big Pickle\", {free}\n}}\n\
             opencode/claude-opus\n{{\n  \"name\": \"Claude Opus\", {paid}\n}}\n\
             opencode/mimo-free\n{{\n  \"name\": \"MiMo\", {free}\n}}\n\
             opencode-go/qwen-max\n{{\n  \"name\": \"Qwen Max\", {paid}\n}}\n\
             anthropic/claude-sonnet-5\n{{\n  \"name\": \"Claude Sonnet 5\", {paid}\n}}\n\
             openrouter/some-model\n{{\n  \"name\": \"Some Model\", {paid}\n}}\n\
             openai/gpt-6\n{{\n  \"name\": \"GPT-6\", {free}\n}}\n"
        );
        // Used last in opencode: one gone, one paid, one free.
        let preferred = [
            "openai/gone".to_owned(),
            "anthropic/claude-sonnet-5".to_owned(),
            "opencode/mimo-free".to_owned(),
        ];
        let catalog = opencode_catalog(&listed, &preferred, "OpenCode Go", None, None);
        assert_eq!(
            ids_and_names(&catalog),
            [
                ("anthropic/claude-sonnet-5", "Recent · Claude Sonnet 5"),
                ("opencode/mimo-free", "Recent · MiMo · free"),
                // Signed in to them in opencode; ChatGPT's at no cost is still not "free".
                ("openai/gpt-6", "OpenAI · GPT-6"),
                ("openrouter/some-model", "OpenRouter · Some Model"),
                ("opencode/big-pickle", "Free · Big Pickle"),
                ("opencode-go/qwen-max", "Go · Qwen Max"),
            ]
        );
        // The first pick it still lists; none, and opencode chooses.
        assert_eq!(
            (catalog.default.as_str(), catalog.default_name.as_str()),
            ("anthropic/claude-sonnet-5", "Claude Sonnet 5")
        );
        assert_eq!(catalog.plan, "OpenCode Go");
        assert_eq!(
            opencode_catalog(&listed, &[], "Free models", None, None).default,
            ""
        );
        // Nothing listed, nothing offered: never a made-up model.
        assert!(
            opencode_catalog("", &preferred, "Free models", None, None)
                .models
                .is_empty()
        );
        let names = |plan, go| -> Vec<String> {
            let catalog = opencode_catalog(&listed, &[], plan, go, None);
            catalog.models.into_iter().map(|m| m.name).collect()
        };
        // Go's own list now: a model it dropped goes, though opencode still lists it.
        let go = ["opencode-go/other".to_owned()];
        assert!(
            !names("OpenCode Go", Some(&go))
                .iter()
                .any(|n| n.starts_with("Go ·"))
        );
        // A Zen key: its paid models too; without one, only the free.
        assert!(names("OpenCode Zen", None).contains(&"Zen · Claude Opus".to_owned()));
        let free = names("Free models", None);
        assert!(
            !free
                .iter()
                .any(|n| n.starts_with("Zen ·") || n.starts_with("Go ·"))
        );
    }

    #[test]
    fn opencode_catalog_preserves_each_models_thinking_levels() {
        let listed = "openai/gpt-6\n{\"name\":\"GPT-6\",\"variants\":[\"low\",{\"id\":\"medium\"},\"high\"]}\nopenai/gpt-5\n{\"name\":\"GPT-5\",\"variants\":[]}\n";
        let catalog = opencode_catalog(listed, &[], "Free models", None, None);
        let gpt6 = catalog
            .models
            .iter()
            .find(|model| model.id == "openai/gpt-6")
            .unwrap();
        assert_eq!(gpt6.thinking_levels, ["low", "medium", "high"]);
        assert!(gpt6.thinking_default.is_empty());
        let gpt5 = catalog
            .models
            .iter()
            .find(|model| model.id == "openai/gpt-5")
            .unwrap();
        assert!(gpt5.thinking_levels.is_empty());
        assert!(gpt5.thinking_default.is_empty());
    }

    #[test]
    fn omp_catalog_preserves_verified_thinking_and_the_current_default() {
        let listed = vec![
            super::super::omp::Listed {
                id: "openai/gpt-6".into(),
                name: "GPT-6".into(),
                thinking_levels: vec!["low".into(), "high".into()],
                thinking_default: "high".into(),
                current: false,
            },
            super::super::omp::Listed {
                id: "anthropic/claude-sonnet".into(),
                name: "Claude Sonnet".into(),
                thinking_levels: vec!["medium".into()],
                thinking_default: "medium".into(),
                current: true,
            },
            super::super::omp::Listed {
                id: "openai/gpt-plain".into(),
                name: "GPT Plain".into(),
                thinking_levels: Vec::new(),
                thinking_default: String::new(),
                current: false,
            },
        ];
        let catalog = omp_catalog(&listed);
        assert_eq!(catalog.default, "anthropic/claude-sonnet");
        assert_eq!(catalog.default_name, "Claude Sonnet");
        assert!(catalog.plan.is_empty());
        assert_eq!(catalog.models.len(), 2);
        assert!(
            !catalog
                .models
                .iter()
                .any(|model| model.id == "openai/gpt-plain")
        );
        assert_eq!(catalog.models[0].thinking_levels, ["low", "high"]);
        assert_eq!(catalog.models[0].thinking_default, "high");
        assert_eq!(catalog.models[1].thinking_levels, ["medium"]);
    }

    #[test]
    fn grok_efforts_use_advertised_menu_ids_and_defaults() {
        let option = |id: &str, value: &str, default: bool| json!({"id": id, "value": value, "default": default});
        let model = |efforts: Value, default: Value, server_default: bool| {
            json!({"info": {"reasoning_efforts": efforts, "reasoning_effort": default,
                "reasoning_effort_server_default": server_default}})
        };
        let current = model(
            json!([
                option("low", "low", false),
                option("medium", "medium", false),
                option("high", "high", true),
                option("deep", "xhigh", false),
                option("low", "low", false)
            ]),
            json!("high"),
            false,
        );
        let thinking = grok_thinking(&current);
        assert_eq!(thinking.levels, ["low", "medium", "high", "deep"]);
        assert_eq!(thinking.default, "high");

        let marked = model(
            json!([
                option("balanced", "medium", true),
                option("deep", "xhigh", false)
            ]),
            Value::Null,
            false,
        );
        assert_eq!(grok_thinking(&marked).default, "balanced");
        let remapped = model(
            json!([option("deep", "xhigh", false)]),
            json!("xhigh"),
            false,
        );
        assert_eq!(grok_thinking(&remapped).default, "deep");
        let legacy = model(json!(["none", "low", "medium"]), json!("low"), false);
        assert_eq!(grok_thinking(&legacy).levels, ["none", "low", "medium"]);
        assert_eq!(grok_thinking(&legacy).default, "low");
        let capped = model(json!(["low", "medium", "high"]), json!("high"), false);
        assert_eq!(grok_thinking(&capped).levels, ["low", "medium", "high"]);
        let server = model(json!(["low", "high"]), Value::Null, true);
        assert_eq!(grok_thinking(&server).default, "");
        let empty = model(json!([]), json!("high"), false);
        assert!(grok_thinking(&empty).levels.is_empty());
        assert!(grok_thinking(&empty).default.is_empty());
        let invalid = model(
            json!(["low", option("deep", "quantum", false), {"id": "broken"}]),
            json!("low"),
            false,
        );
        assert_eq!(grok_thinking(&invalid).levels, ["low"]);
        assert!(
            grok_thinking(&model(
                json!([option("deep", "quantum", false)]),
                json!("high"),
                false,
            ))
            .levels
            .is_empty()
        );
        assert!(grok_thinking(&json!({"info": {}})).levels.is_empty());
        let multi_agent = json!({"info": {"id": "grok-4.20-multi-agent",
            "model": "grok-4.20-multi-agent", "reasoning_efforts": ["low", "high", "xhigh"]}});
        assert!(grok_thinking(&multi_agent).levels.is_empty());

        let cache = json!({"models": {"grok-4.7": current, "grok-4.3": legacy}});
        let catalog = grok_catalog("* grok-4.7 (default)\n- grok-4.3", &cache, &Value::Null);
        assert_eq!(
            catalog.models[0].thinking_levels,
            ["low", "medium", "high", "deep"]
        );
        assert_eq!(catalog.models[1].thinking_levels, ["none", "low", "medium"]);
    }

    #[test]
    fn grok_lists_its_models_by_name_with_the_plan() {
        let listed = "You are logged in with grok.com.\n\nDefault model: grok-4.7\n\nAvailable models:\n  * grok-4.7 (default)\n  - grok-4.6\n";
        let cache = serde_json::json!({"models": {"grok-4.7": {"info": {"id": "grok-4.7", "name": "Grok 4.7"}}}});
        let payload =
            serde_json::json!({"settings": {"subscription_tier_display": "Free"}}).to_string();
        let catalog = grok_catalog(listed, &cache, &serde_json::json!({"payload": payload}));
        assert_eq!(catalog.plan, "Free");
        assert_eq!(
            (catalog.default.as_str(), catalog.default_name.as_str()),
            ("grok-4.7", "Grok 4.7")
        );
        let names: Vec<&str> = catalog.models.iter().map(|m| m.name.as_str()).collect();
        assert_eq!(names, ["Grok 4.7", "Grok 4.6"]);
        // "Default model: grok-4.7" is not a model line.
        assert!(!catalog.allows("Default"));
    }
}
