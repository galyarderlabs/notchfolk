# Notchfolk on NixOS and Home Manager

Notchfolk ships a flake, a NixOS module, and a Home Manager module for
`x86_64-linux`. The package builds `notchfolkd`, the Shelf and Terminal
helpers, and `notchfolk-whisper`, and installs the GNOME extension, D-Bus
services, user units, Inter, terminal launcher, and MCP integration.

## Build this checkout

```bash
nix flake check
nix build .#notchfolk
```

The `notchfolk` and `default` package outputs both build the current checkout,
not a downloaded release. The result is in `./result`; its commands are under
`result/bin`.

## NixOS with flakes

Add Notchfolk as an input and import its module:

```nix
{
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.11";
    notchfolk = {
      url = "github:galyarderlabs/notchfolk";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = { self, nixpkgs, notchfolk, ... }: {
    nixosConfigurations.myhost = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        notchfolk.nixosModules.default
        ./configuration.nix
      ];
    };
  };
}
```

`notchfolk.nixosModules.notchfolk` is the same module. Enable it in
`configuration.nix`:

```nix
{ ... }: {
  programs.notchfolk = {
    enable = true;
    enableGnomeShellExtension = true;
    settings = {
      island-theme = "crystal";
      split-pills = true;
    };
  };
}
```

Apply it and log out and back in:

```bash
sudo nixos-rebuild switch --flake .#myhost
```

The flake module sets `programs.notchfolk.package` to the package built from
that flake's own checkout. The extension is enabled through the system dconf
database as `io.galyarderlabs.notchfolk`; settings live at
`org/gnome/shell/extensions/notchfolk`. These are system defaults, so a user's
own dconf values still win. No activation script writes to a user session.

## NixOS with a copied module

Copy `nix/module.nix` and `nix/package.nix` into the configuration and import
`nix/module.nix`. A copied module defaults to the pinned Notchfolk 1.8.0
source at full revision `d7a0cd9926e48aafef305d78d4b0349acf37bf9f`, not a
floating branch. Its options are:

| Option | Default | Purpose |
|---|---|---|
| `programs.notchfolk.enable` | `false` | Install and configure Notchfolk |
| `programs.notchfolk.package` | pinned release | Package to install; override with a local build |
| `programs.notchfolk.version` | `"1.8.0"` | Source version |
| `programs.notchfolk.rev` | full commit above | Exact source revision |
| `programs.notchfolk.srcHash` | pinned SRI hash | Hash of the unpacked source |
| `programs.notchfolk.enableGnomeShellExtension` | `true` | Enable the extension in system dconf |
| `programs.notchfolk.settings` | `{}` | System-default Notchfolk settings |

When moving a copied module to another release, change `version`, `rev`, and
`srcHash` together. Compute the new hash from the unpacked archive:

```bash
nix-prefetch-url --unpack https://github.com/galyarderlabs/notchfolk/archive/<full-revision>.tar.gz
nix hash convert --hash-algo sha256 --to sri <base32-hash>
```

## Home Manager

Import `notchfolk.homeManagerModules.default` (or
`notchfolk.homeManagerModules.notchfolk`) and enable the module:

```nix
{ ... }: {
  programs.notchfolk = {
    enable = true;
    settings = {
      island-theme = "crystal";
      split-pills = true;
    };
  };
}
```

Apply the configuration:

```bash
home-manager switch --flake .#myuser
```

The flake module again uses its own checkout. Home Manager installs the
extension link, font, commands, user service, and dconf defaults. It does not
replace the user's list of other enabled extensions. Each configured setting
is written only when that key has no dconf value; existing choices, including
`false`, are preserved on later switches. Enable Notchfolk once, then log out
and back in:

```bash
gnome-extensions enable io.galyarderlabs.notchfolk
```

A copied `nix/home-manager.nix` has the same pinned `version`, `rev`, and
`srcHash` options as the copied NixOS module.

## Updating

For a flake installation, update the input and rebuild:

```bash
nix flake update notchfolk
sudo nixos-rebuild switch --flake .#myhost
# or: home-manager switch --flake .#myuser
```

For a copied module, update `version`, `rev`, and `srcHash` as above, then
rebuild. User settings and data are not reset by either path.

## Optional voice and MCP setup

The package does not download speech models or create a Python environment
during the Nix build. Set them up per user only when needed:

```bash
notchfolk-setup-voice
notchfolk-setup-mcp
```

MCP remains off until its user service is enabled. Any remote tunnel is a
separate explicit user action; installing the package does not open a listener
or create a public URL.

## Removal and recovery

For NixOS, set `programs.notchfolk.enable = false` and rebuild. For Home
Manager, disable the extension first and then set the option to false and
switch:

```bash
gnome-extensions disable io.galyarderlabs.notchfolk
```

Log out and back in after removal. Packages, links, and the user service are
removed declaratively. User data and dconf choices remain; remove them only if
you intentionally want a fresh profile:

```bash
dconf reset -f /org/gnome/shell/extensions/notchfolk/
```

If Notchfolk does not appear, check for a second copy installed by `get.sh`.
A home-folder installation takes precedence over a declarative package. Remove
that copy with `~/.local/bin/notchfolk-uninstall`, then log out and back in.
Do not run both installers at once.
