// SPDX-License-Identifier: AGPL-3.0-only
// v2.94 signed automatic updates (roadmap item 10). The desktop app asks the repository's latest GitHub Release for
// latest.json (written by tauri-action when the release is built with updater artifacts), and installs a newer
// version only if its signature matches the public key built into this app. The key is not in the repository:
// desktop.yml passes the repository variable GIA_UPDATER_PUBKEY at build time, and signs with the
// TAURI_SIGNING_PRIVATE_KEY secret. A build without the key has no updater, and says so when asked.
use serde::Serialize;
use tauri_plugin_updater::UpdaterExt;

/// The public key (minisign, base64) this build trusts, or None when it was built without one.
pub const PUBKEY: Option<&str> = option_env!("GIA_UPDATER_PUBKEY");
/// Where releases announce themselves: the latest GitHub Release's latest.json.
pub const LATEST: &str = "https://github.com/Normansrule/global-intelligence-atlas/releases/latest/download/latest.json";

/// True when this build can update itself.
pub fn enabled() -> bool {
    PUBKEY.is_some_and(|k| !k.trim().is_empty())
}

#[derive(Serialize)]
pub struct Found {
    current: String,
    version: Option<String>,
    notes: Option<String>,
    date: Option<String>,
}

fn not_set_up() -> String {
    "updates are not set up in this build: download new versions from the Releases page".into()
}

fn updater(app: &tauri::AppHandle) -> Result<tauri_plugin_updater::Updater, String> {
    let url = tauri::Url::parse(LATEST).map_err(|e| e.to_string())?;
    app.updater_builder().endpoints(vec![url]).map_err(|e| e.to_string())?.build().map_err(|e| e.to_string())
}

/// Is there a newer signed release? `version` is None when this is the newest.
#[tauri::command]
pub async fn update_check(app: tauri::AppHandle) -> Result<Found, String> {
    let current = app.package_info().version.to_string();
    if !enabled() {
        return Err(not_set_up());
    }
    let found = updater(&app)?.check().await.map_err(|e| e.to_string())?;
    Ok(match found {
        Some(u) => Found { current, version: Some(u.version.clone()), notes: u.body.clone(), date: u.date.map(|d| d.to_string()) },
        None => Found { current, version: None, notes: None, date: None },
    })
}

/// Download the newer release, check its signature, install it and restart. Does nothing if there is none.
#[tauri::command]
pub async fn update_install(app: tauri::AppHandle) -> Result<bool, String> {
    if !enabled() {
        return Err(not_set_up());
    }
    let Some(u) = updater(&app)?.check().await.map_err(|e| e.to_string())? else { return Ok(false) };
    u.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    app.restart();
}
