// SPDX-License-Identifier: GPL-3.0-or-later

use gtk4::{self as gtk, cairo, prelude::*};

#[derive(Clone, Copy)]
pub enum ToolbarIcon {
    Add,
    External,
    Split,
    Expand,
    Compact,
    Close,
}

impl ToolbarIcon {
    pub fn widget(self, size: i32) -> gtk::DrawingArea {
        let icon = gtk::DrawingArea::builder()
            .content_width(size)
            .content_height(size)
            .halign(gtk::Align::Center)
            .valign(gtk::Align::Center)
            .can_target(false)
            .build();
        icon.set_draw_func(move |widget, cr, width, height| {
            let scale = f64::from(width.min(height)) / 24.0;
            cr.translate(f64::from(width) / 2.0, f64::from(height) / 2.0);
            cr.scale(scale, scale);
            cr.translate(-12.0, -12.0);
            cr.set_source_color(&widget.color());
            cr.set_line_width(1.8);
            cr.set_line_cap(cairo::LineCap::Round);
            cr.set_line_join(cairo::LineJoin::Round);
            self.draw(cr);
            cr.stroke().expect("drawing a terminal toolbar icon");
        });
        icon
    }

    fn draw(self, cr: &cairo::Context) {
        let line = |points: &[(f64, f64)]| {
            let (start, rest) = points.split_first().unwrap();
            cr.move_to(start.0, start.1);
            for &(x, y) in rest {
                cr.line_to(x, y);
            }
        };

        match self {
            Self::Add => {
                line(&[(4., 12.), (20., 12.)]);
                line(&[(12., 4.), (12., 20.)]);
            }
            Self::External => {
                line(&[(9., 4.), (5., 4.)]);
                cr.curve_to(3.9, 4., 3., 4.9, 3., 6.);
                cr.line_to(3., 19.);
                cr.curve_to(3., 20.1, 3.9, 21., 5., 21.);
                cr.line_to(18., 21.);
                cr.curve_to(19.1, 21., 20., 20.1, 20., 19.);
                cr.line_to(20., 15.);
                line(&[(11., 13.), (21., 3.)]);
                line(&[(14., 3.), (21., 3.), (21., 10.)]);
            }
            Self::Split => {
                line(&[(4., 4.), (20., 4.)]);
                cr.curve_to(21.1, 4., 22., 4.9, 22., 6.);
                cr.line_to(22., 18.);
                cr.curve_to(22., 19.1, 21.1, 20., 20., 20.);
                cr.line_to(4., 20.);
                cr.curve_to(2.9, 20., 2., 19.1, 2., 18.);
                cr.line_to(2., 6.);
                cr.curve_to(2., 4.9, 2.9, 4., 4., 4.);
                cr.close_path();
                line(&[(14., 4.), (14., 20.)]);
            }
            Self::Expand => {
                line(&[(14., 10.), (21., 3.)]);
                line(&[(15., 3.), (21., 3.), (21., 9.)]);
                line(&[(10., 14.), (3., 21.)]);
                line(&[(3., 15.), (3., 21.), (9., 21.)]);
            }
            Self::Compact => {
                line(&[(21., 3.), (14., 10.)]);
                line(&[(14., 4.), (14., 10.), (20., 10.)]);
                line(&[(3., 21.), (10., 14.)]);
                line(&[(4., 14.), (10., 14.), (10., 20.)]);
            }
            Self::Close => {
                line(&[(5., 5.), (19., 19.)]);
                line(&[(19., 5.), (5., 19.)]);
            }
        }
    }
}
