//! 只在猫、家具和控件上接收输入。前端停止更新时自动恢复穿透。
use std::{
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, State, WebviewWindow};
use windows_sys::Win32::{
    Foundation::POINT,
    UI::{
        Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON},
        WindowsAndMessaging::GetCursorPos,
    },
};

pub type Region = [i32; 4];
pub type Surface = Mutex<Frame>;

#[derive(Default)]
pub struct Frame {
    pub visible: bool,
    pub pass: bool,
    pub origin: PhysicalPosition<i32>,
    regions: Vec<Region>,
    dragging: bool,
    playing: bool,
    updated: Option<Instant>,
}

impl Frame {
    fn active(&self) -> bool {
        self.visible
            && !self.pass
            && self
                .updated
                .is_some_and(|t| t.elapsed() < Duration::from_millis(1500))
    }

    fn hit(&self, x: i32, y: i32, held: bool) -> bool {
        self.active()
            && ((self.dragging && held)
                || self
                    .regions
                    .iter()
                    .any(|&[l, t, r, b]| x >= l && x < r && y >= t && y < b))
    }

    #[cfg(feature = "smoke")]
    pub fn test_ready(&self) -> bool {
        self.active() && !self.regions.is_empty()
    }

    pub fn reset(&mut self) {
        self.updated = None;
        self.dragging = false;
    }
}

#[tauri::command]
pub fn update_regions(
    window: WebviewWindow,
    state: State<'_, Surface>,
    regions: Vec<Region>,
    dragging: bool,
    playing: bool,
) {
    if window.label() != "pet" {
        return;
    }
    let mut frame = state.lock().unwrap();
    if regions.len() > 2048 {
        frame.reset();
        return;
    }
    frame.regions = regions;
    frame.updated = Some(Instant::now());
    frame.dragging = dragging;
    frame.playing = playing;
}

fn cursor() -> Option<POINT> {
    let mut pt = POINT::default();
    // 仅采样坐标，不注册全局输入钩子，也不记录轨迹。
    (unsafe { GetCursorPos(&mut pt) } != 0).then_some(pt)
}

pub fn run(app: AppHandle, pet: WebviewWindow) {
    thread::spawn(move || {
        let state = app.state::<Surface>();
        let mut interactive = false;
        let mut last = None;
        let mut sent = Instant::now();
        let mut resized = sent;
        loop {
            if resized.elapsed() > Duration::from_secs(3) {
                let _ = super::fit(&app, &pet, false);
                resized = Instant::now();
            }
            let (active, hit, position, playing) = {
                let frame = state.lock().unwrap();
                let active = frame.active();
                let xy = if cfg!(feature = "smoke") || !active {
                    None
                } else {
                    cursor().map(|p| [p.x - frame.origin.x, p.y - frame.origin.y])
                };
                #[cfg(feature = "smoke")]
                let xy = if crate::smoke::INSIDE.load(std::sync::atomic::Ordering::Relaxed) {
                    frame.regions.first().map(|r| [r[0], r[1]])
                } else {
                    xy
                };
                let held = frame.dragging && unsafe { GetAsyncKeyState(VK_LBUTTON as i32) } < 0;
                let hit = xy.is_some_and(|[x, y]| frame.hit(x, y, held));
                (active, hit, xy, frame.playing)
            };
            if interactive != hit && pet.set_ignore_cursor_events(!hit).is_ok() {
                interactive = hit;
            }
            let period = Duration::from_millis(if playing { 28 } else { 300 });
            if let Some(xy) = position {
                if last != position && sent.elapsed() >= period {
                    let _ = app.emit_to("pet", "jimi-cursor", xy);
                    last = position;
                    sent = Instant::now();
                }
            }
            thread::sleep(Duration::from_millis(if active { 12 } else { 65 }));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_visible_pixels_and_active_drag_capture_clicks() {
        let mut f = Frame {
            regions: vec![[0, 30, 10, 60], [118, 5, 160, 11]],
            updated: Some(Instant::now()),
            visible: true,
            ..Frame::default()
        };
        assert!(f.hit(0, 30, false));
        assert!(f.hit(158, 10, false));
        assert!(!f.hit(10, 30, false));
        assert!(!f.hit(50, 40, true));
        f.dragging = true;
        assert!(f.hit(50, 40, true));
        assert!(!f.hit(50, 40, false));
        f.pass = true;
        assert!(!f.hit(0, 30, true));
        f.pass = false;
        f.updated = Some(Instant::now() - Duration::from_secs(2));
        assert!(!f.hit(0, 30, true));
        f.updated = Some(Instant::now());
        f.visible = false;
        assert!(!f.hit(0, 30, true));
    }
}
