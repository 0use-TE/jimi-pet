#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod display;
mod popup;
#[cfg(feature = "smoke")]
mod smoke;
mod surface;
mod transfer;
mod tray;

use display::{fit, Preferences, Settings};
use surface::Surface;
use tauri::{
    AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

fn show_pet(app: &AppHandle) -> tauri::Result<()> {
    if let Some(pet) = app.get_webview_window("pet") {
        app.state::<Surface>().lock().unwrap().visible = true;
        if pet.is_minimized()? {
            pet.unminimize()?;
        }
        if !cfg!(feature = "smoke") && !pet.is_visible()? {
            pet.show()?;
        }
    }
    Ok(())
}

#[tauri::command]
fn pet_ready(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    if window.label() != "pet" {
        return Err("窗口错误".into());
    }
    show_pet(&app).map_err(|e| e.to_string())
}

#[tauri::command]
fn hide_pet(app: AppHandle) {
    if let Some(pet) = app.get_webview_window("pet") {
        {
            let state = app.state::<Surface>();
            let mut frame = state.lock().unwrap();
            frame.visible = false;
            frame.reset();
        }
        let _ = pet.set_ignore_cursor_events(true);
        let _ = pet.hide();
    }
    let _ = close_shop(app);
}

#[tauri::command]
fn startup_error(app: AppHandle) {
    hide_pet(app.clone());
    if !cfg!(feature = "smoke") {
        let exit = app.clone();
        app.dialog()
            .message("基米加载失败，请重新启动。")
            .kind(MessageDialogKind::Error)
            .show(move |_| exit.exit(1));
    }
}

#[tauri::command]
async fn open_shop(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    if window.label() != "pet" {
        return Err("窗口错误".into());
    }
    if let Some(shop) = app.get_webview_window("shop") {
        if !cfg!(feature = "smoke") {
            shop.unminimize().map_err(|e| e.to_string())?;
            shop.set_focus().map_err(|e| e.to_string())?;
        }
        return Ok(());
    }
    let top = app.state::<Settings>().lock().unwrap().top;
    // 等小铺收到第一份快照再显示，不创建第二份养成状态。
    WebviewWindowBuilder::new(&app, "shop", WebviewUrl::App("shop.html".into()))
        .title("基米小铺")
        .inner_size(568., 332.)
        .decorations(false)
        .shadow(false)
        .resizable(false)
        .maximizable(false)
        .visible(false)
        .always_on_top(top)
        .disable_drag_drop_handler()
        .owner(&window)
        .map_err(|e| e.to_string())?
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn shop_ready(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    if window.label() != "shop" {
        return Err("窗口错误".into());
    }
    if let Some(pet) = app.get_webview_window("pet") {
        display::center(&pet, &window).map_err(|e| e.to_string())?;
    }
    if !cfg!(feature = "smoke") {
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn close_shop(app: AppHandle) -> Result<(), String> {
    if let Some(shop) = app.get_webview_window("shop") {
        shop.destroy().map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn main() {
    let context = tauri::generate_context!();
    #[cfg(feature = "smoke")]
    let context = smoke::isolate(context);
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            let _ = show_pet(app);
            let _ = app.emit_to("pet", "jimi-command", "menu");
        }))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_dialog::init())
        .manage(Surface::default())
        .manage(popup::State::default())
        .invoke_handler(tauri::generate_handler![
            pet_ready,
            hide_pet,
            open_shop,
            close_shop,
            shop_ready,
            startup_error,
            surface::update_regions,
            popup::popup_ready,
            popup::popup_layout,
            tray::popup_action,
            transfer::export_save,
            transfer::read_save,
            transfer::confirm_import,
            transfer::transfer_error,
        ])
        .setup(|app| {
            let pet = app.get_webview_window("pet").expect("缺少桌宠窗口");
            pet.set_ignore_cursor_events(true)?;
            let prefs = Preferences::load(app.handle());
            pet.set_always_on_top(prefs.top)?;
            app.manage(Settings::new(prefs));
            fit(app.handle(), &pet, false)?;
            tray::create(app.handle())?;
            #[cfg(feature = "smoke")]
            smoke::start(app.handle(), &pet);
            surface::run(app.handle().clone(), pet);
            Ok(())
        })
        .on_window_event(|win, e| match (win.label(), e) {
            ("pet", WindowEvent::CloseRequested { api, .. }) => {
                api.prevent_close();
                hide_pet(win.app_handle().clone());
            }
            ("tray", WindowEvent::Focused(false)) => popup::dismiss(win.app_handle(), false),
            ("tray", WindowEvent::CloseRequested { api, .. }) => {
                api.prevent_close();
                popup::dismiss(win.app_handle(), false);
            }
            ("shop", WindowEvent::Destroyed) => {
                let _ = win.emit_to("pet", "jimi-closed", ());
            }
            _ => {}
        });
    #[cfg(feature = "smoke")]
    let builder = builder.on_page_load(smoke::on_load);
    builder.run(context).expect("基米桌宠启动失败");
}
