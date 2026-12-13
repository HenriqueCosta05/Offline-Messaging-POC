//! Tauri shell: single-instance guard, OAuth deep link relay and a guarded "open in browser" command.
mod external;
mod redirect;

use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_opener::OpenerExt;
use url::Url;

const REDIRECT_EVENT: &str = "oauth-redirect";

fn focus_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Never logs the URL: the query or fragment carries the authorization code.
fn relay_redirects(app: &AppHandle, urls: Vec<Url>) {
    let redirects = redirect::oauth_redirects(urls);
    for url in &redirects {
        let _ = app.emit(REDIRECT_EVENT, url.as_str());
    }
    if !redirects.is_empty() {
        focus_main_window(app);
    }
}

fn urls_from_args(args: &[String]) -> Vec<Url> {
    args.iter().filter_map(|arg| Url::parse(arg).ok()).collect()
}

#[tauri::command]
fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    let url = external::parse_external_url(&url).map_err(|_| "url not allowed".to_string())?;
    app.opener().open_url(url.as_str(), None::<&str>).map_err(|_| "could not open the browser".to_string())
}

fn register_deep_links(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    #[cfg(any(target_os = "linux", all(debug_assertions, windows)))]
    app.deep_link().register_all()?;
    let handle = app.clone();
    app.deep_link().on_open_url(move |event| relay_redirects(&handle, event.urls()));
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        // Must be the first plugin so the deep link is forwarded to the running window.
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            relay_redirects(app, urls_from_args(&args));
            focus_main_window(app);
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![open_external])
        .setup(|app| register_deep_links(app.handle()))
        .run(tauri::generate_context!())
        .expect("error while running the desktop shell");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn urls_from_args_skips_flags_and_paths() {
        let args = vec!["app".into(), "--flag".into(), "com.offlineprotocol.poc:/oauth2-callback?code=1".into()];
        let urls = urls_from_args(&args);
        assert_eq!(urls.len(), 1);
        assert_eq!(urls[0].scheme(), "com.offlineprotocol.poc");
    }
}
