# Unified GNOME Desktop Implementation Plan

**Goal** — Notchfolk menyediakan pengalaman Logo Menu, GlideDock dan Control Center yang dipakai sekarang lewat satu ekstensi GNOME.

**Architecture** — Pertahankan UUID `io.galyarderlabs.notchfolk`. `TopBar` menangani tata letak dan jam. `BarItems` menangani menu logo dan aplikasi aktif. Satu dock dan satu Control Center diinisialisasi dari lifecycle Notchfolk, dengan satu jalur buka Control Center dari panel, island dan shortcut.

**Tech stack** — GJS, GNOME Shell 46–51, GSettings, GTK4/libadwaita, Node test runner.

## Patokan implementasi

Desktop yang lagi dipakai jadi pembanding untuk tampilan dan perilaku. Ganti bagian bawaan Notchfolk yang berbeda ketika ekstensi lama dilepas. Pertahankan launcher, favorit GNOME, pengelolaan panel, dan fungsi lain yang sudah cocok. Custom icon di tahap ini berlaku untuk tombol Logo Menu.

## Implementasi profil desktop

Instalasi baru langsung menyalakan Logo Menu, nama app di kiri, ikon app di kanan, Dock, dan Control Center. Dock dan Control Center ikut paket dengan ukuran, gerakan dock, kaca dan urutan panel dari setup pembanding. Pengaturannya ada di bagian Logo Menu, Dock, dan Control Center. Profil bawaan menggunakan ikon tema GNOME. Instalasi yang sudah mengimpor profil memakai salinan lokalnya dan tetap menyimpan pilihan ikon serta tema pribadi. Ikon app aktif ditempatkan di kanan sebelum baterai.

Notchfolk mengimpor salinan privat GlideDock v3 dan Control Center v10 yang terpasang, termasuk source patch, aset dan schema aslinya. Pengaturan disalin ke path milik Notchfolk. Salinan privat dimuat oleh lifecycle Notchfolk dan tetap bisa berjalan setelah folder ekstensi sumber dilepas. Repo menyimpan importer dan integrasi panel. Aset dari instalasi pengguna tetap di data lokal.

Aksi **Switch to imported desktop** melepas Control Center lama sebelum GlideDock lama, lalu menyalakan kedua profil. Jika startup gagal, Notchfolk mengembalikan status ekstensi dan switch sebelumnya. Tombol app aktif memakai implementasi top bar Notchfolk, jadi profil Control Center tidak membuat tombol kedua.

## Baseline yang harus cocok

Di `main` pada `22106135`, `controller.js` sudah membuat `BarItems` dan `Dock`. Dock memakai GNOME Dash dengan aturan magnifikasi dan auto-hide milik Notchfolk. Control Center di `main` masih lewat `QuickSettingsLink` ke menu bawaan GNOME. Branch `origin/vibe/control-center-page` pada `7736494b` punya prototipe halaman island. `docs/mac-like-plan.md` mencatat pendekatan itu. Target desktop ini memakai popover dari kanan, sesuai setup aktif, dan memakai ulang logika prototipe bila cocok.

| Referensi aktif di GNOME 51.2 | Hal yang harus dibawa |
| --- | --- |
| `logomenu@aryan_k` 25.2 (45) | Logo kiri, item menu sesuai pengaturan saat ini, Activities tetap tersedia, tombol 28 px, pilihan ikon kustom, dan propagasi event untuk interaksi yang tidak ditangani tombol. |
| `glidedock@bquangthien25.github.io` v3 lokal | Ikon 50 px, jarak 7 px, padding 7 px, radius 35 px, magnifikasi maksimal 1,35×, intellihide, tampilan di Overview, scroll untuk berpindah jendela, urut ulang favorit, dan fan view untuk stacks. Tombol Show Apps dan pemasangan lewat drop mati sesuai setup aktif. |
| `macos-control-center@keyunge.dev` v10 lokal | Indikator Control Center, Wi-Fi, Bluetooth, baterai dan Spotlight di kanan. Pertahankan layout, toggle tambahan, jam 24 jam di kanan, menu jendela app aktif, kaca dock tanpa halo hitam, serta perbaikan crash saat backend transfer file ditutup. |

Ketiga sumber terpasang ada di `~/.local/share/gnome-shell/extensions/<UUID>/`. Bandingkan GlideDock dengan commit `609ef45` di [repo GlideDock](https://github.com/bquangthien25-hub/GlideDock/tree/609ef45), dan Logo Menu dengan [paket resmi 25.2 (45)](https://extensions.gnome.org/review/75631). Untuk Control Center, pakai salinan v10 terpasang dan `~/projects/macos-cc-patches/macos-cc-local.patch` sebagai referensi. Fix transfer file ada di diff `controlCenterPanel.js.bak-airdrop` terhadap `controlCenterPanel.js`. Fork Control Center yang bisa diakses punya metadata v14 dan perilaku tambahan, jadi v10 terpasang yang menentukan hasil pembanding.

## 1. Rekam setup pembanding

- [ ] Simpan salinan ketiga folder ekstensi di luar tree rilis beserta hash source. Simpan screenshot panel kiri dan kanan, Control Center tertutup/terbuka, Spotlight, serta rekaman dock saat diam, pointer bergerak, pindah jendela, buka stack dan intellihide.
- [ ] Ekspor konfigurasi nyata dengan `dconf dump /org/gnome/shell/extensions/Logo-menu/`, `dconf dump /org/gnome/shell/extensions/glidedock/`, dan `dconf dump /org/gnome/shell/extensions/macos-control-center/`. Catat urutan dari `gnome-extensions list --enabled` dan favorit dari `gsettings get org.gnome.shell favorite-apps`. Snapshot lokal menyimpan path dan preferensi pengguna, jadi taruh di luar repo.
- [ ] Catat konfigurasi Control Center yang perlu ikut. Layout aktif mengadopsi GSConnect, Night Light, Dark Style, Caffeine, Airplane Mode dan Do Not Disturb. Timer serta Calculator disembunyikan. AirDrop memakai backend eksternal yang tersedia. Periksa header lisensi source dan lisensi aset sebelum memindahkan kode atau ikon. Gunakan ikon Notchfolk atau ikon sistem untuk aset dengan izin redistribusi yang belum jelas.

## 2. Satukan panel kiri dan custom icon

**File** — `gnome-extension/src/barItems.js`, `gnome-extension/src/shell.js`, `gnome-extension/prefs.js`, `gnome-extension/stylesheet.css`, schema Notchfolk.

- [ ] Pakai pengaturan `top-bar-menu`, `top-bar-app` dan `top-bar-window` yang sudah ada. Lengkapi menu kiri dari `logomenu@aryan_k/extension.js` dan menu app aktif dari patch Control Center. Pertahankan aksi yang terlihat pada baseline, urutan jendela, aktivasi jendela, Close Window dan Quit. Isi menu jendela sebelum dibuka. Pastikan klik logo, Activities dan Global Menu bisa dipakai bersebelahan.
- [ ] Tambah preferensi ikon logo dengan pilih file, preview, ukuran dan reset. Render lewat `Gio.FileIcon` ketika file valid, lalu gunakan ikon bawaan jika file hilang atau gagal dibaca. Impor path lama dan status aktifnya secara terpisah. Pada setup ini, path GLabs sudah tersimpan dan opsi custom icon masih mati. Tambahkan perubahan ikon saat sesi berjalan.
- [ ] Uji klik kiri/kanan sesuai baseline, buka menu dua kali, ganti app aktif saat ada beberapa jendela, hapus file ikon pilihan, dan ulangi disable/enable. Cek satu tombol logo, satu menu app aktif, serta Activities kembali ke keadaan sebelumnya setelah fitur dimatikan. Pakai `tests/extension/barItems.test.js` dan `tests/extension/clockOptions.test.js` untuk regresi.

## 3. Bawa perilaku GlideDock ke dock Notchfolk

**File** — `gnome-extension/src/dock.js`, `gnome-extension/src/dockRules.js`, `gnome-extension/src/glass.js`, `gnome-extension/prefs.js`, `gnome-extension/stylesheet.css`, schema Notchfolk.

- [ ] Cocokkan fitur Dash yang sudah dipakai dengan `lib/dock.js`, `lib/appModel.js`, `lib/magnifier.js` dan `lib/places.js` dari GlideDock terpasang. Pakai favorit GNOME yang sama. Bawa perilaku yang kurang pada launcher, running indicators, drag untuk urut ulang, label, scroll, stacks, Overview dan intellihide. Jalur render dock yang dipilih harus memiliki satu actor dock dan satu pengatur visibility.
- [ ] Masukkan patch magnifikasi lokal. Hitung pertumbuhan sisi kiri dan kanan dari posisi pointer dan gunakan sisi yang lebih besar untuk mengembangkan backdrop secara simetris. Ukur kaca dari bounds setelah transform, gambar ulang setelah alokasi berubah, dan cocokkan radius serta bayangan dengan referensi. Pakai dock actor yang memang dimiliki Notchfolk sebagai sumber geometri.
- [ ] Uji pointer masuk dari kedua ujung, drag sambil magnifikasi aktif, dock muncul di Overview, pindah jendela lewat scroll, buka stack, intellihide saat jendela menutupi dock, fullscreen, monitor berubah dan scaling. Verifikasi ukuran dan efek terhadap rekaman baseline. Tambah regresi hitungan backdrop di `tests/extension/dockRules.test.js` dan jalankan `tests/extension/dock.test.js`.

## 4. Satukan Control Center, Spotlight dan panel kanan

**File** — modul baru `gnome-extension/src/controlCenter.js` dan `gnome-extension/src/spotlight.js`; integrasi di `src/controller.js`, `src/quickSettings.js`, `src/shell.js`, `src/menuGlass.js`, `src/compat.js`, Preferences dan schema Notchfolk. Seluruh path `src/` pada bagian ini berada di `gnome-extension/`.

- [ ] Port popover dan indikator dari Control Center v10. Pakai `TopBar` untuk posisi dan jam 24 jam. Pertahankan posisi indikator dan buka popover dari indikator kanan. Hubungkan entry point island dan shortcut melalui `QuickSettingsLink`, dengan Quick Settings GNOME sebagai fallback saat fitur dimatikan. Audit menu yang sedang terbuka ketika pindah entry point dan kembalikan sumber menu dengan benar saat ditutup.
- [ ] Hubungkan konektivitas, baterai, media, volume, brightness, Focus/DND, AirDrop, screen recording, appearance dan layout yang bisa diedit. Pakai backend Shell/Notchfolk yang sudah tersedia. Gunakan aturan kepemilikan DND di `focusMode.js` agar kontrol manual dan sesi timer bisa berjalan berdampingan. Untuk AirDrop, pertahankan penundaan pembacaan status app satu idle cycle ketika app berhenti, dan batalkan callback saat modul dibongkar. Tampilkan kontrol opsional sesuai layanan yang tersedia.
- [ ] Hubungkan Spotlight dari tombol dan shortcut yang dipakai. Cocokkan pencarian dan peluncuran app dengan baseline. Untuk hasil clipboard, gunakan data Shelf milik Notchfolk. Saat tombol, shortcut atau pilihan fitur berubah, pastikan hanya satu handler yang aktif.
- [ ] Pulihkan aktor toggle GNOME dan pihak ketiga ke parent dan posisi semula saat panel dibongkar. Uji toggle yang tersedia dan tidak tersedia, perubahan layout, perubahan volume dari luar panel, program transfer keluar saat panel terbuka, lock/unlock, enable/disable berulang dan shortcut. Pakai `tests/extension/quickSettings.test.js`, `tests/extension/shellSurfaces.test.js` dan `tests/extension/schemaKeys.test.js` untuk regresi.

## 5. Impor pengaturan dan pindah ke satu ekstensi

**File** — modul baru `gnome-extension/src/desktopMigration.js`, `gnome-extension/prefs.js`, schema Notchfolk dan `docs/usage.md`.

- [ ] Sediakan satu aksi **Impor pengaturan desktop** dari Preferences. Baca skema lokal dari folder sumber bila skema tidak terdaftar secara global. Impor tiap nilai hanya ke pengaturan tujuan yang belum dipilih pengguna. Pertahankan favorit GNOME pada key bersama. Preview atau laporkan nilai yang tidak bisa dipetakan, termasuk toggle yang providernya tidak tersedia. Impor ulang harus menghasilkan konfigurasi yang sama tanpa menduplikasi tile.
- [ ] Saat ekstensi lama masih aktif, fitur pengganti yang berkonflik menunggu sampai pemilik lama dilepas. Terapkan perpindahan dalam satu sesi uji, simpan status aktif awal, impor pengaturan, lalu nonaktifkan tiga UUID sumber. Ketiganya tetap terpasang agar rollback bisa mengaktifkan ulang konfigurasi semula. GSConnect, Caffeine dan Global Menu punya fungsi sendiri dan tetap bisa dipakai pada konfigurasi yang bergantung padanya.
- [ ] Jalankan `npm run lint -- gnome-extension`, `glib-compile-schemas --strict --dry-run gnome-extension/schemas` dan `node --test tests/extension/*.test.js`. Targetnya semua lulus. Jalankan GNOME Shell dalam sesi uji sesuai `CONTRIBUTING.md`, uji penuh di 51.2 dan uji lifecycle pada versi tertua yang didukung, GNOME 46. Verifikasi paket hasil build membawa schema serta aset yang diperlukan.
- [ ] Lulus jika tiga UUID sumber nonaktif dan seluruh permukaan pengganti berfungsi dalam Notchfolk, hasil panel dan dock cocok dengan rekaman baseline, custom icon bertahan setelah login ulang, dan tidak ada indikator, jam, menu, shortcut atau dock ganda. Jalankan rollback sekali untuk memastikan ketiga ekstensi lama bisa aktif kembali dengan setting semula.
