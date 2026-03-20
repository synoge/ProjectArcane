use llama_cpp_v3::backend::Backend;
use llama_cpp_v3::{LlamaBackend, LlamaBatch, LlamaContext, LlamaModel, LlamaSampler, LoadOptions};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;
use tauri::{AppHandle, Manager};

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddedChatMessage {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddedGenerateRequest {
    pub model_id: Option<String>,
    pub prompt: Option<String>,
    pub system_instruction: Option<String>,
    pub messages: Option<Vec<EmbeddedChatMessage>>,
    pub max_tokens: Option<u32>,
    pub context_size: Option<u32>,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddedGenerateResponse {
    pub text: String,
    pub model_id: String,
    pub prompt_tokens: u32,
    pub completion_tokens: u32,
    pub time_to_first_token_ms: u64,
    pub total_time_ms: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddedHealthResponse {
    pub ok: bool,
    pub model_id: Option<String>,
    pub loaded: bool,
    pub message: String,
}

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct LocalModelInstall {
    id: String,
    status: String,
    file_name: Option<String>,
    installed_path: Option<String>,
}

#[derive(Clone)]
pub struct EmbeddedLlamaState {
    inner: Arc<Mutex<EmbeddedLlamaRuntime>>,
}

impl Default for EmbeddedLlamaState {
    fn default() -> Self {
        Self {
            inner: Arc::new(Mutex::new(EmbeddedLlamaRuntime::default())),
        }
    }
}

#[derive(Default)]
struct EmbeddedLlamaRuntime {
    loaded_model: Option<LoadedEmbeddedModel>,
    cancel_flag: Arc<AtomicBool>,
}

struct LoadedEmbeddedModel {
    model_id: String,
    model_path: PathBuf,
    model: Arc<LlamaModel>,
}

impl EmbeddedLlamaState {
    pub fn cancel_generation(&self) {
        if let Ok(runtime) = self.inner.lock() {
            runtime.cancel_flag.store(true, Ordering::SeqCst);
        }
    }
}

fn app_models_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Failed to resolve app data directory: {error}"))?
        .join("models");

    fs::create_dir_all(&dir).map_err(|error| format!("Failed to create models directory: {error}"))?;
    Ok(dir)
}

fn install_manifest_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app_models_dir(app)?.join("installs.json"))
}

fn backend_cache_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Failed to resolve app data directory: {error}"))?
        .join("llama-backend");
    fs::create_dir_all(&dir).map_err(|error| format!("Failed to create llama backend cache directory: {error}"))?;
    Ok(dir)
}

fn read_installs(app: &AppHandle) -> Result<Vec<LocalModelInstall>, String> {
    let path = install_manifest_path(app)?;
    if !path.exists() {
        return Ok(Vec::new());
    }

    let content = fs::read_to_string(&path).map_err(|error| format!("Failed to read install manifest: {error}"))?;
    if content.trim().is_empty() {
        return Ok(Vec::new());
    }

    serde_json::from_str(&content).map_err(|error| format!("Failed to parse install manifest: {error}"))
}

fn resolve_installed_model_path(app: &AppHandle, model_id: &str) -> Result<PathBuf, String> {
    let install = read_installs(app)?
        .into_iter()
        .find(|item| item.id == model_id && item.status == "installed")
        .ok_or_else(|| format!("Model `{model_id}` is not installed."))?;

    let install_dir = install
        .installed_path
        .ok_or_else(|| format!("Model `{model_id}` has no install directory."))?;
    let file_name = install
        .file_name
        .ok_or_else(|| format!("Model `{model_id}` has no installed GGUF file."))?;
    let path = PathBuf::from(install_dir).join(file_name);

    if !path.exists() {
        return Err(format!("Installed model file is missing: {}", path.display()));
    }

    Ok(path)
}

fn build_prompt(request: &EmbeddedGenerateRequest) -> String {
    let mut sections: Vec<String> = Vec::new();

    if let Some(system_instruction) = request.system_instruction.as_ref().map(|value| value.trim()).filter(|value| !value.is_empty()) {
        sections.push(format!("System:\n{system_instruction}"));
    }

    if let Some(messages) = &request.messages {
        for message in messages {
            let label = match message.role.as_str() {
                "system" => "System",
                "model" | "assistant" => "Assistant",
                _ => "User",
            };
            let content = message.content.trim();
            if !content.is_empty() {
                sections.push(format!("{label}:\n{content}"));
            }
        }
        sections.push("Assistant:\n".to_string());
    } else if let Some(prompt) = request.prompt.as_ref().map(|value| value.trim()).filter(|value| !value.is_empty()) {
        sections.push(format!("User:\n{prompt}"));
        sections.push("Assistant:\n".to_string());
    }

    sections.join("\n\n")
}

fn trim_response(mut response: String) -> String {
    for stop_marker in ["\nUser:", "\nSystem:", "\nAssistant:"] {
        if let Some(index) = response.find(stop_marker) {
            response.truncate(index);
        }
    }

    response
        .trim()
        .trim_start_matches("Assistant:")
        .trim()
        .to_string()
}

fn load_model_if_needed(
    app: &AppHandle,
    state: &EmbeddedLlamaState,
    model_id: &str,
) -> Result<Arc<LlamaModel>, String> {
    let model_path = resolve_installed_model_path(app, model_id)?;
    let mut runtime = state
        .inner
        .lock()
        .map_err(|_| "Failed to lock embedded llama runtime.".to_string())?;

    if let Some(loaded) = &runtime.loaded_model {
        if loaded.model_id == model_id && loaded.model_path == model_path {
            runtime.cancel_flag.store(false, Ordering::SeqCst);
            return Ok(loaded.model.clone());
        }
    }

    let backend = LlamaBackend::load(LoadOptions {
        backend: Backend::Cpu,
        app_name: "project-arcane",
        version: None,
        explicit_path: None,
        cache_dir: Some(backend_cache_dir(app)?),
    })
    .map_err(|error| format!("Failed to initialize llama backend: {error}"))?;

    let mut params = LlamaModel::default_params(&backend);
    params.n_gpu_layers = 0;
    let model = Arc::new(
        LlamaModel::load_from_file(&backend, &model_path.to_string_lossy(), params)
            .map_err(|error| format!("Failed to load GGUF model `{model_id}`: {error}"))?,
    );

    runtime.loaded_model = Some(LoadedEmbeddedModel {
        model_id: model_id.to_string(),
        model_path,
        model: model.clone(),
    });
    runtime.cancel_flag.store(false, Ordering::SeqCst);

    Ok(model)
}

pub fn generate(
    app: AppHandle,
    state: EmbeddedLlamaState,
    request: EmbeddedGenerateRequest,
) -> Result<EmbeddedGenerateResponse, String> {
    let model_id = request
        .model_id
        .as_ref()
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "No embedded model was selected.".to_string())?
        .to_string();
    let prompt = build_prompt(&request);
    if prompt.trim().is_empty() {
        return Err("No prompt content was provided for embedded generation.".to_string());
    }

    let model = load_model_if_needed(&app, &state, &model_id)?;
    let cancel_flag = {
        let runtime = state
            .inner
            .lock()
            .map_err(|_| "Failed to lock embedded llama runtime.".to_string())?;
        runtime.cancel_flag.clone()
    };

    let prompt_tokens = model
        .tokenize(&prompt, true, true)
        .map(|tokens| tokens.len() as u32)
        .unwrap_or_else(|_| (prompt.len() as u32 / 4).max(1));

    let mut ctx_params = LlamaContext::default_params(&model);
    if let Some(context_size) = request.context_size {
        ctx_params.n_ctx = context_size.max(1024);
        ctx_params.n_batch = context_size.clamp(256, 1024);
        ctx_params.n_ubatch = ctx_params.n_batch;
    }

    let mut ctx = LlamaContext::new(&model, ctx_params)
        .map_err(|error| format!("Failed to create embedded llama context: {error}"))?;
    let tokens = model
        .tokenize(&prompt, true, true)
        .map_err(|error| format!("Failed to tokenize embedded prompt: {error}"))?;
    let mut batch = LlamaBatch::new(model.backend.clone(), 2048, 0, 1);

    for (index, token) in tokens.iter().enumerate() {
        batch.add(*token, index as i32, &[0], index == tokens.len() - 1);
    }

    ctx.decode(&batch)
        .map_err(|error| format!("Failed to decode embedded prompt: {error}"))?;

    let started_at = Instant::now();
    let mut first_token_at: Option<u64> = None;
    let mut raw_response = String::new();
    let mut generated = 0_u32;
    let max_tokens = request.max_tokens.unwrap_or(512).min(2048);
    let sampler = LlamaSampler::new_greedy(model.backend.clone());
    let vocab = model.get_vocab();
    let mut current_position = tokens.len();

    while generated < max_tokens {
        if cancel_flag.load(Ordering::SeqCst) {
            cancel_flag.store(false, Ordering::SeqCst);
            break;
        }

        let token = sampler.sample(&ctx, -1);
        if vocab.is_eog(token) {
            break;
        }

        if first_token_at.is_none() {
            first_token_at = Some(started_at.elapsed().as_millis() as u64);
        }

        raw_response.push_str(&model.token_to_piece(token));
        generated += 1;

        batch.clear();
        batch.add(token, current_position as i32, &[0], true);
        ctx.decode(&batch)
            .map_err(|error| format!("Failed to decode generated token: {error}"))?;
        current_position += 1;
    }

    let text = trim_response(raw_response);
    let total_time_ms = started_at.elapsed().as_millis() as u64;
    let completion_tokens = if text.is_empty() {
        0
    } else {
        model
            .tokenize(&text, false, true)
            .map(|tokens| tokens.len() as u32)
            .unwrap_or_else(|_| (text.len() as u32 / 4).max(1))
    };

    Ok(EmbeddedGenerateResponse {
        text,
        model_id,
        prompt_tokens,
        completion_tokens,
        time_to_first_token_ms: first_token_at.unwrap_or(total_time_ms),
        total_time_ms,
    })
}

pub fn health(
    app: AppHandle,
    state: EmbeddedLlamaState,
    model_id: Option<String>,
) -> Result<EmbeddedHealthResponse, String> {
    let resolved_model_id = model_id
        .as_ref()
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
        .map(|value| value.to_string());

    let Some(model_id) = resolved_model_id else {
        return Ok(EmbeddedHealthResponse {
            ok: false,
            model_id: None,
            loaded: false,
            message: "No embedded model is selected.".to_string(),
        });
    };

    let model_path = match resolve_installed_model_path(&app, &model_id) {
        Ok(path) => path,
        Err(error) => {
            return Ok(EmbeddedHealthResponse {
                ok: false,
                model_id: Some(model_id),
                loaded: false,
                message: error,
            });
        }
    };

    let loaded = state
        .inner
        .lock()
        .map_err(|_| "Failed to lock embedded llama runtime.".to_string())?
        .loaded_model
        .as_ref()
        .map(|loaded| loaded.model_id == model_id && loaded.model_path == model_path)
        .unwrap_or(false);

    Ok(EmbeddedHealthResponse {
        ok: true,
        model_id: Some(model_id),
        loaded,
        message: if loaded {
            "Embedded llama.cpp runtime is ready."
        } else {
            "Embedded llama.cpp model is installed and ready to load."
        }
        .to_string(),
    })
}
