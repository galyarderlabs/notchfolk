// SPDX-License-Identifier: GPL-3.0-or-later

use gtk4::{gdk, gio, glib};
use vte4::prelude::*;

pub const THEME_KEY: &str = "island-theme";
pub const TINT_KEY: &str = "glass-tint";

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Appearance {
    pub glass: bool,
    standalone_background: gdk::RGBA,
}

const CONSOLE: gdk::RGBA = gdk::RGBA::new(0.066, 0.075, 0.091, 1.0);

impl Appearance {
    pub fn read(settings: Option<&gio::Settings>) -> Self {
        let Some(settings) = settings else {
            return Self::from_theme("black", 0);
        };
        if !supports_key(settings, THEME_KEY, glib::VariantTy::STRING) {
            return Self::from_theme("black", 0);
        }
        let theme = settings.string(THEME_KEY);
        let tint = if supports_key(settings, TINT_KEY, glib::VariantTy::INT32) {
            settings.int(TINT_KEY)
        } else {
            0
        };
        Self::from_theme(theme.as_str(), tint)
    }

    fn from_theme(theme: &str, tint: i32) -> Self {
        let glass = theme == "glass";
        // Outside Shell there is no blurred backdrop. Use one translucent,
        // blue-grey surface with enough contrast over an unfiltered white window.
        let standalone_background = if glass {
            let tint = tint.clamp(0, 100) as f32 / 100.0;
            let early = tint.sqrt();
            let mix = |clear: f32, dark: f32| clear + (dark - clear) * early;
            gdk::RGBA::new(mix(0.12, 0.06), mix(0.14, 0.07), mix(0.18, 0.09), 0.94)
        } else {
            CONSOLE
        };
        Self {
            glass,
            standalone_background,
        }
    }

    pub fn body_background(self, embedded: bool) -> gdk::RGBA {
        if embedded && self.glass {
            // The island already supplies the blurred backdrop and its tint.
            gdk::RGBA::new(CONSOLE.red(), CONSOLE.green(), CONSOLE.blue(), 0.91)
        } else {
            self.standalone_background
        }
    }

    pub fn apply_terminal(self, terminal: &vte4::Terminal) {
        let white = if self.glass { 0.96 } else { 0.91 };
        terminal.set_color_foreground(&gdk::RGBA::new(white, white, white, 1.0));
        // Paint one backing for the entire card so VTE and its insets match.
        terminal.set_color_background(&gdk::RGBA::new(0.0, 0.0, 0.0, 0.0));
        terminal.set_clear_background(false);
    }
}

pub fn supports_key(settings: &gio::Settings, key: &str, kind: &glib::VariantTy) -> bool {
    settings
        .settings_schema()
        .is_some_and(|schema| schema.has_key(key) && schema.key(key).value_type() == kind)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn absent_or_unknown_theme_has_opaque_console() {
        for appearance in [
            Appearance::read(None),
            Appearance::from_theme("black", 100),
            Appearance::from_theme("unknown", 0),
        ] {
            assert!(!appearance.glass);
            assert_eq!(appearance.body_background(false), CONSOLE);
            assert_eq!(appearance.body_background(true), CONSOLE);
        }
    }

    #[test]
    fn fitted_glass_uses_the_same_translucent_console_at_each_tint() {
        for tint in [0, 25, 50, 100] {
            let appearance = Appearance::from_theme("glass", tint);
            assert!(appearance.glass);
            assert_eq!(
                appearance.body_background(true),
                Appearance::from_theme("glass", 0).body_background(true)
            );
            assert_eq!(appearance.body_background(true).alpha(), 0.91);
        }
    }

    #[test]
    fn standalone_glass_has_its_own_readable_tinted_background() {
        let clear = Appearance::from_theme("glass", 0);
        let dark = Appearance::from_theme("glass", 100);
        let bg = |a: Appearance| a.body_background(false);
        assert!(bg(clear).red() > bg(Appearance::from_theme("glass", 25)).red());
        assert!(bg(Appearance::from_theme("glass", 25)).red() > bg(dark).red());
        // Even over solid white, the lightest fallback's brightest channel
        // stays below 0.5; this is a backing, not a change to text opacity.
        assert!(bg(clear).blue() * bg(clear).alpha() + (1.0 - bg(clear).alpha()) < 0.51);
        assert!(bg(clear).alpha() < 1.0 && bg(dark).alpha() < 1.0);
        assert_eq!(Appearance::from_theme("glass", -1), clear);
        assert_eq!(Appearance::from_theme("glass", 101), dark);
    }
}
