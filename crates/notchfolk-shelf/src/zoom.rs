// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

use std::cell::Cell;

thread_local! {
    static ZOOM: Cell<f64> = const { Cell::new(1.0) };
}

pub fn set_zoom(zoom: f64) -> bool {
    ZOOM.with(|cell| cell.replace(zoom) != zoom)
}

pub fn px(size: i32) -> i32 {
    (f64::from(size) * ZOOM.with(Cell::get)).round() as i32
}

pub fn valid_zoom(zoom: f64) -> bool {
    zoom.is_finite() && (0.5..=4.0).contains(&zoom)
}

pub fn zoomed(css: &str, zoom: f64) -> String {
    if zoom == 1.0 {
        return css.to_owned();
    }
    let mut out = String::with_capacity(css.len() + 64);
    let mut rest = css;
    while let Some(start) = rest.find("/*") {
        let end = rest[start..]
            .find("*/")
            .map_or(rest.len(), |end| start + end + 2);
        zoom_lengths(&rest[..start], zoom, &mut out);
        out.push_str(&rest[start..end]);
        rest = &rest[end..];
    }
    zoom_lengths(rest, zoom, &mut out);
    out
}

fn zoom_lengths(css: &str, zoom: f64, out: &mut String) {
    let bytes = css.as_bytes();
    let mut copied = 0;
    let mut at = 0;
    while let Some(found) = css[at..].find("px") {
        let end = at + found;
        at = end + 2;
        if bytes
            .get(at)
            .is_some_and(|next| next.is_ascii_alphanumeric() || *next == b'_' || *next == b'-')
        {
            continue;
        }
        let mut start = end;
        while start > copied && (bytes[start - 1].is_ascii_digit() || bytes[start - 1] == b'.') {
            start -= 1;
        }
        if start > copied && bytes[start - 1] == b'-' {
            start -= 1;
        }
        let alone = start == 0
            || !(bytes[start - 1].is_ascii_alphanumeric()
                || matches!(bytes[start - 1], b'_' | b'#' | b'.' | b'-'));
        let Some(length) = css[start..end].parse::<f64>().ok().filter(|_| alone) else {
            continue;
        };
        out.push_str(&css[copied..start]);
        out.push_str(&((length * zoom * 100.0).round() / 100.0).to_string());
        copied = end;
    }
    out.push_str(&css[copied..]);
}

#[cfg(test)]
mod tests {
    use super::{px, set_zoom, valid_zoom, zoomed};

    #[test]
    fn px_lengths_grow_with_the_zoom() {
        let css = "/* 16px stays */ .a { padding: 6px 0; margin: -10px; min-height: 2.5em; }\n.b { border: 1px solid #4a4; top: .5px }";
        assert_eq!(
            zoomed(css, 1.25),
            "/* 16px stays */ .a { padding: 7.5px 0; margin: -12.5px; min-height: 2.5em; }\n.b { border: 1.25px solid #4a4; top: 0.63px }"
        );
        assert_eq!(zoomed(css, 1.0), css);
    }

    #[test]
    fn names_colours_and_other_units_are_not_lengths() {
        let css = ".x1px { width: 4px; height: 2em; border-color: #4px; margin: -0.5px; }";
        assert_eq!(
            zoomed(css, 2.0),
            ".x1px { width: 8px; height: 2em; border-color: #4px; margin: -1px; }"
        );
    }

    #[test]
    fn tile_sizes_round_to_whole_pixels_and_zoom_changes_are_reported() {
        set_zoom(1.0);
        assert_eq!(px(51), 51);
        assert!(set_zoom(1.25));
        assert_eq!(px(51), 64);
        assert_eq!(px(52), 65);
        assert!(!set_zoom(1.25));
        set_zoom(1.0);
    }

    #[test]
    fn only_the_supported_zoom_range_is_accepted() {
        assert!(!valid_zoom(0.49));
        assert!(valid_zoom(0.5));
        assert!(valid_zoom(1.0));
        assert!(valid_zoom(4.0));
        assert!(!valid_zoom(4.01));
        assert!(!valid_zoom(f64::NAN));
    }
}
