{ config, lib, pkgs, ... }:

let
  cfg = config.programs.notchfolk;
  uuid = "io.galyarderlabs.notchfolk";
  releasedNotchfolk = pkgs.callPackage ./package.nix {
    src = pkgs.fetchFromGitHub {
      owner = "galyarderlabs";
      repo = "notchfolk";
      rev = cfg.rev;
      hash = cfg.srcHash;
    };
    version = cfg.version;
  };
in
{
  options.programs.notchfolk = {
    enable = lib.mkEnableOption "Notchfolk, a living desktop notch and AI companion for GNOME";

    package = lib.mkOption {
      type = lib.types.package;
      default = releasedNotchfolk;
      defaultText = lib.literalExpression ''
        pkgs.callPackage ./package.nix {
          src = pkgs.fetchFromGitHub {
            owner = "galyarderlabs";
            repo = "notchfolk";
            rev = cfg.rev;
            hash = cfg.srcHash;
          };
          version = cfg.version;
        }
      '';
      description = ''
        The Notchfolk package to install. The flake module replaces this default
        with the package built from its own checkout.
      '';
    };

    version = lib.mkOption {
      type = lib.types.str;
      default = "1.9.0";
      description = "Version of the pinned Notchfolk source release.";
    };

    rev = lib.mkOption {
      type = lib.types.str;
      default = "3e20143833fe3c038da3ab80e4c5c7217107e804";
      description = "Full Git revision of the pinned Notchfolk source release.";
    };

    srcHash = lib.mkOption {
      type = lib.types.str;
      default = "sha256-smzQ05nT5EzOWcJSad5rVZbazFSgtr/0Jvo41XC0UDs=";
      description = "SRI hash of the unpacked source at programs.notchfolk.rev.";
    };

    enableGnomeShellExtension = lib.mkOption {
      type = lib.types.bool;
      default = true;
      description = "Enable the GNOME Shell extension in the system dconf database.";
    };

    settings = lib.mkOption {
      type = lib.types.attrsOf lib.types.anything;
      default = {};
      description = ''
        Default dconf settings for org/gnome/shell/extensions/notchfolk.
        A user's own values still win over these system defaults.
      '';
    };
  };

  config = lib.mkIf cfg.enable {
    environment.systemPackages = [ cfg.package ];
    services.dbus.packages = [ cfg.package ];
    systemd.packages = [ cfg.package ];
    fonts.packages = [ cfg.package ];

    programs.dconf = {
      enable = true;
      profiles.user.databases = [
        {
          settings =
            lib.optionalAttrs cfg.enableGnomeShellExtension {
              "org/gnome/shell".enabled-extensions = [ uuid ];
            }
            // lib.optionalAttrs (cfg.settings != { }) {
              "org/gnome/shell/extensions/notchfolk" = cfg.settings;
            };
        }
      ];
    };
  };
}
