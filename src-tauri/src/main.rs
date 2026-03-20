#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod embedded_llama;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use embedded_llama::{EmbeddedGenerateRequest, EmbeddedHealthResponse, EmbeddedLlamaState};
use keyring::Entry;
use reqwest::blocking::Client;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::fs::File;
use std::io::{Read, Write};
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use sysinfo::System;
use tauri::{AppHandle, Manager, State};
use sha2::{Digest, Sha256};

const SECRET_SERVICE: &str = "ProjectArcane";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HardwareProfile {
    os: String,
    arch: String,
    ram_gb: u32,
    gpu_present: bool,
    vram_gb: Option<u32>,
    acceleration_backends: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct LocalModelInstall {
    id: String,
    status: String,
    file_name: Option<String>,
    installed_path: Option<String>,
    updated_at: Option<String>,
}

fn timestamp_string() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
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

fn fragment_assets_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Failed to resolve app data directory: {error}"))?
        .join("fragment-assets");

    fs::create_dir_all(&dir).map_err(|error| format!("Failed to create fragment assets directory: {error}"))?;
    Ok(dir)
}

fn project_database_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Failed to resolve app data directory: {error}"))?
        .join("data");

    fs::create_dir_all(&dir).map_err(|error| format!("Failed to create desktop data directory: {error}"))?;
    Ok(dir.join("project-arcane.sqlite3"))
}

fn open_project_database(app: &AppHandle) -> Result<Connection, String> {
    let connection = Connection::open(project_database_path(app)?)
        .map_err(|error| format!("Failed to open desktop project database: {error}"))?;

    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS project_snapshots (
            id TEXT PRIMARY KEY,
            owner_id TEXT NOT NULL,
            parent_project_id TEXT,
            name TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            realm_description TEXT,
            payload TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_project_snapshots_owner_id ON project_snapshots(owner_id);
        CREATE INDEX IF NOT EXISTS idx_project_snapshots_parent_project_id ON project_snapshots(parent_project_id);"
    ).map_err(|error| format!("Failed to initialize desktop project database: {error}"))?;

    Ok(connection)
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

fn write_installs(app: &AppHandle, installs: &[LocalModelInstall]) -> Result<(), String> {
    let path = install_manifest_path(app)?;
    let content = serde_json::to_string_pretty(installs).map_err(|error| format!("Failed to serialize install manifest: {error}"))?;
    fs::write(path, content).map_err(|error| format!("Failed to write install manifest: {error}"))
}

fn model_install_dir(app: &AppHandle, model_id: &str) -> Result<PathBuf, String> {
    let dir = app_models_dir(app)?.join(model_id);
    fs::create_dir_all(&dir).map_err(|error| format!("Failed to create model directory: {error}"))?;
    Ok(dir)
}

fn secret_entry(secret_key: &str) -> Result<Entry, String> {
    Entry::new(SECRET_SERVICE, secret_key).map_err(|error| format!("Failed to open secure credential entry: {error}"))
}

fn snapshot_project(snapshot: &Value) -> Result<&serde_json::Map<String, Value>, String> {
    snapshot
        .get("project")
        .and_then(|value| value.as_object())
        .ok_or_else(|| "Snapshot is missing a project payload.".to_string())
}

fn required_project_field(project: &serde_json::Map<String, Value>, key: &str) -> Result<String, String> {
    project
        .get(key)
        .and_then(|value| value.as_str())
        .map(|value| value.to_string())
        .ok_or_else(|| format!("Snapshot project field `{key}` is missing."))
}

fn optional_project_field(project: &serde_json::Map<String, Value>, key: &str) -> Option<String> {
    project.get(key).and_then(|value| value.as_str()).map(|value| value.to_string())
}

fn collect_child_project_ids(connection: &Connection, project_id: &str) -> Result<Vec<String>, String> {
    let mut ids = vec![project_id.to_string()];
    let mut index = 0;

    while index < ids.len() {
        let current_id = ids[index].clone();
        let mut statement = connection
            .prepare("SELECT id FROM project_snapshots WHERE parent_project_id = ?1")
            .map_err(|error| format!("Failed to prepare child project lookup: {error}"))?;
        let rows = statement
            .query_map(params![current_id], |row| row.get::<_, String>(0))
            .map_err(|error| format!("Failed to query child projects: {error}"))?;

        for row in rows {
            let child_id = row.map_err(|error| format!("Failed to read child project id: {error}"))?;
            if !ids.iter().any(|existing| existing == &child_id) {
                ids.push(child_id);
            }
        }

        index += 1;
    }

    Ok(ids)
}

fn hash_file(path: &PathBuf) -> Result<String, String> {
    let mut file = File::open(path).map_err(|error| format!("Failed to open model file for verification: {error}"))?;
    let mut hasher = Sha256::new();
    let mut buffer = [0_u8; 1024 * 64];

    loop {
        let read = file
            .read(&mut buffer)
            .map_err(|error| format!("Failed to read model file for verification: {error}"))?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }

    Ok(format!("{:x}", hasher.finalize()))
}

fn download_file(url: &str, destination: &PathBuf, expected_sha256: Option<&str>) -> Result<(), String> {
    if destination.exists() {
        if let Some(expected_hash) = expected_sha256 {
            let actual_hash = hash_file(destination)?;
            if actual_hash.eq_ignore_ascii_case(expected_hash) {
                return Ok(());
            }
            fs::remove_file(destination).map_err(|error| format!("Failed to replace invalid cached model file: {error}"))?;
        } else {
            return Ok(());
        }
    }

    let temp_path = destination.with_extension("download");
    if temp_path.exists() {
        fs::remove_file(&temp_path).map_err(|error| format!("Failed to clear prior partial download: {error}"))?;
    }

    let client = Client::builder()
        .build()
        .map_err(|error| format!("Failed to initialize download client: {error}"))?;
    let mut response = client
        .get(url)
        .send()
        .map_err(|error| format!("Failed to start model download: {error}"))?;

    if !response.status().is_success() {
        return Err(format!("Model download failed with status {}", response.status()));
    }

    let mut file = File::create(&temp_path).map_err(|error| format!("Failed to create download target: {error}"))?;
    let mut hasher = Sha256::new();
    let mut buffer = [0_u8; 1024 * 64];

    loop {
        let read = response
            .read(&mut buffer)
            .map_err(|error| format!("Failed while reading model download: {error}"))?;
        if read == 0 {
            break;
        }

        file.write_all(&buffer[..read])
            .map_err(|error| format!("Failed while writing model download: {error}"))?;
        hasher.update(&buffer[..read]);
    }

    file.flush().map_err(|error| format!("Failed to finalize model download: {error}"))?;

    if let Some(expected_hash) = expected_sha256 {
        let actual_hash = format!("{:x}", hasher.finalize());
        if !actual_hash.eq_ignore_ascii_case(expected_hash) {
            let _ = fs::remove_file(&temp_path);
            return Err("Downloaded model checksum did not match the expected SHA-256.".to_string());
        }
    }

    fs::rename(&temp_path, destination).map_err(|error| format!("Failed to finalize downloaded model file: {error}"))?;
    Ok(())
}

#[tauri::command]
fn detect_hardware_profile() -> HardwareProfile {
    let mut system = System::new_all();
    system.refresh_memory();

    let total_memory_bytes = system.total_memory();
    let ram_gb = ((total_memory_bytes as f64) / 1024_f64 / 1024_f64 / 1024_f64).round() as u32;

    HardwareProfile {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        ram_gb: ram_gb.max(1),
        gpu_present: false,
        vram_gb: None,
        acceleration_backends: vec!["cpu".into()],
    }
}

#[tauri::command]
fn list_local_model_installs(app: AppHandle) -> Result<Vec<LocalModelInstall>, String> {
    read_installs(&app)
}

#[tauri::command]
fn install_local_model(
    app: AppHandle,
    model_id: String,
    file_name: Option<String>,
    download_url: Option<String>,
    sha256: Option<String>,
) -> Result<LocalModelInstall, String> {
    let model_dir = model_install_dir(&app, &model_id)?;
    let mut status = "queued".to_string();

    if let (Some(url), Some(name)) = (&download_url, &file_name) {
        let target_path = model_dir.join(name);
        download_file(url, &target_path, sha256.as_deref())?;
        status = "installed".to_string();
    } else {
        let marker_path = model_dir.join("INSTALL_QUEUED.txt");
        let marker_contents = match &file_name {
            Some(name) => format!("Queued local model installation for {model_id}\nTarget file: {name}\n"),
            None => format!("Queued local model installation for {model_id}\n"),
        };
        fs::write(&marker_path, marker_contents).map_err(|error| format!("Failed to write install marker: {error}"))?;
    }

    let record = LocalModelInstall {
        id: model_id.clone(),
        status,
        file_name,
        installed_path: Some(model_dir.to_string_lossy().into_owned()),
        updated_at: Some(timestamp_string()),
    };

    let mut installs = read_installs(&app)?;
    installs.retain(|item| item.id != model_id);
    installs.push(record.clone());
    write_installs(&app, &installs)?;

    Ok(record)
}

#[tauri::command]
fn remove_local_model(app: AppHandle, model_id: String) -> Result<LocalModelInstall, String> {
    let mut installs = read_installs(&app)?;
    let existing = installs.iter().find(|item| item.id == model_id).cloned();

    if let Some(path) = existing.as_ref().and_then(|item| item.installed_path.clone()) {
        let path_buf = PathBuf::from(path);
        if path_buf.exists() {
            fs::remove_dir_all(path_buf).map_err(|error| format!("Failed to remove model directory: {error}"))?;
        }
    }

    installs.retain(|item| item.id != model_id);
    write_installs(&app, &installs)?;

    Ok(LocalModelInstall {
        id: model_id,
        status: "queued".to_string(),
        file_name: existing.and_then(|item| item.file_name),
        installed_path: None,
        updated_at: Some(timestamp_string()),
    })
}

#[tauri::command]
fn store_provider_secret(secret_key: String, secret: String) -> Result<(), String> {
    let entry = secret_entry(&secret_key)?;
    entry.set_password(&secret).map_err(|error| format!("Failed to store provider secret: {error}"))
}

#[tauri::command]
fn load_provider_secret(secret_key: String) -> Result<Option<String>, String> {
    let entry = secret_entry(&secret_key)?;
    match entry.get_password() {
        Ok(secret) => Ok(Some(secret)),
        Err(error) => {
            let message = error.to_string().to_ascii_lowercase();
            if message.contains("no entry") || message.contains("not found") {
                Ok(None)
            } else {
                Err(format!("Failed to load provider secret: {error}"))
            }
        }
    }
}

#[tauri::command]
fn delete_provider_secret(secret_key: String) -> Result<(), String> {
    let entry = secret_entry(&secret_key)?;
    match entry.delete_credential() {
        Ok(_) => Ok(()),
        Err(error) => {
            let message = error.to_string().to_ascii_lowercase();
            if message.contains("no entry") || message.contains("not found") {
                Ok(())
            } else {
                Err(format!("Failed to delete provider secret: {error}"))
            }
        }
    }
}

#[tauri::command]
fn list_desktop_projects(app: AppHandle, owner_id: String) -> Result<Vec<Value>, String> {
    let connection = open_project_database(&app)?;
    let mut statement = connection
        .prepare("SELECT payload FROM project_snapshots WHERE owner_id = ?1 ORDER BY updated_at DESC")
        .map_err(|error| format!("Failed to prepare desktop project listing: {error}"))?;

    let rows = statement
        .query_map(params![owner_id], |row| row.get::<_, String>(0))
        .map_err(|error| format!("Failed to query desktop projects: {error}"))?;

    let mut projects = Vec::new();
    for row in rows {
        let payload = row.map_err(|error| format!("Failed to read desktop project payload: {error}"))?;
        let snapshot: Value = serde_json::from_str(&payload)
            .map_err(|error| format!("Failed to parse desktop project payload: {error}"))?;
        if let Some(project) = snapshot.get("project") {
            projects.push(project.clone());
        }
    }

    Ok(projects)
}

#[tauri::command]
fn load_project_snapshot(app: AppHandle, project_id: String) -> Result<Option<Value>, String> {
    let connection = open_project_database(&app)?;
    let mut statement = connection
        .prepare("SELECT payload FROM project_snapshots WHERE id = ?1")
        .map_err(|error| format!("Failed to prepare desktop snapshot lookup: {error}"))?;

    let mut rows = statement
        .query(params![project_id])
        .map_err(|error| format!("Failed to query desktop snapshot: {error}"))?;

    if let Some(row) = rows.next().map_err(|error| format!("Failed to read desktop snapshot: {error}"))? {
        let payload: String = row.get(0).map_err(|error| format!("Failed to read desktop snapshot payload: {error}"))?;
        let snapshot = serde_json::from_str(&payload)
            .map_err(|error| format!("Failed to parse desktop snapshot payload: {error}"))?;
        Ok(Some(snapshot))
    } else {
        Ok(None)
    }
}

#[tauri::command]
fn save_project_snapshot(app: AppHandle, snapshot: Value) -> Result<(), String> {
    let connection = open_project_database(&app)?;
    let project = snapshot_project(&snapshot)?;
    let id = required_project_field(project, "id")?;
    let owner_id = required_project_field(project, "ownerId")?;
    let name = required_project_field(project, "name")?;
    let created_at = required_project_field(project, "createdAt")?;
    let updated_at = required_project_field(project, "updatedAt")?;
    let parent_project_id = optional_project_field(project, "parentProjectId");
    let realm_description = optional_project_field(project, "realmDescription");
    let payload = serde_json::to_string(&snapshot).map_err(|error| format!("Failed to serialize project snapshot: {error}"))?;

    connection.execute(
        "INSERT INTO project_snapshots (id, owner_id, parent_project_id, name, created_at, updated_at, realm_description, payload)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(id) DO UPDATE SET
            owner_id = excluded.owner_id,
            parent_project_id = excluded.parent_project_id,
            name = excluded.name,
            created_at = excluded.created_at,
            updated_at = excluded.updated_at,
            realm_description = excluded.realm_description,
            payload = excluded.payload",
        params![id, owner_id, parent_project_id, name, created_at, updated_at, realm_description, payload],
    ).map_err(|error| format!("Failed to save desktop project snapshot: {error}"))?;

    Ok(())
}

#[tauri::command]
fn delete_project_snapshot(app: AppHandle, project_id: String) -> Result<(), String> {
    let mut connection = open_project_database(&app)?;
    let ids = collect_child_project_ids(&connection, &project_id)?;
    let transaction = connection
        .transaction()
        .map_err(|error| format!("Failed to start desktop project delete transaction: {error}"))?;

    for id in ids {
        transaction
            .execute("DELETE FROM project_snapshots WHERE id = ?1", params![id])
            .map_err(|error| format!("Failed to delete desktop project snapshot: {error}"))?;
    }

    transaction
        .commit()
        .map_err(|error| format!("Failed to commit desktop project deletion: {error}"))?;
    Ok(())
}

#[tauri::command]
fn save_fragment_asset(app: AppHandle, media_id: String, base64_data: String) -> Result<(), String> {
    let asset_path = fragment_assets_dir(&app)?.join(media_id);
    let bytes = BASE64
        .decode(base64_data)
        .map_err(|error| format!("Failed to decode fragment asset payload: {error}"))?;
    fs::write(asset_path, bytes).map_err(|error| format!("Failed to write fragment asset: {error}"))
}

#[tauri::command]
fn get_fragment_asset(app: AppHandle, media_id: String) -> Result<Option<String>, String> {
    let asset_path = fragment_assets_dir(&app)?.join(media_id);
    if !asset_path.exists() {
        return Ok(None);
    }

    let bytes = fs::read(asset_path).map_err(|error| format!("Failed to read fragment asset: {error}"))?;
    Ok(Some(BASE64.encode(bytes)))
}

#[tauri::command]
fn embedded_llama_generate(
    app: AppHandle,
    state: State<'_, EmbeddedLlamaState>,
    request: EmbeddedGenerateRequest,
) -> Result<embedded_llama::EmbeddedGenerateResponse, String> {
    embedded_llama::generate(app, state.inner().clone(), request)
}

#[tauri::command]
fn embedded_llama_health(
    app: AppHandle,
    state: State<'_, EmbeddedLlamaState>,
    model_id: Option<String>,
) -> Result<EmbeddedHealthResponse, String> {
    embedded_llama::health(app, state.inner().clone(), model_id)
}

#[tauri::command]
fn cancel_embedded_llama_generation(state: State<'_, EmbeddedLlamaState>) -> Result<(), String> {
    state.inner().cancel_generation();
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .manage(EmbeddedLlamaState::default())
        .invoke_handler(tauri::generate_handler![
            detect_hardware_profile,
            list_local_model_installs,
            install_local_model,
            remove_local_model,
            store_provider_secret,
            load_provider_secret,
            delete_provider_secret,
            list_desktop_projects,
            load_project_snapshot,
            save_project_snapshot,
            delete_project_snapshot,
            save_fragment_asset,
            get_fragment_asset,
            embedded_llama_generate,
            embedded_llama_health,
            cancel_embedded_llama_generation
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
