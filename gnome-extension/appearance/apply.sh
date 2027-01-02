#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Galyarder Labs

set -euo pipefail

appearance_system_destination() {
    local data_dirs=() dir
    IFS=':' read -ra data_dirs <<< "${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"
    for dir in "${data_dirs[@]}"; do
        [ -n "$dir" ] || continue
        case "$DEST" in
            "$dir/gnome-shell/extensions/"*) return 0 ;;
        esac
    done
    return 1
}

# Link the appearance assets shipped inside the extension into the directories
# GNOME reads. Existing user themes always win; only links we created are recorded.
install_bundled_appearance() {
    local source="$DEST/appearance" record="$DATA/notchfolk/appearance-links"
    if appearance_system_destination; then
        return 0
    fi
    [ -d "$source" ] || return 0
    mkdir -p "$DATA/notchfolk"
    touch "$record"
    local group name target link font changed=0
    for group in themes icons; do
        for target in "$source/$group"/*; do
            [ -d "$target" ] || continue
            name="${target##*/}"
            if [ "$group" = themes ]; then
                link="$HOME/.themes/$name"
            else
                link="$DATA/icons/$name"
            fi
            if [ -e "$link" ] || [ -L "$link" ]; then
                continue
            fi
            mkdir -p "${link%/*}"
            if ln -s "$target" "$link"; then
                changed=1
                grep -Fxq "$link" "$record" 2>/dev/null || printf '%s\n' "$link" >> "$record"
            fi
        done
    done
    for font in "$source/fonts"/*; do
        [ -f "$font" ] || continue
        name="${font##*/}"
        link="$DATA/fonts/notchfolk/$name"
        if [ -e "$link" ] || [ -L "$link" ]; then
            continue
        fi
        mkdir -p "${link%/*}"
        if ln -s "$font" "$link"; then
            changed=1
            grep -Fxq "$link" "$record" 2>/dev/null || printf '%s\n' "$link" >> "$record"
        fi
    done
    [ "$changed" = 0 ] || fc-cache "$DATA/fonts" >/dev/null 2>&1 || true
}

offer_desktop_setup() {
    local schema_args=() schema=org.gnome.shell.extensions.notchfolk
    if [ -f "$DEST/schemas/gschemas.compiled" ]; then
        schema_args=(--schemadir "$DEST/schemas")
    fi
    if [ "$(gsettings "${schema_args[@]}" writable "$schema" desktop-setup-pending 2>/dev/null)" = true ]; then
        gsettings "${schema_args[@]}" set "$schema" desktop-setup-pending true
    fi
}

# The complete look is a first-install default only. Updates never replay it.
apply_appearance_preset() {
    local schema_args=(--schemadir "$DEST/schemas")
    [ -f "$DEST/schemas/gschemas.compiled" ] || schema_args=()
    gsettings set org.gnome.desktop.interface color-scheme 'prefer-dark'
    gsettings set org.gnome.desktop.interface gtk-theme 'MacTahoe-Dark'
    gsettings set org.gnome.desktop.interface icon-theme 'MacTahoe-dark'
    gsettings set org.gnome.desktop.interface cursor-theme 'MacTahoe-dark'
    gsettings set org.gnome.desktop.interface font-name 'Inter 11'
    gsettings set org.gnome.desktop.interface document-font-name 'Inter 11'
    gsettings set org.gnome.desktop.interface monospace-font-name 'JetBrains Mono 10'
    gsettings set org.gnome.desktop.interface clock-format '24h'
    gsettings set org.gnome.desktop.interface clock-show-date true
    gsettings set org.gnome.desktop.interface clock-show-seconds true
    gsettings set org.gnome.desktop.interface show-battery-percentage true
    gsettings set org.gnome.desktop.wm.preferences theme 'MacTahoe-Dark'
    gsettings set org.gnome.desktop.wm.preferences button-layout 'close,minimize,maximize:'

    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk top-bar-style glass
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk compact-top-bar false
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk island-in-top-bar true
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk island-theme crystal
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk island-shape pill
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk split-pills true
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk icon-only-tabs true
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk overview-blur true
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk dock true
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk dock-look crystal
    gsettings "${schema_args[@]}" set org.gnome.shell.extensions.notchfolk desktop-control-center true

    # Imported profiles own their Control Center schema and choices. Writing the
    # bundled schema here would be dead writes at best and clobbering at worst.
    if [ -f "${XDG_DATA_HOME:-$HOME/.local/share}/notchfolk/desktop-profiles/macos-control-center/schemas/gschemas.compiled" ]; then
        return 0
    fi

    local schema=org.gnome.shell.extensions.notchfolk.macos-control-center
    local mode image key uri
    for mode in light dark; do
        if [ "$mode" = light ]; then
            image=misty-coast.jpg
            key=picture-uri
        else
            image=misty-coast.jpg
            key=picture-uri-dark
        fi
        if [ -r "$DEST/appearance/wallpapers/$image" ]; then
            uri=$(LC_ALL=C gio info -a standard::name "$DEST/appearance/wallpapers/$image" |
                sed -n 's/^uri: //p')
            if [ -n "$uri" ]; then
                gsettings set org.gnome.desktop.background "$key" "$uri"
                if [ "$(gsettings writable org.gnome.desktop.screensaver picture-uri 2>/dev/null)" = true ]; then
                    gsettings set org.gnome.desktop.screensaver picture-uri "$uri"
                fi
                gsettings "${schema_args[@]}" set "$schema" "$mode-wallpaper" "$uri"
            fi
        fi
    done
    gsettings "${schema_args[@]}" set "$schema" appearance-enabled true
    gsettings "${schema_args[@]}" set "$schema" light-shell-theme 'MacTahoe-Light'
    gsettings "${schema_args[@]}" set "$schema" dark-shell-theme 'MacTahoe-Dark'
    gsettings "${schema_args[@]}" set "$schema" light-gtk-theme 'MacTahoe-Light'
    gsettings "${schema_args[@]}" set "$schema" dark-gtk-theme 'MacTahoe-Dark'
    gsettings "${schema_args[@]}" set "$schema" light-icon-theme 'MacTahoe-light'
    gsettings "${schema_args[@]}" set "$schema" dark-icon-theme 'MacTahoe-dark'
    gsettings "${schema_args[@]}" set "$schema" light-cursor-theme 'MacTahoe-light'
    gsettings "${schema_args[@]}" set "$schema" dark-cursor-theme 'MacTahoe-dark'
    gsettings "${schema_args[@]}" set "$schema" light-font 'Inter 11'
    gsettings "${schema_args[@]}" set "$schema" dark-font 'Inter 11'
    gsettings "${schema_args[@]}" set "$schema" light-monospace-font 'JetBrains Mono 10'
    gsettings "${schema_args[@]}" set "$schema" dark-monospace-font 'JetBrains Mono 10'
}

mark_appearance_preset_applied() {
    mkdir -p "$DATA/notchfolk"
    printf '1\n' > "$DATA/notchfolk/appearance-preset-applied"
}

enable_app_themes() {
    mkdir -p "$DATA/notchfolk"
    touch "$DATA/notchfolk/app-themes-enabled"
}

apply_app_themes() {
    [ -f "$DATA/notchfolk/app-themes-enabled" ] || return 0
    [ -f "$DEST/appearance/app-themes.py" ] || return 0
    if ! command -v python3 >/dev/null 2>&1; then
        echo "Notchfolk app themes need Python 3." >&2
        return 0
    fi
    local variant=Light
    if [ "$(gsettings get org.gnome.desktop.interface color-scheme)" = "'prefer-dark'" ]; then
        variant=Dark
    fi
    python3 "$DEST/appearance/app-themes.py" install "$DEST/appearance" "$DATA" "$variant" ||
        echo "Notchfolk could not finish installing the app themes." >&2
}

enable_notchfolk() {
    local uuid=io.galyarderlabs.notchfolk current updated
    if ! gnome-extensions enable "$uuid" 2>/dev/null; then
        current=$(gsettings get org.gnome.shell disabled-extensions)
        updated=$(printf '%s' "$current" | sed -e "s/, '$uuid'//" -e "s/'$uuid', //" -e "s/\['$uuid'\]/@as []/")
        [ "$updated" = "$current" ] || gsettings set org.gnome.shell disabled-extensions "$updated"
        current=$(gsettings get org.gnome.shell enabled-extensions)
        case "$current" in
            *"'$uuid'"*) ;;
            "@as []") gsettings set org.gnome.shell enabled-extensions "['$uuid']" ;;
            *) gsettings set org.gnome.shell enabled-extensions "${current%]}, '$uuid']" ;;
        esac
    fi
}

enable_system_notchfolk() {
    local enabled disabled
    enabled="$(gsettings get org.gnome.shell enabled-extensions 2>/dev/null || true)"
    disabled="$(gsettings get org.gnome.shell disabled-extensions 2>/dev/null || true)"
    if [ ! -e "$DATA/notchfolk/appearance-preset-applied" ]; then
        case "$enabled $disabled" in
            *"'io.galyarderlabs.notchfolk'"*) ;;
            *) offer_desktop_setup; enable_app_themes ;;
        esac
        mark_appearance_preset_applied
    fi
    apply_app_themes
    enable_notchfolk
}

appearance_main() {
    DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
    DEST="${NOTCHFOLK_DEST:-$DATA/gnome-shell/extensions/io.galyarderlabs.notchfolk}"
    if appearance_system_destination; then
        # System packages supply non-locking dconf defaults. Only enable the
        # extension for this user; never replay the user-install preset.
        enable_system_notchfolk
        return 0
    fi
    if [ ! -d "$DEST" ]; then
        local data_dirs=() system_dir
        IFS=':' read -ra data_dirs <<< "${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"
        for system_dir in "${data_dirs[@]}"; do
            [ -n "$system_dir" ] || continue
            if [ -d "$system_dir/gnome-shell/extensions/io.galyarderlabs.notchfolk" ]; then
                DEST="$system_dir/gnome-shell/extensions/io.galyarderlabs.notchfolk"
                enable_system_notchfolk
                return 0
            fi
        done
    fi
    apply_app_themes
    if [ -d "$DATA/gnome-shell/extensions/io.galyarderlabs.notchfolk" ] ||
        [ -x "$HOME/.local/bin/notchfolkd" ] ||
        [ -n "$(dconf list /org/gnome/shell/extensions/notchfolk/ 2>/dev/null)" ]; then
        mark_appearance_preset_applied
        return 0
    fi
    install_bundled_appearance
    [ ! -e "$DATA/notchfolk/appearance-preset-applied" ] || return 0
    apply_appearance_preset
    enable_app_themes
    apply_app_themes
    offer_desktop_setup
    enable_notchfolk
    mark_appearance_preset_applied
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
    appearance_main "$@"
fi
