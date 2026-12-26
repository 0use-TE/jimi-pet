//! 文件由用户逐次选择。WebView 无任意路径读写、执行程序或注册表访问权限。
use std::{fs, io::Read};
use tauri::{Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

const MAX: usize = 65_536;

#[tauri::command]
pub async fn export_save(window: WebviewWindow, data: String) -> Result<bool, ()> {
    if window.label() != "pet" || data.len() > MAX {
        return Err(());
    }
    let Some(file) = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("基米存档", &["json"])
        .set_file_name("基米存档.json")
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let path = file.into_path().map_err(|_| ())?;
    if !path
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("json"))
    {
        return Err(());
    }
    fs::write(path, data).map_err(|_| ())?;
    Ok(true)
}

#[tauri::command]
pub async fn read_save(window: WebviewWindow) -> Result<Option<String>, ()> {
    if window.label() != "pet" {
        return Err(());
    }
    let Some(file) = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("基米存档", &["json"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let mut data = String::new();
    fs::File::open(file.into_path().map_err(|_| ())?)
        .map_err(|_| ())?
        .take((MAX + 1) as u64)
        .read_to_string(&mut data)
        .map_err(|_| ())?;
    if data.len() > MAX {
        return Err(());
    }
    Ok(Some(data))
}

#[tauri::command]
pub async fn confirm_import(window: WebviewWindow, fish: u32) -> bool {
    window.label() == "pet" && crate::popup::confirm(window.app_handle(), fish).await
}

#[tauri::command]
pub fn transfer_error(window: WebviewWindow, saving: bool) {
    if window.label() != "pet" {
        return;
    }
    let (title, reason) = if saving {
        ("导出失败", "请选择可写的 .json 文件。")
    } else {
        ("导入失败", "请选择有效的基米存档。")
    };
    crate::popup::notice(window.app_handle(), title, reason);
}
