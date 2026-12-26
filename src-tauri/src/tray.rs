use crate::{
    display::{fit, Settings},
    hide_pet, show_pet,
    surface::Surface,
};
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_dialog::DialogExt;

fn action(app: &AppHandle, id: &str) {
    let Some(pet) = app.get_webview_window("pet") else {
        return;
    };
    let _ = show_pet(app);
    if id == "menu" {
        let _ = pet.set_focus();
    }
    let _ = app.emit_to("pet", "jimi-command", id);
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let item = |id: &str, title: &str| MenuItem::with_id(app, id, title, true, None::<&str>);
    let check = |id: &str, title: &str, yes| {
        CheckMenuItem::with_id(app, id, title, true, yes, None::<&str>)
    };
    let top = check(
        "top",
        "始终置顶",
        app.state::<Settings>().lock().unwrap().top,
    )?;
    let pass = check("pass", "鼠标穿透", false)?;
    let auto = check(
        "auto",
        "开机启动",
        app.autolaunch().is_enabled().unwrap_or(false),
    )?;
    let menu = Menu::with_items(
        app,
        &[
            &item("menu", "基米菜单")?,
            &item("shop", "基米小铺")?,
            &item("recall", "叫基米回来")?,
            &PredefinedMenuItem::separator(app)?,
            &item("toggle", "显示 / 隐藏")?,
            &item("screen", "移到下一屏")?,
            &top,
            &pass,
            &auto,
            &PredefinedMenuItem::separator(app)?,
            &item("export", "导出存档")?,
            &item("import", "导入存档")?,
            &PredefinedMenuItem::separator(app)?,
            &item("quit", "退出基米")?,
        ],
    )?;
    TrayIconBuilder::with_id("jimi")
        .icon(app.default_window_icon().unwrap().clone())
        .tooltip("基米桌宠 · 左键打开菜单，右键设置")
        .show_menu_on_left_click(false)
        .menu(&menu)
        .on_tray_icon_event(|icon, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = icon.app_handle();
                if app.state::<Surface>().lock().unwrap().pass {
                    action(app, "shop");
                } else {
                    action(app, "menu");
                }
            }
        })
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "quit" => app.exit(0),
            "toggle" => {
                let visible = app.state::<Surface>().lock().unwrap().visible;
                if visible {
                    hide_pet(app.clone());
                } else {
                    let _ = show_pet(app);
                }
            }
            "top" => {
                let on = top.is_checked().unwrap_or(true);
                for win in app.webview_windows().values() {
                    let _ = win.set_always_on_top(on);
                }
                let settings = app.state::<Settings>();
                let mut value = settings.lock().unwrap();
                value.top = on;
                value.save(app);
            }
            "pass" => {
                app.state::<Surface>().lock().unwrap().pass = pass.is_checked().unwrap_or(false);
                let _ = app.emit_to("pet", "jimi-command", "dismiss");
            }
            "auto" => {
                let launch = app.autolaunch();
                let result = if auto.is_checked().unwrap_or(false) {
                    launch.enable()
                } else {
                    launch.disable()
                };
                if result.is_err() {
                    let _ = auto.set_checked(launch.is_enabled().unwrap_or(false));
                    app.dialog().message("无法修改开机启动设置。").show(|_| {});
                }
            }
            "screen" => {
                if let Some(pet) = app.get_webview_window("pet") {
                    let _ = fit(app, &pet, true);
                    let _ = show_pet(app);
                }
            }
            cmd => {
                if cmd == "menu" {
                    app.state::<Surface>().lock().unwrap().pass = false;
                    let _ = pass.set_checked(false);
                }
                action(app, cmd);
            }
        })
        .build(app)?;
    Ok(())
}
