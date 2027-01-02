    _layoutNotchfolk(box, selection, prompt, banner, logoHeight) {
        const height = box.y2 - box.y1;
        const width = box.x2 - box.x1;
        const useLayout = height >= 620 && width >= 520 && !St.Settings.get().high_contrast &&
            !(banner && this._bannerLabel.text.trim()) &&
            !this._authPrompt._webLoginDialog?.visible;
        if (!useLayout) {
            this._notchfolkClock?.hide();
            this.remove_style_class_name('notchfolk-gdm-layout');
            return;
        }
        this.add_style_class_name('notchfolk-gdm-layout');

        if (!this._notchfolkClock) {
            const header = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL});
            const date = new St.Label({x_align: Clutter.ActorAlign.CENTER});
            const time = new St.Label({x_align: Clutter.ActorAlign.CENTER});
            date.add_style_class_name('notchfolk-gdm-date');
            time.add_style_class_name('notchfolk-gdm-time');
            header.add_child(date);
            header.add_child(time);
            const settings = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
            const refresh = () => {
                const now = GLib.DateTime.new_now_local();
                date.text = now.format('%A, %B %e').replace(/ +/g, ' ');
                time.text = now.format(settings.get_string('clock-format') === '12h' ? '%l:%M %p' : '%H:%M').trim();
                return GLib.SOURCE_CONTINUE;
            };
            refresh();
            const timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 5, refresh);
            this.connect('destroy', () => GLib.source_remove(timer));
            this._notchfolkClock = header;
            this.add_child(header);
        }

        const header = this._notchfolkClock;
        const clockBox = new Clutter.ActorBox();
        clockBox.x1 = box.x1;
        clockBox.x2 = box.x2;
        clockBox.y1 = box.y1 + Math.floor(height * 0.09);
        clockBox.y2 = clockBox.y1 + header.get_preferred_height(width)[1];
        header.show();
        header.allocate(clockBox);

        const controlsTop = Math.max(clockBox.y2 + 16, box.y1 + Math.floor(height * 0.49));
        const controlsBottom = Math.min(box.y2 - logoHeight - 12, box.y1 + Math.floor(height * 0.90));
        if (selection) {
            const preferred = this._userSelectionBox.get_preferred_size()[3];
            if (preferred <= controlsBottom - controlsTop) {
                selection.y1 = Math.max(controlsTop, controlsBottom - preferred - 16);
                selection.y2 = controlsBottom;
            }
        } else if (prompt) {
            const promptHeight = prompt.y2 - prompt.y1;
            if (promptHeight <= controlsBottom - controlsTop) {
                prompt.y1 = controlsBottom - promptHeight;
                prompt.y2 = controlsBottom;
            }
        }
    }

