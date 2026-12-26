// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs

import assert from 'node:assert/strict';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const script = resolve(root, 'scripts/notchfolk-migrate-from-isle.sh');

function migrate(oldLines, newLines, currentLines, defaultLines, {bothSchemas = true, dconfLines = '', targetDconfLines = '', targetDconfFails = false, oldRange = '', newRange = '', oldList = '', schemaDelay = null, dryRun = true} = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'notchfolk-vitals-migration-'));
    const bin = join(dir, 'bin');
    mkdirSync(bin);
    writeFileSync(join(dir, 'old'), oldLines);
    writeFileSync(join(dir, 'new'), newLines);
    writeFileSync(join(dir, 'old-list'), oldList || oldLines);
    writeFileSync(join(dir, 'old-range'), oldRange || oldLines);
    writeFileSync(join(dir, 'new-range'), newRange || newLines);
    writeFileSync(join(dir, 'current'), currentLines);
    writeFileSync(join(dir, 'defaults'), defaultLines);
    writeFileSync(join(dir, 'dconf'), dconfLines ? `[/]\n${dconfLines}` : '');
    writeFileSync(join(dir, 'target-dconf'), targetDconfLines ? `[/]\n${targetDconfLines}` : '');
    if (targetDconfFails)
        writeFileSync(join(dir, 'target-dconf-fails'), '1');
    if (schemaDelay !== null)
        writeFileSync(join(dir, 'schema-delay'), schemaDelay);
    const gsettings = `#!/usr/bin/env bash
case "$1" in
    list-schemas)
        if [ "${bothSchemas}" = true ]; then
            printf '%s\\n' org.gnome.shell.extensions.isle
            if [ -f "$FAKE_ROOT/schema-delay" ]; then
                sleep "$(cat "$FAKE_ROOT/schema-delay")"
            fi
        fi
        printf '%s\\n' org.gnome.shell.extensions.notchfolk
        ;;
    list-keys) awk '{print $1}' "$FAKE_ROOT/new" ;;
    list-recursively)
        case "$2" in
            *isle) file=old-list ;;
            *notchfolk) file=new ;;
        esac
        awk -v schema="$2" '{key = $1; sub(/^[^ ]* [^ ]* /, ""); print schema, key, $0}' "$FAKE_ROOT/$file"
        ;;
    get)
        if [ "\${GSETTINGS_BACKEND:-}" = memory ]; then
            awk -v k="$3" '$1 == k {$1 = ""; sub(/^ /, ""); print}' "$FAKE_ROOT/defaults"
        else
            awk -v k="$3" '$1 == k {$1 = ""; sub(/^ /, ""); print}' "$FAKE_ROOT/current"
        fi
        ;;
    range)
        case "$2" in
            *isle) file=old-range ;;
            *notchfolk) file=new-range ;;
        esac
        awk -v k="$3" '$1 == k {
            found = 1
            if ($2 == "range") {
                $1 = ""; sub(/^ /, ""); print
            } else if ($2 == "enum") {
                print "enum"; for (i = 3; i <= NF; i++) print $i
            } else {
                printf "type %s\\n", $2
            }
        } END {exit !found}' "$FAKE_ROOT/$file"
        ;;
    set)
        if [ "\${GSETTINGS_BACKEND:-}" = memory ]; then
            type=$(awk -v k="$3" '$1 == k {print $2}' "$FAKE_ROOT/new")
            value=$4
            case "$type" in
                b) [ "$value" = true ] || [ "$value" = false ] || exit 1 ;;
                i) [[ "$value" =~ ^-?[0-9]+$ ]] || exit 1 ;;
                as) [[ "$value" == *"["*"]"* ]] || exit 1 ;;
            esac
            exit 0
        fi
        printf '%s\\n' "$*" >> "$FAKE_ROOT/sets"
        ;;
esac
`;
    writeFileSync(join(bin, 'gsettings'), gsettings);
    writeFileSync(join(bin, 'dconf'), `#!/usr/bin/env bash
case "$1" in
    dump)
        case "$2" in
            *'/isle/') cat "$FAKE_ROOT/dconf" ;;
            *'/notchfolk/')
                if [ -f "$FAKE_ROOT/target-dconf-fails" ]; then exit 1; fi
                cat "$FAKE_ROOT/target-dconf"
                ;;
        esac
        ;;
    load) cat > "$FAKE_ROOT/load" ;;
esac
`);
    writeFileSync(join(bin, 'systemctl'), '#!/usr/bin/env bash\nexit 1\n');
    writeFileSync(join(bin, 'secret-tool'), '#!/usr/bin/env bash\nexit 0\n');
    for (const name of ['gsettings', 'dconf', 'systemctl', 'secret-tool'])
        chmodSync(join(bin, name), 0o755);
    const args = dryRun ? [script, '--dry-run'] : [script];
    const result = spawnSync('bash', args, {
        encoding: 'utf8',
        env: {
            ...process.env,
            PATH: `${bin}:/usr/bin:/bin`,
            FAKE_ROOT: dir,
            HOME: dir,
            XDG_CONFIG_HOME: join(dir, 'config'),
            XDG_DATA_HOME: join(dir, 'data'),
            XDG_STATE_HOME: join(dir, 'state'),
            XDG_CACHE_HOME: join(dir, 'cache'),
        },
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const read = name => existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8') : '';
    const captured = {output: result.stdout, sets: read('sets'), load: read('load')};
    rmSync(dir, {recursive: true, force: true});
    return captured;
}

test('System migration maps matching defaults and preserves chosen, missing, or different-type targets', () => {
    const {output, sets} = migrate(
        [
            'system-enabled b true',
            'system-cpu b true',
            'system-gpu b false',
            'system-memory b false',
            'system-network b false',
            'system-network-graph b false',
            'system-interval i 5',
            "shortcut-system as ['<Super><Alt>v']",
        ].join('\n'),
        [
            'vitals-cpu b false',
            'vitals-gpu i 0',
            'vitals-network b true',
            'vitals-graphs b true',
            'vitals-sample-seconds i 2',
            'shortcut-vitals as @as []',
        ].join('\n'),
        [
            'vitals-cpu false',
            'vitals-gpu 0',
            'vitals-network true',
            'vitals-graphs true',
            'vitals-sample-seconds 2',
            'shortcut-vitals @as []',
        ].join('\n'),
        [
            'vitals-cpu true',
            'vitals-gpu 0',
            'vitals-network true',
            'vitals-graphs true',
            'vitals-sample-seconds 2',
            'shortcut-vitals @as []',
        ].join('\n'),
    );
    assert.match(output, /system-enabled has no Notchfolk master-key equivalent/);
    assert.match(output, /skip: vitals-cpu is absent, has a different type, or already has a chosen value/);
    assert.match(output, /skip: vitals-gpu is absent, has a different type, or already has a chosen value/);
    assert.match(output, /skip: vitals-memory is absent, has a different type, or already has a chosen value/);
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk vitals-network false/);
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk vitals-graphs false/);
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk vitals-sample-seconds 5/);
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk shortcut-vitals \['<Super><Alt>v'\]/);
    assert.doesNotMatch(output, /would: gsettings set .*vitals-cpu/);
    assert.doesNotMatch(output, /would: gsettings set .*vitals-gpu/);
    assert.doesNotMatch(output, /would: gsettings set .*vitals-memory/);
    assert.equal(sets, '');
});

test('schema detection consumes slow producers without SIGPIPE false negatives', () => {
    const {output} = migrate('system-enabled b true', '', '', '', {schemaDelay: '0.05'});
    assert.match(output, /system-enabled has no Notchfolk master-key equivalent/);
    assert.doesNotMatch(output, /trying dconf instead/);
});

test('raw dconf fallback maps System keys and guards generic keys', () => {
    const defaults = [
        'vitals-cpu true',
        'vitals-memory true',
        'vitals-network true',
        'vitals-graphs true',
        'vitals-sample-seconds 2',
        'shortcut-vitals @as []',
        'other-flag true',
    ].join('\n');
    const types = [
        'vitals-cpu b true',
        'vitals-memory b true',
        'vitals-network b true',
        'vitals-graphs b true',
        'vitals-sample-seconds i 2',
        'shortcut-vitals as @as []',
        'other-flag b true',
    ].join('\n');
    const current = defaults.replace('vitals-memory true', 'vitals-memory false');
    const {output, sets, load} = migrate('', types, current, defaults, {
        bothSchemas: false,
        dryRun: false,
        dconfLines: [
            'system-enabled=true',
            'system-cpu=false',
            'system-memory=true',
            'system-network=false',
            'system-network-graph=false',
            'system-interval=5',
            "shortcut-system=['<Super><Alt>v']",
            'other-flag=false',
        ].join('\n') + '\n',
    });
    assert.match(output, /trying dconf instead/);
    assert.match(output, /system-enabled has no Notchfolk master-key equivalent/);
    assert.match(sets, /set org\.gnome\.shell\.extensions\.notchfolk vitals-cpu false/);
    assert.match(output, /skip: vitals-memory is absent, has a different type, or already has a chosen value/);
    assert.doesNotMatch(sets, /set org\.gnome\.shell\.extensions\.notchfolk vitals-memory/);
    assert.match(sets, /set org\.gnome\.shell\.extensions\.notchfolk vitals-network false/);
    assert.match(sets, /set org\.gnome\.shell\.extensions\.notchfolk vitals-graphs false/);
    assert.match(sets, /set org\.gnome\.shell\.extensions\.notchfolk vitals-sample-seconds 5/);
    assert.match(sets, /set org\.gnome\.shell\.extensions\.notchfolk shortcut-vitals \['<Super><Alt>v'\]/);
    assert.match(sets, /set org\.gnome\.shell\.extensions\.notchfolk other-flag false/);
    assert.equal(load, '');
});

test('raw dconf fallback rejects malformed values before writing them', () => {
    const defaults = [
        'vitals-cpu true',
        'vitals-network true',
        'vitals-sample-seconds 2',
        'shortcut-vitals @as []',
    ].join('\n');
    const types = [
        'vitals-cpu b true',
        'vitals-network b true',
        'vitals-sample-seconds i 2',
        'shortcut-vitals as @as []',
    ].join('\n');
    const {output, sets} = migrate('', types, defaults, defaults, {
        bothSchemas: false,
        dryRun: false,
        dconfLines: [
            'system-cpu=not-a-bool',
            'system-interval=2.5',
            'shortcut-system=not-an-array',
            'system-network=false',
        ].join('\n') + '\n',
    });
    assert.match(output, /skip: system-cpu has no valid b value in dconf/);
    assert.match(output, /skip: system-interval has no valid i value in dconf/);
    assert.match(output, /skip: shortcut-system has no valid as value in dconf/);
    assert.match(sets, /set org\.gnome\.shell\.extensions\.notchfolk vitals-network false/);
    assert.doesNotMatch(sets, /vitals-cpu|vitals-sample-seconds|shortcut-vitals/);
});

test('raw dconf fallback handles a dump larger than a pipe buffer', () => {
    const dconfLines = [
        'system-cpu=false',
        ...Array.from({length: 5000}, (_, index) => `other-key-${index}='${'x'.repeat(40)}'`),
    ].join('\n') + '\n';
    const {output} = migrate('', 'vitals-cpu b true', 'vitals-cpu true', 'vitals-cpu true', {
        bothSchemas: false,
        dconfLines,
    });
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk vitals-cpu false/);
    assert.doesNotMatch(output, /skip: no settings stored/);
});

test('same-name settings retain their values and type guards with the real list format', () => {
    const {output, sets} = migrate(
        [
            'shared-flag b false',
            'shared-count i 7',
            "shared-shortcuts as ['<Super>A', '<Super>B']",
            'old-only b true',
        ].join('\n'),
        [
            'shared-flag b true',
            'shared-count b true',
            'shared-shortcuts as @as []',
        ].join('\n'),
        [
            'shared-flag true',
            'shared-count true',
            'shared-shortcuts @as []',
        ].join('\n'),
        [
            'shared-flag true',
            'shared-count true',
            'shared-shortcuts @as []',
        ].join('\n'),
    );
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk shared-flag false/);
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk shared-shortcuts \['<Super>A', '<Super>B'\]/);
    assert.match(output, /skip: shared-count is b in org\.gnome\.shell\.extensions\.notchfolk/);
    assert.match(output, /skip: old-only is absent in org\.gnome\.shell\.extensions\.notchfolk/);
    assert.doesNotMatch(output, /gsettings set org\.gnome\.shell\.extensions\.notchfolk shared-count/);
    assert.equal(sets, '');
});

test('raw dconf fallback preserves chosen, absent, and invalid generic targets', () => {
    const defaults = [
        'shared-flag true',
        'shared-count true',
        'shared-shortcuts @as []',
        'chosen-flag true',
    ].join('\n');
    const types = [
        'shared-flag b true',
        'shared-count b true',
        'shared-shortcuts as @as []',
        'chosen-flag b true',
    ].join('\n');
    const current = defaults.replace('chosen-flag true', 'chosen-flag false');
    const {output, sets, load} = migrate('', types, current, defaults, {
        bothSchemas: false,
        dryRun: false,
        dconfLines: [
            'shared-flag=false',
            'shared-count=7',
            "shared-shortcuts=['<Super>A']",
            'chosen-flag=true',
            "old-only='kept'",
        ].join('\n') + '\n',
    });
    assert.match(sets, /set org\.gnome\.shell\.extensions\.notchfolk shared-flag false/);
    assert.match(sets, /set org\.gnome\.shell\.extensions\.notchfolk shared-shortcuts \['<Super>A'\]/);
    assert.doesNotMatch(sets, /shared-count|chosen-flag|old-only/);
    assert.match(output, /skip: shared-count has no valid b value in dconf/);
    assert.match(output, /skip: chosen-flag is absent, has a different type, or already has a chosen value/);
    assert.match(output, /skip: old-only is absent in org\.gnome\.shell\.extensions\.notchfolk/);
    assert.equal(load, '');
});

test('schema migration preserves a chosen generic target', () => {
    const {output, sets} = migrate(
        'chosen-flag b false',
        'chosen-flag b true',
        'chosen-flag false',
        'chosen-flag true',
    );
    assert.match(output, /skip: chosen-flag is absent, has a different type, or already has a chosen value/);
    assert.doesNotMatch(output, /gsettings set org\.gnome\.shell\.extensions\.notchfolk chosen-flag/);
    assert.equal(sets, '');
});

test('raw dconf fallback never flattens nested groups into root keys', () => {
    const {output, sets, load} = migrate('', 'shared-flag b true', 'shared-flag true', 'shared-flag true', {
        bothSchemas: false,
        dryRun: false,
        dconfLines: '[nested]\nshared-flag=false\n',
    });
    assert.match(output, /skip: \[nested\] is not a root settings group/);
    assert.match(output, /skip: shared-flag in \[nested\] stays with the old schema/);
    assert.equal(sets, '');
    assert.equal(load, '');
});

test('schema migration preserves an explicit user value equal to the default', () => {
    const {output, sets} = migrate(
        'chosen-flag b false',
        'chosen-flag b true',
        'chosen-flag true',
        'chosen-flag true',
        {targetDconfLines: 'chosen-flag=true\n', dryRun: false},
    );
    assert.match(output, /skip: chosen-flag already has a user value/);
    assert.equal(sets, '');
});

test('raw dconf fallback preserves an explicit user value equal to the default', () => {
    const {output, sets, load} = migrate('', 'chosen-flag b true', 'chosen-flag true', 'chosen-flag true', {
        bothSchemas: false,
        dconfLines: 'chosen-flag=false\n',
        targetDconfLines: 'chosen-flag=true\n',
        dryRun: false,
    });
    assert.match(output, /skip: chosen-flag already has a user value/);
    assert.equal(sets, '');
    assert.equal(load, '');
});

test('migration fails closed when target user values cannot be read', () => {
    const {output, sets} = migrate(
        'chosen-flag b false',
        'chosen-flag b true',
        'chosen-flag true',
        'chosen-flag true',
        {targetDconfFails: true, dryRun: false},
    );
    assert.match(output, /skip: chosen-flag cannot be verified without a readable target dconf snapshot/);
    assert.equal(sets, '');
});

test('real range and enum formats migrate with normalized types', () => {
    const newLines = [
        'vitals-sample-seconds i 2',
        'island-motion-ms i 550',
        "super-v enum 'notchfolk' 'calendar' 'none' 'gnome'",
    ].join('\n');
    const current = [
        'vitals-sample-seconds 2',
        'island-motion-ms 550',
        "super-v 'notchfolk'",
    ].join('\n');
    const {output, sets} = migrate('', newLines, current, current, {
        oldList: [
            'system-interval i 5',
            'island-motion-ms i 250',
            "super-v s 'calendar'",
        ].join('\n'),
        oldRange: [
            'system-interval range i 1 10',
            'island-motion-ms range i 250 1000',
            "super-v enum 'isle' 'calendar' 'none' 'gnome'",
        ].join('\n'),
        newRange: [
            'vitals-sample-seconds range i 1 10',
            'island-motion-ms range i 250 1000',
            "super-v enum 'notchfolk' 'calendar' 'none' 'gnome'",
        ].join('\n'),
    });
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk vitals-sample-seconds 5/);
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk island-motion-ms 250/);
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk super-v 'calendar'/);
    assert.equal(sets, '');
});

test('Isle 1.9.1 Codex card choice migrates only onto the additive default target', () => {
    const schema = readFileSync(resolve(root, 'gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml'), 'utf8');
    assert.match(schema, /<key name="agent-asks-codex" type="b">\s*<default>true<\/default>/);
    const {output, sets} = migrate(
        'agent-asks-codex b false',
        'agent-asks-codex b true',
        'agent-asks-codex true',
        'agent-asks-codex true',
    );
    assert.match(output, /would: gsettings set org\.gnome\.shell\.extensions\.notchfolk agent-asks-codex false/);
    assert.equal(sets, '');

    const chosen = migrate(
        'agent-asks-codex b true',
        'agent-asks-codex b true',
        'agent-asks-codex false',
        'agent-asks-codex true',
    );
    assert.match(chosen.output, /skip: agent-asks-codex is absent, has a different type, or already has a chosen value/);
    assert.doesNotMatch(chosen.output, /gsettings set org\.gnome\.shell\.extensions\.notchfolk agent-asks-codex/);
});
