//! 仅在 cargo --features smoke 时编译。测试窗口一直隐藏，不移动或点击系统光标。
use crate::surface::Surface;
use serde_json::json;
use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::PathBuf,
    sync::atomic::{AtomicBool, Ordering},
    thread,
    time::Duration,
};
use tauri::{
    tray::{MouseButton, MouseButtonState, TrayIconEvent},
    webview::{PageLoadEvent, PageLoadPayload},
    AppHandle, Context, Listener, Manager, Webview, WebviewWindow, Wry,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{GetWindowLongW, GWL_EXSTYLE, WS_EX_TRANSPARENT};

pub static INSIDE: AtomicBool = AtomicBool::new(false);

fn report_path() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../build/smoke.jsonl")
}

fn report(payload: serde_json::Value) {
    let mut log = OpenOptions::new()
        .append(true)
        .create(true)
        .open(report_path())
        .unwrap();
    writeln!(log, "{payload}").unwrap();
}

pub fn isolate(mut context: Context<Wry>) -> Context<Wry> {
    let id = format!("net.0use.jimi.smoke.{}", std::process::id());
    context.config_mut().identifier = id.clone();
    let profile = report_path().parent().unwrap().join(id);
    std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", profile);
    std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
        "--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows");
    fs::write(report_path(), "").unwrap();
    context
}

pub fn start(app: &AppHandle, pet: &WebviewWindow) {
    let handle = app.clone();
    app.listen_any("smoke-report", move |ev| {
        let o: serde_json::Value = serde_json::from_str(ev.payload()).unwrap();
        report(o.clone());
        if o["failed"] == true {
            handle.exit(2);
        }
        if o["done"] == true {
            handle.exit(0);
        }
    });
    report(
        json!({"stage":"setup","workarea":pet.inner_size().unwrap(),"visible":pet.is_visible().unwrap()}),
    );
    let app = app.clone();
    let pet = pet.clone();
    thread::spawn(move || {
        let transparent = || {
            let hwnd = pet.hwnd().unwrap().0;
            unsafe { GetWindowLongW(hwnd, GWL_EXSTYLE) as u32 & WS_EX_TRANSPARENT != 0 }
        };
        for _ in 0..160 {
            thread::sleep(Duration::from_millis(50));
            if app.state::<Surface>().lock().unwrap().test_ready() {
                break;
            }
        }
        let mut flags = vec![];
        for mode in [false, true, false] {
            INSIDE.store(mode, Ordering::Relaxed);
            thread::sleep(Duration::from_millis(150));
            flags.push(transparent());
        }
        let ok = flags == vec![true, false, true];
        report(json!({"stage":"hit-test","transparent":flags,"failed":!ok}));
        if !ok {
            app.exit(3);
            return;
        }
        let _ = pet.eval("window.nativeHitOK = true");
        let pos = pet.inner_position().unwrap();
        let size = pet.inner_size().unwrap();
        // 调用与 Windows 注册的同一事件处理函数，不向系统发送鼠标输入。
        let icon = app.tray_by_id("jimi").expect("missing tray icon");
        let rect = icon.rect().unwrap().unwrap_or_else(|| tauri::Rect {
            position: pos.into(),
            size: size.into(),
        });
        let event = TrayIconEvent::Click {
            id: icon.id().clone(),
            button: MouseButton::Right,
            button_state: MouseButtonState::Up,
            position: tauri::PhysicalPosition::new(
                f64::from(pos.x) + f64::from(size.width) - 40.,
                f64::from(pos.y) + f64::from(size.height) - 1.,
            ),
            rect,
        };
        for (visible, pass) in [(true, false), (false, true), (true, false)] {
            for _ in 0..100 {
                if app.state::<Surface>().lock().unwrap().visible == visible {
                    break;
                }
                thread::sleep(Duration::from_millis(40));
            }
            let state = app.state::<Surface>();
            let frame = state.lock().unwrap();
            let failed = frame.visible != visible || frame.pass != pass;
            report(
                json!({"stage":"tray-event","visible":frame.visible,"pass":frame.pass,"failed":failed}),
            );
            drop(frame);
            if failed {
                app.exit(5);
                return;
            }
            crate::tray::on_event(&icon, event.clone());
        }
        thread::sleep(Duration::from_secs(32));
        report(json!({"failed":true,"reason":"timeout"}));
        app.exit(4);
    });
}

pub fn on_load(view: &Webview, payload: &PageLoadPayload<'_>) {
    if payload.event() == PageLoadEvent::Finished {
        let window = view.get_webview_window(view.label()).unwrap();
        let decorated = window.is_decorated().unwrap();
        report(
            json!({"stage":"loaded","label":view.label(),"decorated":decorated,"failed":decorated}),
        );
        view.eval(include_str!("../../tests/windows_smoke.js"))
            .unwrap();
    }
}
