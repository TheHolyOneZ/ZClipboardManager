pub use imp::Probe;

#[cfg(all(
    unix,
    not(any(target_os = "macos", target_os = "android", target_os = "emscripten"))
))]
mod imp {
    use std::collections::HashSet;
    use std::time::{Duration, Instant};
    use x11rb::connection::Connection;
    use x11rb::protocol::xproto::{AtomEnum, ConnectionExt, CreateWindowAux, WindowClass};
    use x11rb::protocol::Event;
    use x11rb::rust_connection::RustConnection;

    pub const SECRET_HINT: &str = "x-kde-passwordManagerHint";

    pub struct Probe {
        wayland: bool,
        x11: Option<X11Probe>,
    }

    impl Probe {
        pub fn new() -> Self {
            Self {
                wayland: std::env::var_os("WAYLAND_DISPLAY").is_some(),
                x11: None,
            }
        }

        pub fn is_concealed(&mut self) -> bool {
            if self.wayland {
                use wl_clipboard_rs::paste::{get_mime_types, ClipboardType, Error, Seat};
                match get_mime_types(ClipboardType::Regular, Seat::Unspecified) {
                    Ok(types) => return is_secret(&types),
                    Err(Error::ClipboardEmpty) | Err(Error::NoMimeType) => return false,
                    Err(_) => {}
                }
            }
            if self.x11.is_none() {
                self.x11 = X11Probe::connect();
            }
            match self.x11.as_ref().map(X11Probe::has_secret_hint) {
                Some(Some(found)) => found,
                Some(None) => {
                    self.x11 = None;
                    false
                }
                None => false,
            }
        }
    }

    pub fn is_secret(types: &HashSet<String>) -> bool {
        types.contains(SECRET_HINT)
    }

    struct X11Probe {
        conn: RustConnection,
        window: u32,
        clipboard: u32,
        targets: u32,
        property: u32,
        hint: u32,
    }

    impl X11Probe {
        fn connect() -> Option<Self> {
            let (conn, screen) = x11rb::connect(None).ok()?;
            let root = conn.setup().roots.get(screen)?.root;
            let window = conn.generate_id().ok()?;
            conn.create_window(
                x11rb::COPY_DEPTH_FROM_PARENT,
                window,
                root,
                0,
                0,
                1,
                1,
                0,
                WindowClass::INPUT_OUTPUT,
                x11rb::COPY_FROM_PARENT,
                &CreateWindowAux::new(),
            )
            .ok()?;
            let atom = |name: &str| -> Option<u32> {
                Some(
                    conn.intern_atom(false, name.as_bytes())
                        .ok()?
                        .reply()
                        .ok()?
                        .atom,
                )
            };
            let clipboard = atom("CLIPBOARD")?;
            let targets = atom("TARGETS")?;
            let property = atom("ZCLIPBOARD_TARGETS")?;
            let hint = atom(SECRET_HINT)?;
            conn.flush().ok()?;
            Some(Self {
                conn,
                window,
                clipboard,
                targets,
                property,
                hint,
            })
        }

        fn has_secret_hint(&self) -> Option<bool> {
            let c = &self.conn;
            c.convert_selection(
                self.window,
                self.clipboard,
                self.targets,
                self.property,
                x11rb::CURRENT_TIME,
            )
            .ok()?;
            c.flush().ok()?;
            let deadline = Instant::now() + Duration::from_millis(250);
            loop {
                match c.poll_for_event().ok()? {
                    Some(Event::SelectionNotify(e)) if e.requestor == self.window => {
                        if e.property == x11rb::NONE {
                            return Some(false);
                        }
                        break;
                    }
                    Some(_) => continue,
                    None if Instant::now() >= deadline => return Some(false),
                    None => std::thread::sleep(Duration::from_millis(5)),
                }
            }
            let reply = c
                .get_property(true, self.window, self.property, AtomEnum::ATOM, 0, 4096)
                .ok()?
                .reply()
                .ok()?;
            Some(
                reply
                    .value32()
                    .is_some_and(|mut atoms| atoms.any(|a| a == self.hint)),
            )
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn kde_secret_hint_is_detected() {
            let mut types: HashSet<String> = ["text/plain", "UTF8_STRING"]
                .iter()
                .map(|s| s.to_string())
                .collect();
            assert!(!is_secret(&types));
            types.insert(SECRET_HINT.to_string());
            assert!(is_secret(&types));
        }
    }
}

#[cfg(windows)]
mod imp {
    use clipboard_win::raw;

    const EXCLUDE: [&str; 2] = [
        "ExcludeClipboardContentFromMonitorProcessing",
        "Clipboard Viewer Ignore",
    ];
    const HISTORY_FLAG: &str = "CanIncludeInClipboardHistory";

    pub struct Probe;

    impl Probe {
        pub fn new() -> Self {
            Self
        }

        pub fn is_concealed(&mut self) -> bool {
            for name in EXCLUDE {
                if let Some(format) = raw::register_format(name) {
                    if raw::is_format_avail(format.get()) {
                        return true;
                    }
                }
            }
            let Some(format) = raw::register_format(HISTORY_FLAG) else {
                return false;
            };
            if !raw::is_format_avail(format.get()) {
                return false;
            }
            let Ok(_open) = clipboard_win::Clipboard::new_attempts(10) else {
                return false;
            };
            let mut buf = Vec::new();
            raw::get_vec(format.get(), &mut buf).is_ok()
                && buf.len() >= 4
                && u32::from_le_bytes([buf[0], buf[1], buf[2], buf[3]]) == 0
        }
    }
}

#[cfg(target_os = "macos")]
mod imp {
    use objc2_app_kit::NSPasteboard;

    const HIDDEN: [&str; 2] = [
        "org.nspasteboard.ConcealedType",
        "org.nspasteboard.TransientType",
    ];

    pub struct Probe;

    impl Probe {
        pub fn new() -> Self {
            Self
        }

        pub fn is_concealed(&mut self) -> bool {
            objc2::rc::autoreleasepool(|_| {
                let board = NSPasteboard::generalPasteboard();
                let Some(types) = board.types() else {
                    return false;
                };
                types
                    .iter()
                    .any(|t| HIDDEN.contains(&t.to_string().as_str()))
            })
        }
    }
}

#[cfg(not(any(
    windows,
    target_os = "macos",
    all(
        unix,
        not(any(target_os = "macos", target_os = "android", target_os = "emscripten"))
    )
)))]
mod imp {
    pub struct Probe;

    impl Probe {
        pub fn new() -> Self {
            Self
        }

        pub fn is_concealed(&mut self) -> bool {
            false
        }
    }
}
