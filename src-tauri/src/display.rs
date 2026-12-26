use crate::surface::Surface;
use serde::{Deserialize, Serialize};
use std::{fs, sync::Mutex};
use tauri::{AppHandle, Manager, PhysicalPosition, WebviewWindow};

#[derive(Deserialize, Serialize)]
#[serde(default)]
pub struct Preferences {
    pub top: bool,
    monitor: Option<String>,
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            top: true,
            monitor: None,
        }
    }
}

impl Preferences {
    pub fn load(app: &AppHandle) -> Self {
        app.path()
            .app_config_dir()
            .ok()
            .and_then(|p| fs::read(p.join("desktop.json")).ok())
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default()
    }

    pub fn save(&self, app: &AppHandle) {
        if let Ok(dir) = app.path().app_config_dir() {
            let _ = fs::create_dir_all(&dir);
            let _ = fs::write(dir.join("desktop.json"), serde_json::to_vec(self).unwrap());
        }
    }
}

pub type Settings = Mutex<Preferences>;

// 工作区不含任务栏，统一使用物理坐标。拔掉副屏时暂回主屏。
pub fn fit(app: &AppHandle, pet: &WebviewWindow, cycle: bool) -> tauri::Result<()> {
    let monitors = app.available_monitors()?;
    if monitors.is_empty() {
        return Ok(());
    }
    let state = app.state::<Settings>();
    let name = state.lock().unwrap().monitor.clone();
    let primary = app.primary_monitor()?;
    let selected = monitors
        .iter()
        .position(|m| name.is_some() && m.name() == name.as_ref())
        .or_else(|| {
            monitors
                .iter()
                .position(|m| Some(m.position()) == primary.as_ref().map(|p| p.position()))
        })
        .unwrap_or(0);
    let monitor = &monitors[(selected + usize::from(cycle)) % monitors.len()];
    if cycle {
        let mut settings = state.lock().unwrap();
        settings.monitor = monitor.name().cloned();
        settings.save(app);
    }
    let area = monitor.work_area();
    if pet.inner_position()? != area.position {
        pet.set_position(area.position)?;
    }
    if pet.inner_size()? != area.size {
        pet.set_size(area.size)?;
    }
    app.state::<Surface>().lock().unwrap().origin = area.position;
    if cycle {
        if let Some(shop) = app.get_webview_window("shop") {
            center(pet, &shop)?;
        }
    }
    Ok(())
}

pub fn center(pet: &WebviewWindow, shop: &WebviewWindow) -> tauri::Result<()> {
    let p = pet.inner_position()?;
    let size = pet.inner_size()?;
    let w = shop.outer_size()?;
    shop.set_position(PhysicalPosition::new(
        p.x + (size.width.saturating_sub(w.width) / 2) as i32,
        p.y + (size.height.saturating_sub(w.height) / 3) as i32,
    ))
}
