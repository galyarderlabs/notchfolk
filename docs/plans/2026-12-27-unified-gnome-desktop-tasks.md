# Task list penyatuan desktop Notchfolk

Ikuti [rencana utama](2026-12-27-unified-gnome-desktop.md). Setiap task selesai setelah kolom **Cek lulus** terpenuhi. Jalankan pengujian GNOME di sesi uji. Setting desktop aktif baru disentuh saat cutover. Ukur hasil terhadap setup yang dipakai sekarang dan gunakan perilaku bawaan Notchfolk yang sudah cocok.

## Baseline

| Task | Pekerjaan | Cek lulus |
| --- | --- | --- |
| [ ] **01. Bekukan referensi** | Hash source terpasang, ekspor dconf dan favorit GNOME, catat urutan extension, simpan screenshot panel dan rekaman dock ke luar repo. Pakai UUID dan perintah di rencana utama. | Bisa mengulang perbandingan pakai snapshot yang sama. Patch Control Center, fix transfer file dan patch magnifier kelihatan di diff sumber. |
| [ ] **02. Petakan fitur dan lisensi** | Cocokkan source ketiga ekstensi terpasang dengan `gnome-extension/src/{barItems,dock,quickSettings,shell}.js`. Catat aksi yang sudah ada, aksi yang perlu dipindah, dan izin setiap aset yang akan dibawa. | Setiap perilaku yang direkam di task 01 punya task pemilik. Setiap source atau aset yang akan disalin punya referensi dan notice. |

## Panel kiri

| Task | Pekerjaan | Cek lulus |
| --- | --- | --- |
| [ ] **03. Logo Menu** *(kode awal masuk, smoke test GNOME 51.2 lulus)* | Lengkapi `gnome-extension/src/barItems.js` dan `gnome-extension/stylesheet.css` dengan item menu dan aturan event dari Logo Menu 25.2 terpasang. Pakai `top-bar-menu`. | Item dan aksi yang terlihat sama dengan referensi. Klik, keyboard, Activities dan Global Menu bekerja. Disable membuang tombol serta memulihkan posisi Activities bila dipindah. |
| [ ] **04. Custom icon logo** *(kode awal masuk, smoke test GNOME 51.2 lulus)* | Tambah preset SVG, pilih file, preview, ukuran dan reset di `gnome-extension/prefs.js`. Simpan path dan status pilihan di schema Notchfolk, render pada `src/barItems.js`. | Preset SVG lama bisa dipilih dan disimpan lokal. PNG GLabs dan SVG custom bisa dipilih, berubah saat sesi berjalan, bertahan setelah login, dan kembali ke ikon bawaan ketika file hilang. |
| [ ] **05. Menu app aktif** *(kode masuk, smoke test GNOME 51.2 lulus)* | Bawa daftar jendela, Close Window dan Quit dari patch Control Center ke `gnome-extension/src/barItems.js`. Isi menu sebelum dibuka. | Ganti fokus antara dua app, klik kiri/kanan dan pilih jendela. Label, target aksi dan urutan di kanan sebelum baterai cocok dengan referensi. |

Smoke test task 03–04 memakai sesi GNOME 51.2 terisolasi. Menu muncul dan terbuka, ikon file terpasang, ikon yang hilang jatuh ke ikon tema, dan tombol bisa dimatikan serta diaktifkan kembali. Cek visual dengan tema dan urutan ekstensi desktop harian masih diperlukan. Impor ikon lama menunggu task migrasi.

## Dock

GlideDock v3 dimuat dari profil lokal yang dibuat dari instalasi pengguna. Dengan itu source magnifier, launcher, stacks dan logika visibility ikut dibawa sesuai baseline berikut patch lokalnya. Smoke test GNOME 51.2 sudah membuka dock dengan kaca dan menutupnya kembali tanpa aplikasi dock kedua. Cek perilaku pointer, monitor dan visual di desktop harian masih terbuka.

| Task | Pekerjaan | Cek lulus |
| --- | --- | --- |
| [ ] **06. Launcher dan running apps** | Di `gnome-extension/src/dock.js`, cocokkan pin, urut ulang favorit, running indicators, context menu dan scroll antarjendela dengan `lib/appModel.js` dan `lib/dock.js` GlideDock. Pakai daftar favorit GNOME. | Pin dan urutan bertahan setelah reload. Klik dan scroll memilih jendela yang tepat. Hanya satu dock yang mengelola aktor dan input ketika fitur aktif. |
| [ ] **07. Places dan stacks** | Bawa item places serta fan view dari modul GlideDock terkait ke lifecycle dock. | Stack membuka, menutup dan membuka item yang benar. Disable saat stack terbuka membersihkan popup dan aktor. |
| [ ] **08. Intellihide dan Overview** | Cocokkan kebijakan visibility di `gnome-extension/src/dockRules.js` dan pemanggilnya di `src/dock.js`. Jalankan `tests/extension/dockRules.test.js`. | Reveal, hide, Overview, fullscreen dan drag mengikuti baseline. Strut dilepas saat dock dimatikan. |
| [ ] **09. Magnifikasi dan kaca** | Pindahkan hitungan backdrop simetris ke `gnome-extension/src/dockRules.js`. Dock memberi bounds setelah transform ke efek kaca di `src/glass.js`. Sambungkan ukuran, jarak, radius, padding dan intensitas ke Preferences. | Ikon tetap mengikuti pointer; backdrop mengembang tanpa terpotong atau halo hitam. Cocokkan rekaman kiri dan kanan, scaling dan monitor kedua. |

## Panel kanan

Control Center v10 dan Spotlight dimuat dari profil lokal. Smoke test GNOME 51.2 sudah membuka popover lewat Notchfolk, memanggil tombol Spotlight, lalu memulihkan Quick Settings GNOME saat profil dimatikan. Tile, pengaturan tampilan dan fix transfer file berasal dari salinan lokal. Uji manual setiap kontrol dan versi GNOME yang lebih lama masih terbuka.

| Task | Pekerjaan | Cek lulus |
| --- | --- | --- |
| [ ] **10. Popover dan entry point** | Tambah `gnome-extension/src/controlCenter.js` mengikuti layout v10 lokal. Hubungkan ke lifecycle melalui `src/controller.js` dan router buka/tutup di `src/quickSettings.js`. | Tombol kanan, island, dan shortcut mengarah ke popover yang sama. Saat fitur dimatikan, Quick Settings GNOME bisa dibuka lagi. |
| [ ] **11. Indikator dan jam** | Masukkan indikator Control Center, Wi-Fi, Bluetooth, baterai dan Spotlight ke panel kanan dan atur jam 24 jam lewat `gnome-extension/src/shell.js`. | Bandingkan posisi dan jarak dengan snapshot. Cek Wi-Fi berubah, charger dicabut, dan panel sempit. Satu jam berfungsi tanpa slot kosong. |
| [ ] **12. Konektivitas, media dan slider** | Hubungkan Wi-Fi, Bluetooth, baterai, media, volume dan brightness di `gnome-extension/src/controlCenter.js`. Taruh percabangan GNOME 46–51 di `src/compat.js` bila perlu. | Kontrol mengubah state sistem dan mencerminkan perubahan dari luar popover. Brightness atau adapter yang absen tidak membuat panel gagal dibuka. |
| [ ] **13. Focus, appearance, recording dan transfer** | Bawa kontrol v10 terkait. Koordinasikan DND dengan `gnome-extension/src/focusMode.js`. Bawa fix AirDrop dari diff backup lokal dan kelola callback melalui lifecycle popover. | DND manual dan pomodoro saling menghormati. Appearance dan recording bekerja. Keluar dari LocalSend/Blip saat panel terbuka tidak menjatuhkan Shell. |
| [ ] **14. Layout tile dan toggle tambahan** | Tambah editor di Control Center/Preferences sesuai baseline. Pulihkan posisi toggle yang diambil dari GNOME atau provider ketika panel ditutup permanen atau fitur dinonaktifkan. | Layout bertahan setelah reload. Toggle yang sedang tidak tersedia bisa muncul kembali di slotnya saat provider aktif. Timer dan Calculator bisa disembunyikan seperti baseline. |
| [ ] **15. Spotlight** | Tambah `gnome-extension/src/spotlight.js`, sambungkan indikator dan shortcut. Pakai data Shelf untuk clipboard. | Cari dan buka app, tutup via Escape, uji shortcut berulang dan cek keyboard focus dikembalikan. Bandingkan hasil inti dengan Spotlight terpasang. |

## Impor dan cutover

Impor ke path GSettings terpisah, perpindahan dari kedua ekstensi asal, dan reaktivasi kembali keduanya sudah diuji di sesi GNOME 51.2 terpisah. Ekstensi Control Center lama masih bisa mencatat peringatan actor disposal saat dibongkar. Rilis di workspace ini menargetkan snapshot lokal v3 dan v10.

| Task | Pekerjaan | Cek lulus |
| --- | --- | --- |
| [ ] **16. Impor pengaturan** | Tambah `gnome-extension/src/desktopMigration.js`, aksi di `gnome-extension/prefs.js` dan petunjuk di `docs/usage.md`. Petakan schema lama ke pengaturan Notchfolk, lalu laporkan nilai yang tidak bisa dipetakan. | Jalankan dengan semua schema sumber, satu schema hilang dan impor ulang. Path GLabs ikut tersimpan dengan status mati seperti sumber. Preferensi Notchfolk yang sudah dipilih tetap dihormati. |
| [ ] **17. Cegah konflik dan cek paket** | Cek UUID lama yang aktif saat modul pengganti dimulai dan saat status berubah. Jalankan lint, schema compile, tes Node dan uji GNOME sesuai rencana utama. | Modul melepas atau mengambil alih permukaan yang relevan tanpa duplikasi. Paket memuat schema dan aset. Skenario GNOME 51.2 lulus dan lifecycle terverifikasi di GNOME 46. |
| [ ] **18. Cutover dan rollback** | Di sesi uji, impor pengaturan lalu nonaktifkan tiga ekstensi sumber. Cek parity desktop, logout/login ulang, dan uji kembali konfigurasi lama. Terapkan ke sesi utama pada tahap cutover. | Notchfolk menyediakan semua permukaan pengganti dengan tiga UUID sumber nonaktif. Rollback mengembalikan setup lama dengan preferensi yang sama. |

Task 01–02 mendahului pekerjaan fitur. Panel kiri, dock dan panel kanan punya checkpoint sendiri. Task 16–18 menutup integrasi setelah ketiganya lulus. Untuk review, gabungkan perubahan berurutan per permukaan agar satu masalah bisa dilacak dan dibalik tanpa membongkar seluruh port.
