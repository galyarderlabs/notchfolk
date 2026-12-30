# Judgement the Systems

Rencana pengembangan Notchfolk berdasarkan tinjauan kode dan dokumentasi
[`main` pada a8870b32](https://github.com/galyarderlabs/notchfolk/commit/a8870b32f340a5901d8b3d705703126bd30f67a0).
Nomor versi di bawah adalah usulan urutan kerja. Semua kotak menandai
pekerjaan yang masih perlu dilakukan atau diverifikasi.

## Keputusan utama

Prioritaskan pengalaman pengguna dari login pertama sampai pindah komputer.
Pengguna baru langsung mendapat desktop yang berfungsi. Pengguna lama bisa
mencoba tampilan lain, membatalkannya, lalu membawa pengaturan mereka ke
perangkat lain tanpa ikut menyalin isi pribadi.

| Tahap usulan | Hasil yang ingin dicapai | Bukti untuk menutup tahap |
| --- | --- | --- |
| 1.13 | Desktop bawaan rapi di laptop dan PC, data pribadi terlindungi saat presentasi | Tangkapan layar, uji berbagi layar, dan pengukuran performa |
| 1.14 | Pengguna bisa memilih, menyimpan, dan memulihkan tampilan | Uji instalasi baru, pembaruan, pembatalan, dan pemulihan di mesin kedua |
| 1.15 | Profil aktivitas, Spotlight, dan Dock bekerja bersama | Uji perpindahan profil, pencarian luring, dan navigasi jendela |
| 2.0 | Pengalaman konsisten di versi GNOME yang didukung | Matriks kompatibilitas, hasil uji paket rilis, serta perbandingan dengan demo web |

**Mulai dari JS-01 dan JS-03.** Rekam kondisi awal agar perubahan tampilan
bisa dibandingkan dan tutup risiko terlihatnya isi catatan saat berbagi layar.
Prioritas fitur baru berikutnya adalah preset dan pengaturan awal (JS-06 dan
JS-07). Eksperimen tampilan perangkat dan tata letak jendela bisa menyusul.

## 1.13 · Desktop bawaan dan privasi

### JS-01 · Buat acuan visual sebelum mengubah tampilan

[CI](../.github/workflows/ci.yml) sudah memasang paket dan menjalankan
[GNOME Shell tanpa layar fisik](../scripts/ci/smoke-test.sh). Shell bisa
berhasil berjalan meski gambar perangkat gepeng atau ikon keluar dari Dock.

- [ ] Ambil tangkapan layar paket pada akun bersih sebelum menyentuh Settings.
  Rekam desktop saat diam, island terbuka, Control Center, galeri widget,
  serta About This System untuk laptop dan PC. Tandai simulasi perangkat.
- [ ] Uji GNOME 46 dan 51 pada 1280 × 720 dan 1920 × 1080. Sertakan skala
  pecahan di perangkat yang mendukungnya. Simpan versi Shell, skala, tema,
  resolusi, dan revisi paket bersama hasil.
- [ ] Periksa posisi asisten di tengah, ruang jam dan tanggal saat keduanya
  disembunyikan, island di atas widget, serta seluruh ikon di dalam Dock.
  Saat karaoke, uji lirik panjang lalu pendek dengan timer di pill terpisah.
  Abaikan area dinamis seperti detik jam saat membandingkan gambar.

### JS-02 · Pertahankan lima widget Crystal

[Susunan awal](usage.md#desktop-widgets) menempatkan Calendar dan Weather
di atas Clock dan Battery & Devices, dengan Notes selebar dua kolom di bawah.
[Battery & Devices](../gnome-extension/src/desktopWidgets/essentials.js)
sudah memakai pembacaan perangkat Bluetooth jika baterai utama tidak tersedia.

- [ ] Pertahankan kelima kartu sebagai bawaan. Jika PC dipastikan tidak punya
  baterai dan tidak ada perangkat yang melaporkan daya, tawarkan penggantian
  Battery dengan System Vitals di galeri. Gunakan pilihan yang sama di JS-07.
- [ ] Bedakan data yang masih dimuat dari perangkat yang tidak tersedia.
  Sambung dan putuskan headset, lalu mulai ulang layanan daya. Kartu tidak
  boleh berganti sendiri, berpindah sel, atau menampilkan persentase rekaan.
- [ ] Uji pembaruan dengan tata letak kustom dan dengan widget dimatikan.
  Keduanya harus bertahan setelah login ulang dan perubahan monitor utama.

### JS-03 · Lindungi konten saat berbagi layar

[Pemantau privasi](../gnome-extension/src/privacy.js) sudah mendeteksi berbagi
dan perekaman layar. Widget Notes saat ini membaca teks langsung dari pengaturan.

- [ ] Gunakan sinyal yang sama untuk menyamarkan isi Notes, judul pengingat,
  detail agenda, dan pratinjau notifikasi. Sediakan sakelar manual sebelum
  presentasi. Pertahankan ukuran kartu dan indikator privasi.
- [ ] Uji saat editor catatan sudah terbuka, saat dua sesi berbagi bertumpuk,
  dan setelah kunci layar. Pastikan rekaman uji tidak memuat teks contoh
  pribadi. Pulihkan isi setelah sesi terakhir selesai dan mode manual mati.

### JS-04 · Sempurnakan About This System

[Dialog saat ini](../gnome-extension/src/aboutSystem.js) memakai PNG laptop
dan desktop dengan rasio asli. Nama model diutamakan, lalu nama komputer
jika model kosong. Pertahankan tombol tutup merah dan akses lewat Escape.

- [ ] Uji nama model yang valid, kode model yang sulit dikenali, PC rakitan,
  dan mesin virtual. Gunakan nama komputer untuk model generik atau kode
  yang tidak informatif. Jangan tampilkan nama pengguna sebagai nama mesin.
- [ ] Tambahkan GPU, kapasitas penyimpanan sistem, dan resolusi layar bila
  tersedia. Uji nama panjang dan data yang hilang pada layar kecil.
  Sediakan salinan spesifikasi tanpa hostname, nomor seri, maupun jalur berkas.
- [ ] Coba wallpaper aktif di dalam bingkai layar perangkat. Pertahankan
  layar biru sebagai cadangan. Verifikasi rasio, posisi kamera, transparansi,
  dan animasi buka-tutup dengan pengaturan gerakan terbatas.

### JS-05 · Ukur biaya desktop dan cek demo

- [ ] Perbarui [pengukuran performa](how-it-works.md#resource-usage) yang
  masih memakai 1.0.0 untuk Shell dan daemon. Bandingkan GNOME polos, bawaan
  lima widget Crystal, dan widget nonaktif pada mesin yang sama. Catat CPU
  dan memori selama lima menit diam dan setelah 20 kali buka-tutup island.
- [ ] Lengkapi [uji layar demo](../tests/site/demoScreen.test.js) dengan
  perbandingan visual desktop dan ponsel. Periksa wallpaper, lima kartu,
  urutan lapisan, Pill dan Notch, serta halaman yang berubah di rilis itu.
  Catat perbedaan data simulasi yang disengaja di PR terkait.

## 1.14 · Pengaturan awal, preset, dan pemulihan

Kerjakan model preset lebih dahulu. Pengaturan awal, impor, dan profil
aktivitas perlu menggunakan aturan penerapan serta pembatalan yang sama.

### JS-06 · Preset desktop dan cadangan lokal

- [ ] Tentukan daftar pengaturan yang boleh disimpan beserta versi formatnya.
  Cakup bentuk island, material, tema terang dan gelap, pointer, ikon,
  wallpaper, bar, Dock, Control Center, dan posisi widget.
- [ ] Sediakan simpan, pratinjau perubahan, terapkan, batalkan, ekspor, dan
  impor. Kecualikan token, kredensial, isi catatan, riwayat chat, clipboard,
  dan berkas pribadi. Tampilkan aset atau monitor yang hilang sebelum impor.
- [ ] Ekspor di laptop lalu impor di PC satu monitor. Pastikan semua kartu
  terjangkau. Uji berkas rusak, versi yang belum didukung, dan kegagalan
  di tengah penerapan. Pengaturan sebelumnya harus tetap bisa dipakai.

### JS-07 · Pengaturan pertama yang bisa dilewati

- [ ] Tawarkan pratinjau bentuk island, material, wallpaper, widget, dan
  pilihan asisten setelah login pertama. **Lewati** mempertahankan bawaan.
  Pengguna bisa membukanya kembali dari Settings.
- [ ] Uji pemasangan baru tanpa internet dan pembaruan akun lama. Pembaruan
  tidak memunculkan panduan kembali atau mengubah pilihan yang sudah disimpan.
  Asisten daring hanya tersambung setelah pengguna memilihnya.

## 1.15 · Aktivitas dan navigasi

- [ ] **JS-08 · Profil aktivitas.** Gunakan preset untuk Work, Gaming,
  Meeting, dan Personal. Ikuti [perilaku Focus](../gnome-extension/src/focusMode.js)
  saat memulihkan Do Not Disturb. Uji perpindahan Work → Meeting → Personal
  dengan perubahan manual di tengah sesi. Pilihan manual harus bertahan.
- [ ] **JS-09 · Spotlight.** [Pencarian GNOME](../gnome-extension/desktop/control-center/spotlight.js)
  sudah bisa memberi hasil Calculator. Uji dengan dan tanpa penyedia itu.
  Isi kekurangan untuk hitungan, satuan, dan zona waktu secara luring tanpa
  hasil ganda. Kurs daring perlu persetujuan dan waktu pembaruan yang terlihat.
- [ ] **JS-10 · Dock.** Tambahkan pratinjau jendela pada
  [pengelompokan aplikasi yang ada](../gnome-extension/desktop/dock/lib/appActions.js).
  Uji satu dan tiga jendela, navigasi keyboard, serta jendela yang ditutup
  saat pratinjau terbuka. Hormati mode privasi dan perilaku klik yang dipilih.

## 2.0 · Integrasi dan kesiapan rilis

- [ ] **JS-11 · Menu dan kontrol.** Uji [Global Menu](usage.md#top-bar-dock-and-control-center)
  pada GNOME 48 ke atas dengan dan tanpa daemon menu aplikasi. Pastikan
  perpindahan fokus tidak meninggalkan menu aplikasi sebelumnya. Uji
  [Edit Controls](../gnome-extension/desktop/control-center/controlCenterPanel.js)
  yang sudah mendukung geser dan ubah ukuran. Cabut perangkat, login ulang,
  lalu periksa urutan kontrol dan ruang kosong.
- [ ] **JS-12 · Eksperimen opsional.** Uji pilihan tata letak jendela saat
  menyeret ke tepi layar dan jadwal wallpaper. Lanjutkan bila keduanya bisa
  dinonaktifkan tanpa mengganggu penataan jendela GNOME, pilihan wallpaper
  manual, atau jadwal terang dan gelap.
- [ ] **JS-13 · Kompatibilitas.** Catat lulus, gagal, atau belum diuji untuk
  GNOME 46–51. Cakup instalasi bersih, pembaruan, penghapusan, monitor ganda,
  navigasi keyboard, dan skala campuran. Lampirkan bukti dari paket rilis
  dan tandai pengujian yang masih membutuhkan perangkat fisik.

## Pemeliharaan lintas versi

- [ ] Tangani [migrasi waktu daemon #119](https://github.com/galyarderlabs/notchfolk/issues/119)
  secara terpisah. Uji kalender, pengingat berulang, tengah malam, dan perubahan
  zona waktu sebelum melepas pengecualian terkait dari [deny.toml](../deny.toml).
- [ ] Untuk setiap perubahan perilaku, perbarui [spesifikasi](product-spec.md)
  dan [panduan penggunaan](usage.md) sesuai perubahan, lalu sertakan hasil
  uji dan cara mengembalikan pengaturan di PR implementasi.
