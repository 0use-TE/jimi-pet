//! 托盘和存档提示共用一个无边框窗口。窗口独立于桌宠，隐藏或穿透时仍能操作。
use serde::Serialize;
use std::sync::Mutex;
use tauri::{
    async_runtime::{channel, Sender},
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow,
};

#[derive(Clone, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum View {
    Menu {
        visible: bool,
        top: bool,
        pass: bool,
        auto: bool,
        multi: bool,
    },
    Confirm {
        fish: u32,
    },
    Notice {
        title: &'static str,
        message: &'static str,
    },
}

type Point = PhysicalPosition<f64>;

#[derive(Clone, Serialize)]
struct Render {
    id: u32,
    view: View,
}

struct Pending {
    data: Render,
    at: Option<Point>,
    result: Option<Sender<bool>>,
}

#[derive(Default)]
pub struct Panel {
    ready: bool,
    serial: u32,
    current: Option<Pending>,
}

pub type State = Mutex<Panel>;

fn present(app: &AppHandle, view: View, at: Option<Point>, result: Option<Sender<bool>>) {
    let state = app.state::<State>();
    let (ready, data) = {
        let mut panel = state.lock().unwrap();
        panel.serial = panel.serial.wrapping_add(1);
        let data = Render {
            id: panel.serial,
            view,
        };
        // 替换弹窗时丢弃旧发送端，未确认的导入会自动取消。
        panel.current = Some(Pending {
            data: data.clone(),
            at,
            result,
        });
        (panel.ready, data)
    };
    if ready && app.emit_to("tray", "jimi-popup", data).is_err() {
        dismiss(app, false);
    }
}

pub fn menu(app: &AppHandle, at: Point) {
    present(app, crate::tray::settings(app), Some(at), None);
}

pub fn notice(app: &AppHandle, title: &'static str, message: &'static str) {
    present(app, View::Notice { title, message }, None, None);
}

pub async fn confirm(app: &AppHandle, fish: u32) -> bool {
    let (tx, mut rx) = channel(1);
    present(app, View::Confirm { fish }, None, Some(tx));
    rx.recv().await.unwrap_or(false)
}

pub fn dismiss(app: &AppHandle, accept: bool) {
    let current = app.state::<State>().lock().unwrap().current.take();
    if let Some(pending) = current {
        if let Some(win) = app.get_webview_window("tray") {
            let _ = win.hide();
        }
        if let Some(tx) = pending.result {
            let _ = tx.try_send(accept);
        }
    }
}

pub fn active_view(app: &AppHandle, id: u32) -> Option<View> {
    let state = app.state::<State>();
    let panel = state.lock().unwrap();
    let current = panel.current.as_ref()?;
    (current.data.id == id).then(|| current.data.view.clone())
}

#[tauri::command]
pub fn popup_ready(app: AppHandle, window: WebviewWindow) {
    if window.label() != "tray" {
        return;
    }
    let data = {
        let state = app.state::<State>();
        let mut panel = state.lock().unwrap();
        panel.ready = true;
        panel.current.as_ref().map(|p| p.data.clone())
    };
    if let Some(data) = data {
        let _ = app.emit_to("tray", "jimi-popup", data);
    }
}

// 托盘可能位于任一侧，且副屏的物理坐标可以为负。先选屏，再按该屏的 DPI 计算。
fn bounds(
    origin: PhysicalPosition<i32>,
    screen: PhysicalSize<u32>,
    scale: f64,
    at: Option<Point>,
    width: f64,
    height: f64,
) -> (PhysicalPosition<i32>, PhysicalSize<u32>) {
    let px = |v: f64| (v * scale).round() as i32;
    let pad = px(6.).min((screen.width.min(screen.height) / 4) as i32);
    let left = origin.x + pad;
    let top = origin.y + pad;
    let right = origin.x + screen.width as i32 - pad;
    let bottom = origin.y + screen.height as i32 - pad;
    let w = px(width).min(right - left);
    let h = px(height).min(bottom - top);
    let (x, y) = if let Some(p) = at {
        let (x, y) = (p.x.round() as i32, p.y.round() as i32);
        let across = if x - left >= w {
            x - w + px(18.)
        } else {
            x - px(18.)
        };
        let above = y - top >= h || y - top > bottom - y;
        (across, if above { y - h - pad } else { y + pad })
    } else {
        ((left + right - w) / 2, (top + bottom - h) / 2)
    };
    (
        PhysicalPosition::new(x.clamp(left, right - w), y.clamp(top, bottom - h)),
        PhysicalSize::new(w as u32, h as u32),
    )
}

#[tauri::command]
pub fn popup_layout(
    app: AppHandle,
    window: WebviewWindow,
    id: u32,
    height: u32,
) -> Result<(), String> {
    if window.label() != "tray" {
        return Err("窗口错误".into());
    }
    let at = {
        let state = app.state::<State>();
        let panel = state.lock().unwrap();
        let Some(p) = panel.current.as_ref().filter(|p| p.data.id == id) else {
            return Ok(());
        };
        p.at
    };
    let monitor = match at {
        Some(p) => app.monitor_from_point(p.x, p.y).ok().flatten(),
        None => app
            .get_webview_window("pet")
            .and_then(|w| w.current_monitor().ok().flatten()),
    }
    .or_else(|| app.primary_monitor().ok().flatten())
    .ok_or("找不到显示器")?;
    let area = monitor.work_area();
    let width = if at.is_some() { 232. } else { 304. };
    let (pos, size) = bounds(
        area.position,
        area.size,
        monitor.scale_factor(),
        at,
        width,
        height.clamp(90, 620) as f64,
    );
    window.set_position(pos).map_err(|e| e.to_string())?;
    window.set_size(size).map_err(|e| e.to_string())?;
    if !cfg!(feature = "smoke") && active_view(&app, id).is_some() {
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn placement_handles_taskbars_dpi_and_negative_coordinates() {
        let origin = PhysicalPosition::new(-1920, 40);
        let screen = PhysicalSize::new(1920, 1000);
        for scale in [1., 1.25, 1.5, 2.] {
            for (x, y) in [(-1840., 1070.), (-20., 10.), (-1940., 560.), (20., 720.)] {
                let (p, s) = bounds(origin, screen, scale, Some(Point::new(x, y)), 232., 380.);
                assert!(p.x >= origin.x && p.x + s.width as i32 <= 0);
                assert!(p.y >= origin.y && p.y + s.height as i32 <= 1040);
                assert_eq!(s.width, (232. * scale).round() as u32);
                if y > 1040. {
                    assert!((p.y + s.height as i32) < 1040);
                }
                if y < 40. {
                    assert!(p.y > 40);
                }
            }
        }
    }
    #[test]
    fn tiny_work_area_clips_the_panel_inside_the_screen() {
        let (p, s) = bounds(
            PhysicalPosition::new(0, 0),
            PhysicalSize::new(360, 240),
            2.,
            None,
            304.,
            380.,
        );
        assert_eq!((p.x, p.y, s.width, s.height), (12, 12, 336, 216));
    }
}
