{
  lib,
  rustPlatform,
  src,
  version,
  pkg-config,
  cmake,
  ninja,
  perl,
  glib,
  gtk4,
  libadwaita,
  vte-gtk4,
  udev,
  dbus,
  wrapGAppsHook4,
  makeWrapper,
  vulkan-headers,
  vulkan-loader,
  shaderc,
  bash,
  curl,
  coreutils,
  gnugrep,
  gnused,
  findutils,
  dconf,
  python3,
  tmux,
  systemd,
  libsecret,
}:
rustPlatform.buildRustPackage {
  pname = "notchfolk";
  inherit version src;

  cargoLock = {
    lockFile = "${src}/Cargo.lock";
  };

  doCheck = false;

  nativeBuildInputs = [
    pkg-config
    cmake
    ninja
    perl
    shaderc
    glib
    makeWrapper
    wrapGAppsHook4
    rustPlatform.bindgenHook
  ];

  buildInputs = [
    gtk4
    libadwaita
    vte-gtk4
    udev
    dbus
    vulkan-headers
    vulkan-loader
  ];

  dontUseCmakeConfigure = true;
  dontWrapGApps = true;
  doInstallCargoBinaries = false;

  buildPhase = ''
    runHook preBuild
    export AWS_LC_SYS_USE_SYSTEM=0
    export AWS_LC_SYS_CMAKE_BUILDER=1
    cargo build --release --locked \
      -p notchfolk-daemon \
      -p notchfolk-shelf \
      -p notchfolk-terminal \
      -p notchfolk-whisper
    runHook postBuild
  '';

  installPhase = ''
    runHook preInstall

    mkdir -p $out/bin
    install -Dm755 -t $out/bin \
      target/release/notchfolkd \
      target/release/notchfolk-shelf \
      target/release/notchfolk-terminal \
      target/release/notchfolk-whisper

    install -Dm755 scripts/setup-voice.sh $out/bin/notchfolk-setup-voice
    install -Dm755 scripts/setup-mcp.sh $out/bin/notchfolk-setup-mcp
    install -Dm755 scripts/notchfolk-mcp $out/bin/notchfolk-mcp
    install -Dm755 scripts/notchfolk-mcp-keygen $out/bin/notchfolk-mcp-keygen
    install -Dm755 scripts/notchfolk-mcp-tunnel $out/bin/notchfolk-mcp-tunnel
    install -Dm755 scripts/notchfolk-charge-limit $out/bin/notchfolk-charge-limit
    install -Dm755 scripts/notchfolk-migrate-from-isle.sh $out/bin/notchfolk-migrate-from-isle

    mkdir -p $out/lib/notchfolk/mcp
    cp -r mcp/. "$out/lib/notchfolk/mcp/"
    install -Dm644 mcp/requirements.txt $out/share/notchfolk/mcp/requirements.txt

    uuid=io.galyarderlabs.notchfolk
    ext=$out/share/gnome-shell/extensions/$uuid
    mkdir -p "$ext"
    cp -r gnome-extension/. "$ext"/
    glib-compile-schemas "$ext/schemas"
    install -Dm644 -t $out/share/gsettings-schemas "$ext"/schemas/*.gschema.xml
    glib-compile-schemas $out/share/gsettings-schemas

    install -Dm644 data/io.galyarderlabs.notchfolk.Terminal.desktop $out/share/applications/io.galyarderlabs.notchfolk.Terminal.desktop
    sed -i "s|Exec=/usr/bin/notchfolk-terminal|Exec=$out/bin/notchfolk-terminal|" \
      $out/share/applications/io.galyarderlabs.notchfolk.Terminal.desktop
    install -Dm644 gnome-extension/icons/notchfolk-terminal-symbolic.svg \
      $out/share/icons/hicolor/scalable/apps/io.galyarderlabs.notchfolk.Terminal.svg

    for f in io.galyarderlabs.notchfolk.Daemon.service io.galyarderlabs.notchfolk.ShelfWindow.service; do
      mkdir -p $out/share/dbus-1/services
      sed -e "s|@BINDIR@|$out/bin|g" \
        -e "s|file://%h/.local/share/doc/notchfolk|file://$out/share/doc/notchfolk|g" \
        data/$f > $out/share/dbus-1/services/$f
    done
    for f in notchfolkd.service notchfolk-mcp.service; do
      mkdir -p $out/lib/systemd/user
      sed -e "s|@BINDIR@|$out/bin|g" \
        -e "s|file://%h/.local/share/doc/notchfolk|file://$out/share/doc/notchfolk|g" \
        data/$f > $out/lib/systemd/user/$f
    done

    install -Dm644 data/fonts/InterVariable.ttf $out/share/fonts/truetype/notchfolk/InterVariable.ttf
    install -Dm644 data/fonts/Inter-LICENSE.txt $out/share/fonts/truetype/notchfolk/Inter-LICENSE.txt
    install -Dm644 -t $out/share/doc/notchfolk README.md CHANGELOG.md LICENSE
    if [ -f NIXOS.md ]; then
      install -Dm644 NIXOS.md $out/share/doc/notchfolk/NIXOS.md;
    fi
    install -Dm644 docs/mcp.md $out/share/doc/notchfolk/mcp.md

    runHook postInstall
  '';

  postFixup = ''
    wrapGApp $out/bin/notchfolk-shelf
    wrapGApp $out/bin/notchfolk-terminal \
      --prefix PATH : ${lib.makeBinPath [tmux]}

    scriptPath=${lib.makeBinPath [bash curl coreutils gnugrep gnused findutils glib dconf python3 systemd]}
    for script in notchfolk-setup-voice notchfolk-setup-mcp notchfolk-mcp notchfolk-mcp-keygen notchfolk-mcp-tunnel; do
      wrapProgram $out/bin/$script --prefix PATH : "$scriptPath"
    done
    wrapProgram $out/bin/notchfolk-migrate-from-isle \
      --prefix PATH : ${lib.makeBinPath [bash coreutils gnugrep gnused findutils glib dconf python3 systemd libsecret]}
  '';

  meta = {
    description = "A living desktop notch and AI companion for GNOME Shell";
    homepage = "https://github.com/galyarderlabs/notchfolk";
    license = lib.licenses.gpl3Plus;
    platforms = [ "x86_64-linux" ];
    mainProgram = "notchfolkd";
  };
}
