# Judgement the Systems

Rencana pengembangan Notchfolk berdasarkan tinjauan kode dan dokumentasi
[`main` pada a8870b32](https://github.com/galyarderlabs/notchfolk/commit/a8870b32f340a5901d8b3d705703126bd30f67a0).
Nomor versi di bawah adalah usulan urutan kerja. Fokus saat ini adalah
JS-05: performa, ukuran paket, dan kualitas kode. JS-06 sampai JS-13
tetap tercatat sebagai backlog fitur. Pemeliharaan lintas versi dicatat
terpisah.

## Status JS-01 sampai JS-05

| Item | Status | Bukti |
| --- | --- | --- |
| JS-01 · Acuan visual | Acuan pengujian awal tercatat. Matriks visual lintas versi GNOME dan skala belum lengkap. | [PR #235](https://github.com/galyarderlabs/notchfolk/pull/235), [#237](https://github.com/galyarderlabs/notchfolk/pull/237), dan [#241](https://github.com/galyarderlabs/notchfolk/pull/241) |
| JS-02 · Editor widget | Sudah digabung ke `main`. Galeri bisa digeser dan diubah ukurannya, menyimpan posisi dan ukuran per monitor, serta punya halaman Settings sendiri. | [PR #242](https://github.com/galyarderlabs/notchfolk/pull/242) dan [#243](https://github.com/galyarderlabs/notchfolk/pull/243) |
| JS-03 · Privasi presentasi | Implementasi masuk lewat PR #245. Perekaman GNOME, Photos, draf Notes, dan sesi berbagi bertumpuk sudah diuji. Kunci dan buka layar belum diuji. | [PR #245](https://github.com/galyarderlabs/notchfolk/pull/245) |
| JS-04 · About This System | Sudah digabung ke `main`. Dialog menambahkan informasi grafis dan penyimpanan sistem jika tersedia, serta merapikan versi dan teks panjang. | [Commit implementasi `95c8e6d7`](https://github.com/galyarderlabs/notchfolk/commit/95c8e6d785b7c7651b88848f473d84dd3e36b371) dan [commit merge `fb4fad46`](https://github.com/galyarderlabs/notchfolk/commit/fb4fad46883fe78adbddf9ab754c8045a337d4c5) |
| JS-05 · Performa, kualitas kode, dan ukuran | Optimasi galeri, deduplikasi aset, dan perbaikan audit sudah masuk `main`. Pengujian lanjutan desktop, pembersihan editor dalam kondisi khusus, dan pelaporan ukuran paket masih terbuka. | [PR #246](https://github.com/galyarderlabs/notchfolk/pull/246), [#253](https://github.com/galyarderlabs/notchfolk/pull/253), dan [#255](https://github.com/galyarderlabs/notchfolk/pull/255)–[#257](https://github.com/galyarderlabs/notchfolk/pull/257) |

## Status setelah PR #235, #241 dan #242

PR ini sudah mengubah ukuran pilihan kartu, memperbarui tampilan Reminders,
Water, Calories dan Prayer Times, serta memungkinkan setiap kartu Photos
memakai gambar sendiri. Widget lama yang ukurannya dihapus dialihkan ke ukuran
yang masih tersedia. Kartu Notes sudah memakai kolom multiline bersudut 12 px.
Pada GNOME 51.2, 11 varian kartu diperiksa memakai data simulasi. PR #235
telah digabung ke `main` pada commit `54bb6d52`.

Galeri dibuka di tengah dan dapat digeser lewat judul. Pointer virtual berhasil
menyeret Calendar ke tepi kanan, menyimpan, dan membuka ulang posisi tersebut.
Pemilih foto GTK diuji dengan dua kartu dan dua gambar berbeda. Pembatalan
penggantian serta pemulihan setelah memulai ulang Shell juga berhasil.

### Hasil pengujian sebelum PR #242

Pengujian memakai kode widget `main` pada commit `54bb6d52` di GNOME Shell
51.2, Fedora 45, Wayland headless, monitor virtual 1440 × 900 dan skala 1.
Kode widget dipasang di atas instalasi uji v1.12.4. Ini menguji kode hasil
merge, belum menguji instalasi paket rilis baru secara menyeluruh.

| Pengujian | Hasil |
| --- | --- |
| Galeri dan Dock bawah, kiri, kanan | Lulus pada 1280 × 720, 1440 × 900 dan 1920 × 1080. Pada tiap ukuran, enam kombinasi posisi dan intellihide aktif atau mati tidak menghasilkan irisan galeri dan Dock. |
| Tepi kanan dan penyimpanan (simulasi) | Lulus pada enam kombinasi Dock dengan satu kartu Calendar. Jalur perhitungan drop dan Done dipanggil dari sesi Shell. Simulasi ini tidak melakukan drag mouse. |
| Notes | Lulus untuk teks empat baris, Save, Cancel, sudut 12 px dan indikator fokus saat mengetik. Panjang maksimum, keyboard, dan tema lain masih perlu diuji. |
| Grid dan Photos | 11 tes Node lulus, termasuk migrasi layout, posisi tepi kanan, sumber foto berbeda dan folder dengan foto rusak. |
| Drag pointer | Tes terpisah dari simulasi di atas; lulus di 1440 × 900 dengan Dock bawah. Galeri berpindah 70 px ke kanan dan bawah. Calendar diseret dengan pointer ke tepi kanan, disimpan, dan posisinya tetap setelah editor dibuka ulang. |
| Pemilih foto asli | Lulus dengan portal GTK di sesi Wayland. Dua file dipilih untuk dua kartu, klik kanan lalu Escape mempertahankan foto, dan kedua foto tampil lagi setelah Shell dimulai ulang. Backend dipilih khusus untuk tes karena Nautilus tidak tersedia. |
| Kartu dan Dock sebelum PR #242 | Gagal di 1366 × 768 saat intellihide aktif. Kartu bertumpuk dengan Dock pada posisi bawah, kiri dan kanan. Enam posisi diuji dengan memilih sel yang berdekatan dengan Dock melalui jalur editor. |
| Multimonitor dan skala campuran | Belum diuji. |

Pada tes kartu dan Dock 1366 × 768, Dock bawah memakai area
`[580, 691, 206, 77]` dan Calendar `[603, 584, 160, 160]`. Keduanya
beririsan 160 × 53 px. Dock kiri dan kanan masing-masing beririsan dengan
kartu seluas 6.039 px². Pada ketiga posisi itu, overlap yang sama tidak
muncul ketika intellihide dimatikan dan Dock mencadangkan area kerja.

### Perbaikan dan verifikasi PR #242

PR [#242](https://github.com/galyarderlabs/notchfolk/pull/242) sudah digabung
ke `main`. Penempatan kartu dan editor memperhitungkan area Dock bawaan;
kartu ditata ulang menjauhi Dock sambil mempertahankan posisi yang tersimpan.
Pada GNOME Shell 51.2, 1366 × 768, intellihide aktif, perbaikan diuji untuk
Dock bawah, kiri, dan kanan. Ini adalah pengujian setelah hasil gagal di atas,
bukan pengujian ulang seluruh matriks.

Photos mempertahankan thumbnail yang sudah dimuat saat kembali dari Overview,
dan seluruh permukaan kartu dipotong mengikuti sudut membulat. Keduanya
diperiksa dalam satu siklus Overview. Sebanyak 844 tes extension lulus.
Pengujian multi-monitor, skala campuran, dan konfigurasi lain masih diperlukan.

## Keputusan utama

Prioritaskan pengalaman pengguna dari login pertama sampai pindah komputer.
Pengguna baru langsung mendapat desktop yang berfungsi. Pengguna lama bisa
mencoba tampilan lain, membatalkannya, lalu membawa pengaturan mereka ke
perangkat lain tanpa ikut menyalin isi pribadi.

| Tahap usulan | Hasil yang ingin dicapai | Bukti untuk menutup tahap |
| --- | --- | --- |
| 1.13 | Galeri bebas dari Dock, pengaturan widget mudah ditemukan, presentasi aman | Uji posisi, privasi, performa, kualitas kode, dan ukuran paket |
| 1.14 | Pengguna bisa memilih, menyimpan, dan memulihkan tampilan | Uji instalasi baru, pembaruan, pembatalan, dan pemulihan di mesin kedua |
| 1.15 | Profil aktivitas, Spotlight, dan Dock bekerja bersama | Uji perpindahan profil, pencarian luring, dan navigasi jendela |
| 2.0 | Pengalaman konsisten di versi GNOME yang didukung | Matriks kompatibilitas, hasil uji paket rilis, serta perbandingan dengan demo web |

**Prioritaskan JS-05.** Lanjutkan pengukuran respons galeri, ukur ukuran
unduhan dan instalasi secara terpisah, dan periksa pembersihan sumber
daya editor. Bandingkan perubahan pada mesin dan skenario yang sama.
Saat kembali ke backlog fitur, model preset di JS-06 menjadi dasar
pengaturan pertama, pemulihan, dan profil aktivitas.

## 1.13 · Catatan implementasi dan pengujian

Bagian ini menyimpan pengukuran, usulan awal, dan skenario verifikasi untuk
JS-01 sampai JS-05. Lihat tabel status di atas untuk hasil yang sudah tercatat.

### JS-01 · Buat acuan visual sebelum mengubah tampilan

[CI](../.github/workflows/ci.yml) sudah memasang paket dan menjalankan
[GNOME Shell tanpa layar fisik](../scripts/ci/smoke-test.sh). Shell bisa
berhasil berjalan meski gambar perangkat gepeng atau ikon keluar dari Dock.

- Ambil tangkapan layar paket pada akun bersih sebelum menyentuh Settings.
  Rekam desktop saat diam, island terbuka, Control Center, galeri widget,
  serta About This System untuk laptop dan PC. Tandai simulasi perangkat.
- Uji GNOME 46 dan 51 pada 1280 × 720 dan 1920 × 1080. Sertakan skala
  pecahan di perangkat yang mendukungnya. Simpan versi Shell, skala, tema,
  resolusi, dan revisi paket bersama hasil.
- Periksa posisi asisten di tengah, ruang jam dan tanggal saat keduanya
  disembunyikan, island di atas widget, serta seluruh ikon di dalam Dock.
  Saat karaoke, uji lirik panjang lalu pendek dengan timer di pill terpisah.
  Abaikan area dinamis seperti detik jam saat membandingkan gambar.

### JS-02 · Pisahkan galeri, pengaturan, dan tata letak widget

**Kondisi galeri setelah PR #242.** [Editor](../gnome-extension/src/desktopWidgets/editor.js)
menampilkan panel modal di tengah area kerja. Saat intellihide aktif,
[Dock](../gnome-extension/desktop/dock/lib/dock.js) tidak mencadangkan ruang
di area kerja. PR #242 memperhitungkan area Dock untuk kartu; posisi aman
pada monitor, skala, dan kondisi lain masih perlu diuji.

**Terukur di v1.12.4.** Pada GNOME 51.2 dengan layar 1440 × 900 dan
intellihide aktif, galeri berukuran 876 × 320 mulai di (282, 570).
Dock yang terlihat berukuran 206 × 69 mulai di (617, 823). Batas bawah
galeri berada di y = 890. Keduanya bertumpuk **206 × 67 piksel**. Pada versi
PR, galeri berada di y = 310–630 dan Dock di y = 823–892 pada pengujian yang
sama. Gunakan kasus ini sebagai uji regresi pertama.

#### Jendela Edit Desktop Widgets

PR #243 melanjutkan panel di Shell dengan kontrol ubah ukuran dan penyimpanan
posisi serta ukuran per monitor. Daftar di bawah mencatat rancangan awal
dan skenario pengujian tambahan.

Panel galeri di Shell bisa digeser lewat bilah judul dan diubah ukurannya
lewat kontrol di sudut kanan bawah. Saat pertama dibuka, panel berada di
tengah area aman pada monitor aktif. Pada pembukaan berikutnya, panel
mengembalikan ukuran dan posisi yang tersimpan dalam batas area yang tersedia.

| Bagian | Isi dan perilaku |
| --- | --- |
| Bilah judul | Judul, pilihan monitor bila ada lebih dari satu, serta **Cancel** dan **Done** yang selalu terlihat |
| Sisi kiri | Pencarian, All Widgets, dan daftar kategori. Pada lebar sempit gunakan pemilih kategori |
| Bagian utama | Kisi pratinjau yang menyesuaikan lebar dan bisa digulir vertikal. Klik untuk menambah atau seret ke desktop |
| Kartu terpilih | Tampilkan ukuran yang didukung, pindah monitor, dan hapus di dekat pilihan. Sembunyikan aksi ini saat tidak ada kartu terpilih |

- Uji prototipe jendela GTK 4 di Wayland. Pastikan Shell bisa menerima
  drop dan tetap mengelola grid desktop tanpa berebut fokus dengan jendela.
  Jika compositor membatasi posisi jendela atau drop lintas proses, uji panel
  mengambang yang bisa digeser di Shell sebelum menentukan implementasi.
- Hitung batas aman per monitor dari area kerja dan posisi Dock saat
  tampil. Sisakan jarak usulan 16 piksel logis. Hindari pengurangan ganda
  saat Dock sudah mencadangkan ruang. Batasi posisi sesudah pindah monitor,
  perubahan skala, atau penggantian sisi Dock.
- Saat kartu diseret, singkirkan galeri sementara dan pulihkan setelah
  drop atau batal. Pertahankan pencarian, pilihan, posisi gulir, dan draf.
  Membuka editor lagi memfokuskan sesi yang sama. **Done** menyimpan sekali,
  **Cancel**, Escape, dan tutup jendela membatalkan draf.
- Uji Dock bawah, kiri, kanan, dan nonaktif dengan intellihide aktif
  maupun nonaktif. Di 1280 × 720, 1440 × 900, dan dua monitor berskala
  berbeda, ukur irisan galeri dengan Dock saat tampil. Targetnya 0 piksel
  persegi. Seluruh aksi harus terjangkau lewat keyboard dan tanpa drag.

#### Halaman Desktop Widgets di Settings

[Desktop Widgets](../gnome-extension/prefs.js) punya halaman Settings sendiri
dengan tautan dari **Bar & Dock**. Tombol **Edit Layout…** membuka galeri dan
pintasan dapat diubah secara terpisah.

| Bagian usulan | Isi |
| --- | --- |
| Utama | **Show Desktop Widgets**, ringkasan jumlah kartu dan monitor, tombol **Edit Layout…** |
| Tampilan | Satu pilihan visual Crystal, Color, atau Monochrome dengan pratinjau kecil |
| Konten | Sumber Photos dan status berkas. Tampilkan saat Photos dipakai atau dikonfigurasi |
| Pintasan | **Open Widget Editor** dengan kombinasi tombol yang bisa diubah |
| Tata letak | **Restore Default Layout** untuk lima kartu bawaan dan **Clear Layout** untuk mengosongkan desktop |

- **Selesai.** Sediakan halaman khusus dengan tautan dari Bar & Dock. Arahkan
  tombol edit, menu desktop, dan Super+Shift+W ke editor yang sama.
  Saat widget dimatikan, jelaskan cara mengaktifkan kembali dan pertahankan
  tata letak. Klik Photos tanpa sumber membuka pemilih foto secara langsung.
- **Selesai.** Petakan tiga pilihan tampilan ke pengaturan material dan monokrom
  yang sudah ada.
- Uji pembukaan Settings dengan pengaturan tampilan dari versi sebelumnya.
- **Selesai.** Pisahkan kedua tindakan tata letak dengan konfirmasi. Restore membaca
  bawaan dari [skema](../gnome-extension/schemas/org.gnome.shell.extensions.notchfolk.gschema.xml);
  Clear menyimpan daftar kosong. Kedua tindakan mempertahankan teks Notes
  dan pengaturan sumber foto lama.

#### Editor Notes dan kolom teks panjang

Klik Notes pada instalasi baru v1.12.4 membuka dialog **Desktop Note**.
Pada GNOME 51.2 di layar 1440 × 900, kolom teks berukuran 300 × 160 piksel
dan berbentuk kapsul, baik saat kosong maupun saat berisi empat baris.
Baris pertama dan terakhir hampir menyentuh lengkungan kiri.

[Editor Notes](../gnome-extension/src/desktopWidgets/manager.js) mengaktifkan
mode beberapa baris pada `St.Entry`. [Gaya lokal](../gnome-extension/stylesheet.css)
sekarang memberikan sudut 12 px pada area gulir, sehingga radius besar yang
sebelumnya diwarisi dari tema tidak lagi membentuk kapsul.

- **Selesai.** Beri kolom Notes radius 12 piksel dan jarak dalam 12 piksel.
  Teks dan kursor dimulai dari kiri atas. Garis fokus terlihat saat mengetik.
  Gaya ini khusus editor Notes.
- Uji garis fokus saat menggulir dan periksa kolom teks panjang lain.
- Uji catatan kosong, satu baris, empat baris, teks panjang tanpa spasi,
  serta batas 4.096 karakter. Enter menambah baris. **Save** menyimpan dan
  memperbarui kartu. Escape dan **Cancel** mempertahankan catatan lama.
  Pastikan perubahan dari sesi lain tidak tertimpa.
- Bandingkan tangkapan layar sebelum dan sesudah pada tema terang,
  gelap, dan tema standar GNOME dengan teks diperbesar. Pastikan teks dan
  kursor tetap terlihat saat mencapai baris terakhir. Periksa kolom teks
  panjang lain yang dibuka dari widget untuk masalah serupa.

#### Pertahankan lima widget Crystal

[Susunan awal](usage.md#desktop-widgets) menempatkan Calendar dan Weather
di atas Clock dan Battery & Devices, dengan Notes selebar dua kolom di bawah.
[Battery & Devices](../gnome-extension/src/desktopWidgets/essentials.js)
sudah memakai pembacaan perangkat Bluetooth jika baterai utama tidak tersedia.

- Pertahankan kelima kartu sebagai bawaan. Jika PC dipastikan tidak punya
  baterai dan tidak ada perangkat yang melaporkan daya, tawarkan penggantian
  Battery dengan System Vitals di galeri. Gunakan pilihan yang sama di JS-07.
- Bedakan data yang masih dimuat dari perangkat yang tidak tersedia.
  Sambung dan putuskan headset, lalu mulai ulang layanan daya. Kartu tidak
  boleh berganti sendiri, berpindah sel, atau menampilkan persentase rekaan.
- Uji pembaruan dengan tata letak kustom dan dengan widget dimatikan.
  Keduanya harus bertahan setelah login ulang dan perubahan monitor utama.

### JS-03 · Lindungi konten saat berbagi layar

[Pemantau privasi](../gnome-extension/src/privacy.js) menyamarkan Photos,
Notes, pengingat, agenda, dan pratinjau notifikasi saat layar dibagikan atau
direkam. Sakelar **Presentation privacy** tersedia di **Settings → Alerts**.

PR #245 menguji perekaman GNOME, Photos, editor Notes yang terbuka, dan
pemulihan konten setelah dua sesi berbagi simulasi berakhir di GNOME 51.2.
Skenario kunci dan buka layar masih perlu diuji.

### JS-04 · Sempurnakan About This System

[Dialog sebelum perluasan spesifikasi](../gnome-extension/src/aboutSystem.js) memakai PNG laptop
dan desktop dengan rasio asli. Rancangan awal di bawah mencatat fallback nama,
skenario uji, dan eksperimen visual untuk dialog.

- Uji nama model yang valid, kode model yang sulit dikenali, PC rakitan,
  dan mesin virtual. Gunakan nama komputer untuk model generik atau kode
  yang tidak informatif. Jangan tampilkan nama pengguna sebagai nama mesin.
- Tambahkan GPU, kapasitas penyimpanan sistem, dan resolusi layar bila
  tersedia. Uji nama panjang dan data yang hilang pada layar kecil.
  Sediakan salinan spesifikasi tanpa hostname, nomor seri, maupun jalur berkas.
- Coba wallpaper aktif di dalam bingkai layar perangkat. Pertahankan
  layar biru sebagai cadangan. Verifikasi rasio, posisi kamera, transparansi,
  dan animasi buka-tutup dengan pengaturan gerakan terbatas.

### JS-05 · Nilai performa, kualitas kode, dan ukuran rilis

PR [#246](https://github.com/galyarderlabs/notchfolk/pull/246) sudah masuk
`main`. Perubahan ini memakai ulang pratinjau dan kartu editor serta
memisahkan aturan galeri agar bisa diuji tanpa GNOME. Sebanyak 849 tes
extension lulus setelah PR #245 dan #246 digabung.

Cakupan JS-05 juga meliputi performa desktop saat diam dan saat dipakai,
pembersihan timer dan langganan saat editor ditutup, peninjauan modul
Settings, Control Center, dan island, serta ukuran unduhan dan instalasi.
Catatan di bawah memuat acuan pengukuran dan verifikasi yang masih diperlukan.

#### Pekerjaan tersisa

- **Performa desktop.** Lengkapi uji login, waktu tampil island, dan frame
  terlambat pada sesi GNOME dengan GPU. Ulangi pengukuran CPU dan RAM dengan
  GNOME polos, widget aktif, dan widget nonaktif pada mesin yang sama.
  Periksa jam analog saat tertutup jendela, di Overview, dan saat layar
  terkunci. Perbarui hasil di panduan teknis.
- **Kualitas kode.** Ulangi uji pembersihan editor saat kunci layar,
  pelepasan monitor, dan penonaktifan ekstensi. Tinjau perhitungan batas
  dan pemisahan Settings widget seperti dicatat di bagian kualitas kode.
  Prioritaskan perbaikan yang punya masalah terukur atau risiko regresi
  yang jelas.
- **Ukuran paket.** Ukur DEB dan AUR, catat waktu instalasi, dan tambahkan
  laporan ukuran yang bisa dibandingkan antarversi. Paket Whisper
  terpisah tetap usulan eksperimen.

#### Tindak lanjut audit PR #255

[PR #255](https://github.com/galyarderlabs/notchfolk/pull/255) sudah digabung
ke `main` pada commit `1276fcecd`. Settings router membaca status lewat
D-Bus asinkron dengan batas waktu. Perubahan pengaturan yang datang saat
permintaan berjalan memicu pembacaan ulang. Kalender memakai ulang sel
ketika status hari berubah, dialog About membersihkan efek blur ketika
ditutup, dan island melepas handler kapasitas Shelf. Daemon membaca
ruang disk dengan `statvfs` dan membatasi pembacaan log tugas.

Sebanyak 859 tes extension lulus pada gabungan PR dan `main`. Uji balasan
router di GJS dan uji sel kalender serta penutupan dialog About di GNOME
51.2 headless lulus. Nilai ruang disk cocok dengan `df -B1 /` di mesin uji.
Smoke test GNOME, CodeQL, dan job Rust pada commit yang ditinjau lulus.
Satu job Rust duplikat masih memasang dependensi saat merge.

#### Tindak lanjut audit PR #256

[PR #256](https://github.com/galyarderlabs/notchfolk/pull/256) sudah masuk
`main` pada commit `eb46c4357`. Perubahan ini melepas langganan dari Settings
suara dan tampilan island, membatasi waktu tunggu
cek ruang disk saat berbagi file, dan menyelaraskan daftar tool MCP dengan
izin baca token. Perubahan pembersihan ini mencakup island dan Settings
suara. Uji pembersihan editor widget dalam kondisi khusus dicatat terpisah.

Penyimpanan atomik memakai file sementara khusus untuk setiap penulisan
agar dua penulis tidak berbagi file yang sama. Jika tulis, sinkronisasi,
atau penggantian nama gagal, penulis menghapus file sementaranya dan
mengembalikan galat asli. Uji regresi memaksa dua kegagalan penggantian nama.
Sebelum perbaikan, dua file sementara tertinggal. Sesudah perbaikan, tidak
ada file sementara yang tertinggal dan simpanan yang sudah antre tetap
dapat ditulis.

Suite daemon lulus dengan 545 tes dan 9 tes diabaikan sesuai konfigurasi
bawaan. Pengujian lokal memakai zona waktu UTC, sama seperti runner CI.
Clippy daemon lulus dengan peringatan dianggap galat. Semua 36 pemeriksaan
CI PR lulus sebelum merge.

#### Tindak lanjut audit PR #257

[PR #257](https://github.com/galyarderlabs/notchfolk/pull/257) masuk ke
`main` pada commit `c96b13b0e`. Perubahan ini mengurangi pembaruan
tampilan yang berulang di island dan Settings. Demo web melepas
timer pemantau jawaban suara dan membuat pratinjau Shelf setelah kapasitas
diperiksa. Daemon memakai ulang mekanisme penulisan atomik untuk cache
cover, termasuk pembersihan file sementara jika penulisan gagal.
Parser kalender menolak penutup `END` yang tidak punya pembuka.
Dependensi `zbus` diperbarui dari 6.10.0 ke 6.12.0 untuk menangani
[RUSTSEC-2026-0752](https://rustsec.org/advisories/RUSTSEC-2026-0752.html)
tanpa menaikkan versi minimum Rust 1.89.

Pengujian lokal mencatat 546 tes daemon dan 859 tes extension lulus.
Clippy daemon, typecheck serta tes demo situs, dan uji callback pratinjau
Settings di GTK juga lulus. Pemeriksaan Rust, advisory, CodeQL,
build paket, dan satu rangkaian lengkap smoke test GNOME di CI lulus
sebelum merge.

#### Posisi pil utama saat Split pills aktif

Pil utama tetap di tengah monitor, dengan kapsul aktivitas di kanannya.
Posisi konten dan backdrop kaca mengikuti geometri yang sama selama
perubahan lebar. Top bar menyisakan ruang sampai ujung kapsul.

Uji regresi mereproduksi pergeseran 18 piksel ke kiri saat satu kapsul
muncul. Sesudah perbaikan, kasus nol, satu, dan dua kapsul lulus. Seluruh
860 tes extension dan ESLint juga lulus.

Di GNOME Shell 51.2 Wayland headless, daemon NotchFolk aktif, tema Glass,
dan dua monitor virtual 1280 × 720 serta 1024 × 768, pil utama terukur di
tengah masing-masing monitor saat kapsul timer Focus muncul. Selisih
posisi konten terhadap tengah monitor kurang dari 0,5 piksel. Uji juga
memastikan kapsul tetap di kanan setelah island dibuka lalu ditutup,
Split pills bisa dimatikan saat timer berjalan dan dinyalakan lagi tanpa
animasi, serta kapsul hilang saat timer berhenti.

#### Pengukuran sebelum dan sesudah PR #245 dan #246

Pengujian membandingkan `61ec99d32` (sebelum kedua PR) dengan `0d0be4d0f`
(sesudah keduanya) di GNOME Shell 51.2, CachyOS, Wayland headless,
satu monitor virtual 1440 × 900, dan profil baru. Daemon Notchfolk tidak
berjalan saat mengukur respons galeri dan pada putaran idle pertama.

| Respons galeri sampai frame berikutnya digambar | Sebelum | Sesudah |
| --- | ---: | ---: |
| Pencarian, median / p95 | 64,0 / 83,8 ms | 30,0 / 47,5 ms |
| Buka ulang, median / p95 | 78,7 / 101,9 ms | 86,1 / 101,6 ms |
| Buka pertama, satu sampel | 514,8 ms | 556,6 ms |

Setiap revisi diuji dalam satu sesi dengan 30 sampel buka ulang dan
pencarian. Pengujian memasukkan kueri `a` lewat kolom pencarian dan
mengukur sampai Shell menggambar frame berikutnya. Median pencarian turun
53% pada skenario ini. Buka pertama dan median buka ulang lebih lambat pada
sesi sesudah merge. Pengukuran ini belum cukup untuk memisahkan pengaruh
masing-masing PR ataupun memastikan regresi waktu buka.

Untuk pengujian saat diam, monitor virtual disetel ke 60 Hz dan lima
widget bawaan terlihat, dengan Overview dan editor tertutup. Setiap sesi
Shell baru dibiarkan stabil selama tujuh detik setelah halaman selesai
dibuat. CPU dan RSS proses GNOME Shell dibaca dari `/proc` sekali per detik
selama 20 detik. CPU dilaporkan sebagai persentase dari satu inti dan RSS
sebagai median per sesi dalam MiB, termasuk halaman memori bersama.

| Sesi | CPU GNOME Shell | RSS GNOME Shell |
| --- | ---: | ---: |
| Sebelum, ulangan 1 | 9,05% | 412,2 MiB |
| Sesudah, ulangan 1 | 8,40% | 417,3 MiB |
| Sesudah, ulangan 2 | 7,65% | 407,0 MiB |
| Sebelum, ulangan 2 | 8,45% | 408,3 MiB |

Rata-rata CPU dari dua sesi turun dari 8,75% ke 8,02% pada mesin uji ini.
Rata-rata median RSS naik dari 410,3 ke 412,2 MiB, tetapi selisihnya lebih
kecil dari variasi antarulangan. Empat sesi pendek ini belum cukup untuk
menetapkan batas performa rilis atau menyimpulkan perubahan RAM yang konsisten.

#### Pengukuran saat diam dengan daemon aktif

Pengujian diulang dua kali per revisi dengan kondisi tampilan dan durasi
sampel yang sama, memakai biner `notchfolkd` 1.14.1 yang sama untuk kedua
revisi. GNOME Shell dan daemon berjalan pada bus D-Bus sesi uji dengan
direktori data baru. Koneksi extension ke daemon diperiksa sebelum sampel
diambil. CPU dan RSS kedua proses diukur secara bersamaan.

| Sesi | CPU Shell | RSS Shell | CPU daemon | RSS daemon |
| --- | ---: | ---: | ---: | ---: |
| Sebelum, ulangan 1 | 8,35% | 415,2 MiB | 0,35% | 14,4 MiB |
| Sesudah, ulangan 1 | 9,25% | 409,6 MiB | 0,35% | 14,5 MiB |
| Sesudah, ulangan 2 | 8,10% | 414,2 MiB | 0,10% | 14,2 MiB |
| Sebelum, ulangan 2 | 8,95% | 404,5 MiB | 0,35% | 14,4 MiB |

Rata-rata CPU Shell hampir sama, 8,65% sebelum dan 8,67% sesudah.
Rata-rata median RSS Shell bergerak dari 409,8 ke 411,9 MiB. Arah
perubahan RAM berbeda antarulangan, sehingga sampel ini belum menunjukkan
kenaikan yang konsisten. Daemon memakai 0,10–0,35% dari satu inti dan
14,2–14,5 MiB RSS. Angka ini berlaku untuk sesi headless berdurasi pendek
dengan lima widget bawaan dan tanpa aktivitas pengguna.

#### Profil pembukaan pertama galeri

Pengujian lanjutan membandingkan `f6bdc826d` dengan perubahan pemasangan
editor di GNOME Shell 51.2, Wayland headless 1440 × 900. Tiap revisi diuji
dalam tiga proses Shell baru, dengan 14 pratinjau, lima kartu bawaan, dan
daemon nonaktif. Waktu diukur dari awal `openEditor()` sampai fungsi kembali
dan sampai sinyal `after-paint` pertama dari stage.

| Pengukuran pembukaan pertama | Median sebelum | Median sesudah |
| --- | ---: | ---: |
| Mengisi galeri | 210,1 ms | 74,0 ms |
| Membuat kartu di area desktop editor | 40,1 ms | 9,4 ms |
| Total sinkron `openEditor()` | 599,0 ms | 562,9 ms |
| Sampai frame berikutnya selesai digambar | 883,9 ms | 840,6 ms |

Pengisian galeri adalah pekerjaan sinkron terbesar yang diukur. Editor
kini menyusun kartu dan kontrol sebelum memasang pohon aktor ke stage,
lalu mengambil fokus. Semua pratinjau tetap dibuat sebelum editor
muncul. Pengisian galeri turun 65%, sementara sebagian biaya masih terjadi
saat memasang dan menggambar editor. Waktu sampai frame pertama berkisar
827–990 ms sebelum dan 806–901 ms sesudah. Rentang yang bertumpang tindih
membatasi kesimpulan tentang besarnya perbaikan yang terasa oleh pengguna.

Uji terpisah menjalankan 20 siklus buka, cari, dan tutup melalui kode
di Shell. Setiap pembukaan menampilkan 14 pratinjau dan lima kartu editor,
serta menempatkan fokus di pencarian. Setiap penutupan melepas penguncian
input editor dan menampilkan kembali lapisan widget desktop.

#### Performa saat diam dan saat membuka galeri

Pengukuran singkat memakai paket resmi v1.12.4 di Fedora 45, GNOME Shell
51.2 Wayland tanpa GPU, satu layar virtual 1440 × 900. Setiap konfigurasi
memulai proses Shell baru dengan profil tampilan yang sama. Delapan detik
setelah menutup Overview, alat uji mulai membaca `/proc` sekali per detik
selama 20 detik (21 sampel). CPU rata-rata memakai satu inti sebagai 100%.
RSS adalah median memori residen proses, termasuk halaman memori bersama.

| Konfigurasi saat diam | CPU Shell | RSS Shell | RSS daemon |
| --- | ---: | ---: | ---: |
| Ekstensi Notchfolk nonaktif | 0,80% | 261,9 MiB | Tidak berjalan |
| Notchfolk aktif, widget nonaktif | 3,29% | 364,4 MiB | 10,9 MiB |
| Notchfolk aktif, lima widget Crystal | 4,25% | 374,3 MiB | 10,9 MiB |

Dengan lima widget, RSS Shell terukur 9,9 MiB lebih tinggi dibandingkan
saat hanya widget yang dimatikan. Selisih CPU Shell mencapai 0,96 poin
persentase. Setiap konfigurasi diuji satu kali dan Shelf gagal membuka
display di sesi tanpa layar fisik. Gunakan hasil ini sebagai petunjuk awal.
Uji ulang pada perangkat fisik sebelum menentukan batas performa rilis.

**Prioritaskan waktu buka pertama.** Dengan 14 pratinjau, pekerjaan sinkron
di `openEditor()` memakan 281 ms saat pertama dibuka dan median 36 ms pada
lima pembukaan berikutnya. Angka ini mengukur waktu sampai fungsi kembali.
Waktu sampai tampilan siap menerima input masih perlu diukur.

Sebelum PR #246, [Editor](../gnome-extension/src/desktopWidgets/editor.js)
membuang dan membuat ulang semua pratinjau setiap kali teks pencarian berubah.
Ukur biaya pembuatan kartu secara terpisah dari penggambaran Crystal.

- Bandingkan pemakaian ulang kartu yang hasilnya tetap sama dengan
  pembuatan kartu saat masuk area gulir. Ukur waktu dari penekanan tombol
  sampai hasil tergambar, pembukaan pertama, dan pembukaan ulang. Laporkan
  median dan persentil ke-95 dari setidaknya 30 sampel per skenario.
- Pantau jam analog yang [memperbarui detik saat tampil](../gnome-extension/src/desktopWidgets/essentials.js).
  Periksa aktivitas saat kartu tertutup jendela penuh, Overview terbuka,
  dan layar terkunci. Pertahankan jarum detik saat jam terlihat.

#### Kualitas kode

**Pertahankan pemisahan aturan tata letak dari tampilan.** [layout.js](../gnome-extension/src/desktopWidgets/layout.js)
bisa diuji tanpa GNOME. [Manager](../gnome-extension/src/desktopWidgets/manager.js)
memeriksa perubahan tata letak sebelum menimpa data dan mempertahankan tipe
kartu yang belum dikenali. Risiko terbesar saat mengganti editor adalah
kehilangan perlindungan ini dan menggandakan pengelolaan draf di dua tempat.

Pada `a8870b32`, 839 tes Node di `tests/extension/*.test.js` lulus, termasuk
sembilan tes [tata letak](../tests/extension/desktopWidgets.test.js) dan
[foto](../tests/extension/widgetPhotos.test.js). ESLint lulus untuk delapan
modul Desktop Widgets dan `prefs.js`. Tes geometri kartu belum mengukur
irisan galeri dengan Dock yang tampil di Shell.

- Pisahkan perhitungan batas jendela dari pembuatan aktor. Tambahkan
  tes regresi dengan koordinat hasil pengamatan, area kerja yang sudah
  dipotong Dock, dan monitor kedua dengan koordinat negatif.
- **Selesai.** Telusuri 50 peringatan `Ignoring excess values in shadow definition`
  yang tercatat selama enam siklus editor. Periksa deklarasi bayangan ganda
  di [stylesheet](../gnome-extension/stylesheet.css) dan bandingkan hasil
  visual sebelum dan sesudah perbaikan. Perbaikan memakai satu bayangan dan
  pengujian galeri GNOME 51.2 tidak mencatat peringatan tersebut.
- Pindahkan bagian widget dari `prefs.js` (4.341 baris) ke modul halaman
  tersendiri. Pakai satu daftar tipe dan ukuran untuk galeri dan pengaturan.
  Uji perubahan draf bersamaan, tata letak versi baru, dan pembatalan.
- Pembersihan editor saat ditutup biasa telah diuji. Ulangi saat layar
  dikunci, monitor dilepas, atau ekstensi dimatikan.
- Di luar widget, tinjau [panel Control Center](../gnome-extension/desktop/control-center/controlCenterPanel.js)
  (7.677 baris) dan [controller island](../gnome-extension/src/controller.js)
  (4.865 baris). Mulai dari aturan yang bisa diuji terpisah, misalnya
  penempatan kontrol dan prioritas aktivitas. Ukur keberhasilan dari cakupan
  uji dan berkurangnya perubahan lintas modul. Panjang berkas hanya petunjuk
  untuk memilih bagian yang ditinjau.

#### Pembersihan timer dan langganan editor

Pada revisi `459b05e7d`, GNOME Shell 51.2 Wayland headless diuji dengan
satu monitor virtual 1440 × 900 dan daemon 1.14.1 aktif. Lima kartu bawaan
ditambah Photos dengan folder lokal dan Focus dengan sesi yang sedang
berjalan. Instrumentasi pada salinan extension memeriksa 20 siklus
buka, cari, dan tutup secara programatik.

Setiap siklus memulai timer Focus, timer rotasi Photos, dan satu pembaruan
editor yang masih antre sebelum panel ditutup. Setelah ditutup, ketiganya
sudah hilang dari daftar sumber GLib. Photos melepaskan pelanggan dan
membersihkan referensi permintaannya. Semua handler kartu yang dilacak
(maksimal 21 per siklus) dilepas, dan jumlah pelanggan jam serta Weather
kembali ke angka sebelum editor dibuka. Penguncian input juga dilepas.

Uji pencarian juga menemukan peringatan Clutter dan urutan kartu yang
salah ketika pratinjau lama ditambahkan kembali ke induknya. Perbaikannya
menyisipkan pratinjau baru pada posisi hasil dan hanya memindahkan
pratinjau lama jika urutannya berubah. Dalam 20 siklus uji ulang, kueri
sempit, hasil kosong, dan pengosongan kolom menghasilkan urutan yang
benar. Pratinjau yang tetap cocok dipakai ulang tanpa peringatan Clutter
tersebut, dan pemeriksaan timer serta langganan tetap lulus.

Hasil ini mencakup penutupan biasa pada satu monitor. Kunci layar,
pelepasan monitor, dan penonaktifan ekstensi masih perlu diuji.

#### Ukuran akhir v1.12.4

Angka unduhan berasal dari [aset rilis x86_64](https://github.com/galyarderlabs/notchfolk/releases/tag/v1.12.4).
Arsip yang dipakai [installer](../get.sh) lolos verifikasi SHA-256. Angka
setelah instalasi diukur tepat sebelum login pertama pada direktori pengguna
bersih. Ukuran memakai MiB (1.048.576 byte).

| Yang diukur | MiB | Cara membaca |
| --- | ---: | --- |
| Unduhan tar.gz | 35,14 | Paket untuk instalasi lewat curl |
| Unduhan DEB | 20,47 | Pilihan paket terpisah |
| Unduhan RPM | 37,46 | Pilihan paket terpisah |
| Isi tar.gz setelah dekompresi | 119,28 | Jumlah panjang berkas reguler dalam arsip |
| Ukuran logis setelah instalasi tar.gz | 119,52 | `du --apparent-size -sB1 .local .config .themes` |
| Ruang disk yang dialokasikan | 188,25 | `du -sB1 .local .config .themes` di OverlayFS dengan blok 4 KiB |

**Optimalkan tema ikon lebih dulu.** Di profil uji, ikon memakai 122,59 MiB
ruang disk untuk 60,89 MiB isi berkas. Direktori itu berisi 20.843 berkas
reguler dan 23.260 tautan simbolis. Berkas kecil tetap menghabiskan blok
penyimpanan. Ada 10,72 MiB isi identik di antara berkas reguler bila dihitung
berdasarkan SHA-256. Penghematan unduhan perlu diukur terpisah.

Biner `notchfolk-whisper` menyumbang 27,72 MiB isi arsip meski pengguna
belum menyiapkan suara. Lima wallpaper memakai 4,26 MiB. Angka instalasi
di atas mengecualikan cache, unduhan arsip, model suara, dan lingkungan
Python MCP opsional. Pemakaian disk bisa berbeda antar sistem berkas.

#### Percobaan ukuran pada 1.14.1

Pada revisi `f6bdc826d`, percobaan di salinan sementara direktori tema
ikon mengganti 1.725 salinan berkas dengan hard link ke berkas yang isi
dan izinnya sama. Penghematan pada salinan adalah 15,25 MiB alokasi disk
di tmpfs dan 1,04 MiB pada tar.gz yang hanya memuat ikon. Penghematan
instalasi masih perlu dibuktikan karena installer menyalin ekstensi dengan
`cp -r`, yang tidak mempertahankan hard link.

Biner `notchfolk-whisper` dari instalasi lokal 1.14.1 berukuran 27,72 MiB,
atau 8,39 MiB saat dikompresi sendiri dengan gzip. Angka kedua menjadi
acuan eksperimen untuk unduhan. Ukur selisih dengan membandingkan dua
paket lengkap yang dibangun dari revisi yang sama.

#### Ukuran paket setelah deduplikasi ikon

Pengujian x86_64 membandingkan staging dari revisi `6fff34320` sebelum dan
sesudah perubahan dengan biner lokal Notchfolk 1.14.1 yang sama. Aset ikon
dan kursor identik berbagi hard link di paket. Installer tar.gz dan
staging paket sistem mempertahankan hard link saat menyalin ekstensi.
Tarball juga memakai gzip tingkat 9.

| Pengukuran | Sebelum | Sesudah | Hemat |
| --- | ---: | ---: | ---: |
| Unduhan tar.gz | 33,61 MiB | 32,09 MiB | 1,52 MiB (4,53%) |
| Unduhan RPM | 26,76 MiB | 26,23 MiB | 0,53 MiB (1,98%) |
| Alokasi disk setelah instalasi tar.gz | 184,45 MiB | 169,83 MiB | 14,62 MiB (7,92%) |

Alokasi disk diukur di tmpfs untuk `.local`, `.config`, dan `.themes`
setelah instalasi bersih. Instalasi dan pembaruan tar.gz luring lulus.
Setelah pembaruan, uninstaller menghapus ekstensi dan tautan tema yang
dipasang. Perbandingan berkas ikon hasil instalasi tar.gz dan ekstraksi
RPM mengonfirmasi isi, izin, nama, dan target symlink tetap sama.
Jumlah inode berkas reguler pada tema turun dari 20.843 ke 19.263.
Cache ikon GTK berhasil dibuat dan divalidasi untuk ketiga varian.
Ekstensi dan daemon dari instalasi tar.gz baru berjalan di GNOME Shell
51.2 headless.
Ukuran DEB dan AUR belum diukur dalam percobaan ini.

- Tambahkan laporan ukuran ke proses [pengemasan](../scripts/package.sh).
  Bandingkan setiap format dengan rilis sebelumnya pada arsitektur yang sama.
  Tampilkan perubahan dalam byte dan persen, ukuran setelah instalasi,
  serta lima komponen yang paling banyak bertambah.
- Deduplikasi ikon dan kursor sudah diuji pada tar.gz dan RPM. Lengkapi
  pengukuran DEB, AUR, dan waktu instalasi.
- Bandingkan paket lengkap dengan opsi unduhan komponen suara saat
  penyiapan pertama. Pertahankan pilihan paket lengkap untuk penggunaan
  luring. Putuskan setelah mengukur ukuran paket dan biaya unduhan pertama.

#### Verifikasi sebelum rilis

- Perbarui [pengukuran performa](how-it-works.md#resource-usage) yang
  masih memakai 1.0.0 untuk Shell dan daemon. Bandingkan GNOME polos, bawaan
  lima widget Crystal, dan widget nonaktif pada mesin yang sama. Catat CPU
  dan memori selama lima menit diam dan setelah 20 kali buka-tutup island.
- Ulangi tiga kali pada perangkat dengan GPU. Pisahkan pengukuran Shell,
  daemon, Shelf, suara, dan MCP. Bandingkan waktu login, frame yang terlambat
  saat membuka island, dan memori setelah fitur ditutup dengan rilis sebelumnya.
  Jalankan pula pemeriksaan Rust, skrip installer, dan paket dari CI.
- Lengkapi [uji layar demo](../tests/site/demoScreen.test.js) dengan
  perbandingan visual desktop dan ponsel. Periksa wallpaper, lima kartu,
  urutan lapisan, Pill dan Notch, serta halaman yang berubah di rilis itu.
  Catat perbedaan data simulasi yang disengaja di PR terkait.

## 1.14 · Pengaturan awal, preset, dan pemulihan

Kerjakan model preset lebih dahulu. Pengaturan awal, impor, dan profil
aktivitas perlu menggunakan aturan penerapan serta pembatalan yang sama.

### JS-06 · Preset desktop dan cadangan lokal

- [x] Preset pengaturan desktop yang dapat dipratinjau, diterapkan,
  dibatalkan, diekspor, dan diimpor masuk lewat [#251](https://github.com/galyarderlabs/notchfolk/pull/251).
  Formatnya berversi. Layout tetap bisa diakses saat monitor asal dilepas.
- [x] Cadangan data aplikasi yang dipilih masuk lewat [#252](https://github.com/galyarderlabs/notchfolk/pull/252).
  Cadangan meliputi Notes, Tasks, Reminders, kalender lokal, Water, dan
  Calories sesuai kategori yang dipilih. Preset dan cadangan memakai format
  terpisah. Tes GJS memeriksa round-trip preset, versi rusak, dan rollback.
- [ ] Ulangi pemindahan preset antar perangkat fisik laptop dan desktop.

### JS-07 · Pengaturan pertama yang bisa dilewati

- [x] Tawaran setup sekali setelah pemasangan baru, dengan pratinjau bentuk,
  material, wallpaper, widget, serta shortcut Assistant. Bisa dilewati dan
  dibuka lagi dari **Bar & Dock → Desktop setup**. Pengaturan provider
  Assistant tetap ada di halaman Assistant.
- [x] GNOME 51.2 menampilkan tawaran pertama. **Skip** mempertahankan
  pilihan, **Apply choices** menyimpan bentuk dan wallpaper yang dipilih.
  Instalasi dari tarball lokal berhasil tanpa mengunduh paket. Pada akun
  terpisah, pembaruan dari v1.14.1 menjaga pilihan lama dan melewati setup.

## 1.15 · Aktivitas dan navigasi

- [x] **JS-08 · Profil aktivitas.** Work, Gaming, Meeting, dan Personal
  tersedia di Bar & Dock. Tes GJS dan sesi GNOME 51.2 memeriksa pemulihan
  pengaturan, edit manual, serta Do Not Disturb pada perpindahan profil.
- [x] **JS-09 · Spotlight.** Hitungan, konversi satuan, jam zona waktu,
  konversi antara zona waktu, dan salin hasil tersedia secara luring.
  Provider Calculator dilewati kalau ada jawaban lokal untuk pencarian
  itu. Tes GNOME 51.2 lulus tanpa Calculator dan dengan fixture provider
  Calculator aktif yang menjawab lewat D-Bus.
- [x] **JS-10 · Dock.** Grouped apps mendapat menu **Window previews**.
  Tes GNOME 51.2 mencakup Shift+F10, membuka submenu dengan panah kanan,
  thumbnail jendela aktif, tiga jendela berkurang menjadi satu, dan
  pergantian mode privasi ketika menu terbuka.

## 2.0 · Integrasi dan kesiapan rilis

### JS-11 · Menu dan kontrol

- [x] Pada GNOME 51.2, Global Menu mengikuti dua aplikasi secara bergantian.
  Menu membaca aplikasi dari jendela yang menerima fokus supaya pembaruan
  bisa berjalan sebelum WindowTracker mengumumkan aplikasi aktif. Fixture
  D-Bus mengirim menu dan balasan terlambat dari aplikasi sebelumnya.
  Global Menu membuang balasan terlambat. Penggantian menu juga diuji saat
  kontrol menu sebelumnya sudah dilepas dari top bar.
- [x] Control Center bisa masuk dan keluar dari **Edit Controls** di GNOME
  51.2. Pointer menggeser dan mengubah ukuran kontrol adopsi. Posisi dan
  ukuran tetap tersimpan ketika Control Center dinonaktifkan dan dimuat
  lagi. Simulasi pelepasan dan penambahan ulang toggle mempertahankan letak
  serta mengeluarkan toggle yang sedang tidak tersedia dari grid. Layout
  sebelum versi 5 dimuat dengan ukuran bawaan.
- [x] Daemon Global Menu upstream diuji dengan dua aplikasi GTK yang
  mengekspor menubar lewat D-Bus. Global Menu mengikuti urutan fokus
  aplikasi pertama, kedua, lalu kembali ke aplikasi pertama.
- [ ] Cabut lalu sambungkan kembali perangkat fisik dan periksa susunan
  setelah login ulang.

### JS-12 · Tiling dan jadwal wallpaper

- [x] **Bottom-edge layouts** tersedia di **Bar & Dock → Window Layouts**.
  Lepaskan jendela di bagian kiri atau kanan tepi bawah untuk mengisi
  kuadran bawah pada area kerja monitor itu. Opsi mati secara bawaan.
  Tes GNOME 51.2 membuka grab lewat Mutter dan menyuntikkan input pointer
  virtual. Kuadran kiri dan kanan lulus, tiling tepi kiri bawaan tetap
  bekerja, dan snap bawah berhenti saat opsi dimatikan.
- [x] **Wallpaper Schedule** tersedia di **Control Center → Appearance**.
  Pilih wallpaper malam dan jam mulai siang serta malam. Jadwal memakai
  jam lokal, mengembalikan wallpaper Light dan Dark masing-masing di siang
  hari, dan tidak mengubah mode warna. Memilih wallpaper manual di GNOME
  menghentikan jadwal. Tes GNOME 51.2 menjalankan alur dengan pengelola
  wallpaper Control Center aktif, termasuk perubahan mode setelah pilihan
  manual.

### JS-13 · Kompatibilitas

Baseline [`e326cc9eb`](https://github.com/galyarderlabs/notchfolk/commit/e326cc9eb/checks)
lulus smoke paket pada GNOME 46, 48, 50, dan 51. CI kandidat mencakup
GNOME 46–51 dan memeriksa versi Shell yang benar-benar terpasang.

| GNOME | Cakupan paket | Input, upgrade, dan monitor |
| --- | --- | --- |
| 46 | Ubuntu 24.04, tarball dan DEB | Belum diuji langsung |
| 47 | Fedora 41, tarball dari repositori distribusi yang diarsipkan | Belum diuji langsung |
| 48 | Fedora 42, tarball dan RPM | Belum diuji langsung |
| 49 | Fedora 43, tarball dari repositori distribusi yang diarsipkan | Belum diuji langsung |
| 50 | Ubuntu 26.04, tarball | Belum diuji langsung |
| 51 | Fedora 45, tarball | GNOME 51.2 headless lulus tes keyboard Dock, drag widget setelah monitor virtual dipasang ulang pada skala 100%/125%, resize Control Center, tiling bawah, dan jadwal wallpaper. |

Tarball [v1.14.1](https://github.com/galyarderlabs/notchfolk/releases/tag/v1.14.1)
diperiksa checksum-nya. Tes installer kandidat menggunakan bundel tersebut
dengan sumber ekstensi dan installer dari branch ini, serta binary rilis.
Instalasi baru, pembaruan dari v1.14.1, dan penghapusan ekstensi lulus pada
HOME terisolasi dengan skema GNOME 51.2. Akun uji installer tidak memiliki
runtime VTE, jadi Terminal diuji terpisah oleh smoke CI. Tes UI berjalan di
kompositor GNOME 51.2 yang terpisah dari tes installer. Bluetooth dan
perangkat jaringan fisik, perubahan input saat cabut-pasang monitor fisik,
dan pengujian yang ditandai belum diuji masih dibutuhkan untuk matriks lengkap.

## Pemeliharaan lintas versi

- [ ] Tangani [migrasi waktu daemon #119](https://github.com/galyarderlabs/notchfolk/issues/119)
  secara terpisah. Uji kalender, pengingat berulang, tengah malam, dan perubahan
  zona waktu sebelum melepas pengecualian terkait dari [deny.toml](../deny.toml).
- [ ] Untuk setiap perubahan perilaku, perbarui [spesifikasi](product-spec.md)
  dan [panduan penggunaan](usage.md) sesuai perubahan, lalu sertakan hasil
  uji dan cara mengembalikan pengaturan di PR implementasi.
