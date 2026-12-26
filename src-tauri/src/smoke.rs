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
        thread::sleep(Duration::from_secs(32));
        report(json!({"failed":true,"reason":"timeout"}));
        app.exit(4);
    });
}

pub fn on_load(view: &Webview, payload: &PageLoadPayload<'_>) {
    if payload.event() == PageLoadEvent::Finished {
        report(json!({"stage":"loaded","label":view.label()}));
        view.eval(include_str!("../../tests/windows_smoke.js"))
            .unwrap();
    }
}
