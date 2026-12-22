{ config, lib, pkgs, ... }:

let
  cfg = config.programs.notchfolk;
  uuid = "io.galyarderlabs.notchfolk";
  share = "${cfg.package}/share";
  writeDefault = key: value:
    let
      path = "/org/gnome/shell/extensions/notchfolk/${key}";
    in ''
      if [ -z "$($DCONF_DBUS_RUN_SESSION ${pkgs.dconf}/bin/dconf read ${lib.escapeShellArg path})" ]; then
        run $DCONF_DBUS_RUN_SESSION ${pkgs.dconf}/bin/dconf write ${lib.escapeShellArg path} ${lib.escapeShellArg (lib.hm.gvariant.mkValue value)};
      fi
    '';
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
      default = "1.8.0";
      description = "Version of the pinned Notchfolk source release.";
    };

    rev = lib.mkOption {
      type = lib.types.str;
      default = "d7a0cd9926e48aafef305d78d4b0349acf37bf9f";
      description = "Full Git revision of the pinned Notchfolk source release.";
    };

    srcHash = lib.mkOption {
      type = lib.types.str;
      default = "sha256-fBMH3zc0BA5EVZl20SH8Cxa1//v85/o03D1TTdJE+BU=";
      description = "SRI hash of the unpacked source at programs.notchfolk.rev.";
    };

    settings = lib.mkOption {
      type = lib.types.attrsOf lib.types.anything;
      default = {};
      description = "Default dconf settings for org/gnome/shell/extensions/notchfolk.";
    };
  };

  config = lib.mkIf cfg.enable {
    home.packages = [ cfg.package ];

    xdg.dataFile = {
      "gnome-shell/extensions/${uuid}".source = "${share}/gnome-shell/extensions/${uuid}";
      "fonts/notchfolk/InterVariable.ttf".source = "${share}/fonts/truetype/notchfolk/InterVariable.ttf";
    };

    systemd.user.services.notchfolkd = {
      Unit = {
        Description = "Notchfolk background service";
        PartOf = [ "graphical-session.target" ];
        After = [ "graphical-session.target" ];
        StartLimitIntervalSec = 0;
      };
      Service = {
        Type = "dbus";
        BusName = "io.galyarderlabs.notchfolk.Daemon";
        ExecStart = "${cfg.package}/bin/notchfolkd";
        Restart = "on-failure";
        RestartSec = 2;
        RestartSteps = 8;
        RestartMaxDelaySec = 60;
        Environment = "MALLOC_ARENA_MAX=2";
        TimerSlackNSec = "50ms";
      };
      Install.WantedBy = [ "graphical-session.target" ];
    };

    home.activation.notchfolkSettings = lib.hm.dag.entryAfter [ "installPackages" ] ''
      if [[ -v DBUS_SESSION_BUS_ADDRESS ]]; then
        export DCONF_DBUS_RUN_SESSION=""
      else
        export DCONF_DBUS_RUN_SESSION="${pkgs.dbus}/bin/dbus-run-session --dbus-daemon=${pkgs.dbus}/bin/dbus-daemon"
      fi
      ${lib.concatStringsSep "\n" (lib.mapAttrsToList writeDefault cfg.settings)}
      unset DCONF_DBUS_RUN_SESSION
    '';
  };
}
