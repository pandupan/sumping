# Sumping

Sumping (Sentra Unit Mandiri Pelayanan Informasi Pengunjung) mengelola kunjungan dan antrean di BPS Kota Tasikmalaya. Web Sumping berjalan di komputer IPDS. Komputer PST mengaksesnya melalui jaringan kantor dan mencetak tiket ke printer thermal USB masing-masing. Admin memanggil pengunjung, sedangkan monitor ruang tunggu menampilkan nomor, nama, dan foto petugas.

## Alur pelayanan

1. Pengunjung membuka **Loket Mandiri**, memilih Buku Tamu, Buku Mitra, atau Pengaduan, lalu mengisi keperluan dan foto. Untuk Buku Mitra, sistem memeriksa NIK di master mitra.
2. Server menerbitkan nomor seperti **A-001** hanya untuk Buku Tamu dan Pengaduan. Kunjungan Buku Mitra disimpan di database Sumping tanpa tiket antrean.
3. Setelah tiket diterbitkan, popup tiket menampilkan **Print** dan **Selesai**. **Print** mengirim tiket langsung ke printer USB di komputer loket melalui penghubung lokal. Popup tetap terbuka untuk cetak ulang. **Selesai** kembali ke Buku Tamu.
4. Pada **Panggil antrean**, admin dapat memanggil nomor berikutnya, mengulang panggilan, melewati, memanggil kembali nomor yang dilewati, atau menyelesaikan pelayanan aktif. Penyelesaian mencatat durasi meski belum ada nomor berikutnya. **Reset data hari ini** meminta konfirmasi, lalu menghapus tiket hari ini beserta catatan dan foto kunjungan yang terkait, termasuk entri Buku Tamu di Sabuta. Reset juga menghapus kunjungan mitra hari ini yang dicatat Sumping tanpa tiket. Aktifkan suara pada monitor untuk mendengar panggilan.
5. Pada **Rekap kunjungan**, admin dapat memfilter periode, melihat waktu tunggu dan pelayanan antrean, mengekspor CSV, serta mencetak laporan. Kunjungan Buku Mitra tanpa antrean terlihat pada riwayat Buku Mitra di loket. Menu **Petugas pelayanan** hanya mengatur layanan yang menggunakan antrean, yaitu Buku Tamu dan Pengaduan.

## Arsitektur

```mermaid
flowchart LR
    L[Browser PST] -->|Pendaftaran| S[IPDS · Next.js]
    A[Browser admin] -->|Penugasan dan panggilan| S
    M[Browser monitor] -->|Baca panggilan aktif| S
    S -->|Drizzle / mysql2| D[(MySQL · sumping)]
    S -->|Buku Tamu, master dan riwayat mitra lama| B[(MySQL · 3278_sabuta)]
    S --> F[Folder JPG di IPDS]
    L -->|Kunci tiket via 127.0.0.1| H[Penghubung printer di tiap loket]
    H -->|Ambil data cetak 384 dot| S
    H -->|Koffi dan spooler Windows RAW| P[Printer thermal USB loket]
```

| Lokasi                                       | Tanggung jawab                                                                          |
| -------------------------------------------- | --------------------------------------------------------------------------------------- |
| `app/`, `components/`                        | Halaman Next.js dan antarmuka loket, admin, serta monitor.                              |
| `app/api/`                                   | Pendaftaran, autentikasi, layanan, panggilan, dan laporan.                              |
| `lib/queue.ts`                              | Transaksi penerbitan nomor dan status pelayanan.                                      |
| `lib/schema.ts`, `lib/legacy.ts`, `drizzle/` | Skema Sumping, pemetaan tabel lama, dan riwayat migrasi.                                |
| `scripts/ticket-layout.mjs`                  | Tata letak tiket 384 titik, ukuran logo, teks, dan pengodean gambar untuk XP-58.        |
| `scripts/loket-printer.mjs`, `scripts/windows-printer.mjs` | Penghubung lokal dan pengiriman tiket ke spooler Windows loket. |
| `public/media/`, `public/audio/`             | Logo, foto, font beserta lisensinya, dan rekaman panggilan yang digunakan aplikasi.     |

Saat petugas menekan **Print**, browser menghubungi penghubung di PST yang sama melalui `127.0.0.1:17380`. Penghubung mengambil data tiket ESC/POS 384 dot dari IPDS lewat `/api/visits/print-data`, lalu menyerahkannya ke antrean printer Windows di PST. Proses ini mencetak tanpa membuka dialog cetak browser.

## Penyimpanan data dan foto

| Jenis data | Tabel MySQL | Folder foto di IPDS |
| --- | --- | --- |
| Buku Tamu | `3278_sabuta.tamu` | `GUEST_PHOTO_DIR`, bawaan `C:/xampp/htdocs/aplikasi-antrian-berbasis-web-master/sabuta/upload` |
| Buku Mitra baru | `sumping.partner_visit` | `SUMPING_PARTNER_PHOTO_DIR`, bawaan `.data/mitra` |
| Riwayat Buku Mitra lama | `3278_sabuta.kunjungan_mitra` | `PARTNER_PHOTO_DIR`, sesuai folder unggahan Sakumit |
| Pengaduan | `sumping.complaint` | `COMPLAINT_PHOTO_DIR`, bawaan `.data/pengaduan` |
| Nomor dan status antrean | `sumping.ticket` dan `sumping.queue_day` | — |

`3278_sabuta` adalah nama bawaan yang bisa diubah melalui `LEGACY_DATABASE`. Kolom `photo` (atau `gambar` pada tabel lama) berisi **nama file JPG**. Untuk membuka foto, gabungkan nama file dari phpMyAdmin dengan folder di tabel di atas. Folder relatif seperti `.data/pengaduan` dihitung dari folder tempat Sumping dijalankan di IPDS. Jika IPDS menjalankan Sumping dari `F:/Website/sumping`, folder pengaduannya menjadi `F:/Website/sumping/.data/pengaduan`.

Jika `sumping.guest_visit` masih tampil di phpMyAdmin dari versi sebelumnya, tabel itu dapat berisi catatan kunjungan lama. Kode saat ini memakai tabel `tamu` di database `LEGACY_DATABASE` untuk pendaftaran dan riwayat Buku Tamu.

## Pemasangan di IPDS (server)

Siapkan **Windows, Node.js 24 dengan npm, dan MySQL/MariaDB** (misalnya XAMPP) pada server. Driver printer dipasang di masing-masing komputer loket.

1. Salin proyek ke server dan buka PowerShell di folder proyek. Jalankan perintah berikut pada instalasi baru.

   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```

2. Edit `.env` sebelum menjalankan setup. Untuk instalasi yang sudah berjalan, pertahankan file `.env` dan secret sesi yang ada.

   | Variabel                               | Isi                                                                                                                                                         |
   | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `DATABASE_URL`                         | Koneksi ke database Sumping, misalnya `mysql://user:password@127.0.0.1:3306/sumping`.                                                                       |
   | `LEGACY_DATABASE`                      | Database Sabuta/Sakumit yang sudah ada pada server MySQL yang sama. Bawaan `3278_sabuta`.                                                                   |
   | `GUEST_PHOTO_DIR`, `PARTNER_PHOTO_DIR` | Lokasi folder foto Sabuta dan Sakumit pada instalasi tersebut. Akun server perlu akses baca dan tulis.                                                      |
   | `SUMPING_PARTNER_PHOTO_DIR`            | Folder foto kunjungan Buku Mitra yang disimpan Sumping. Bawaan `.data/mitra`.                                                                               |
   | `COMPLAINT_PHOTO_DIR`                  | Lokasi foto pengaduan. Bawaan `.data/pengaduan`.                                                                                                            |
   | `BETTER_AUTH_SECRET`                   | Setup mengganti nilai awal `GENERATE_ON_SETUP` dengan secret acak. Pertahankan nilai hasil setup.                                                           |
   | `SUMPING_ADMIN_PASSWORD`               | Isi dengan kata sandi pilihan pada instalasi pertama. Setup hanya menggunakannya saat membuat akun `admin`. Bawaan untuk pengembangan lokal adalah `admin`. |
   | `BETTER_AUTH_URL`                      | Alamat publik Sumping. Isi dengan URL HTTPS jika memakai reverse proxy HTTPS agar cookie admin dikirim dengan atribut Secure. Bawaan untuk server tanpa proxy adalah HTTP pada port 3000. |

3. Siapkan database lama beserta tabel InnoDB `tamu`, `mitra`, dan `kunjungan_mitra`. Untuk komputer pengganti, pulihkan kedua database dan folder foto yang ditetapkan di `.env`. Setup membuat database Sumping dan menjalankan migrasi Sumping. Akun MySQL saat setup memerlukan izin membuat database dan tabel. Saat aplikasi berjalan, siapkan akses baca/tulis ke Sumping dan ke tabel `tamu`, serta akses baca ke `mitra` dan `kunjungan_mitra`. Reset harian memerlukan izin hapus untuk catatan terkait, termasuk pada `kunjungan_mitra` jika masih ada tiket mitra dari versi lama.

4. Jalankan migrasi, build, lalu server.

   ```powershell
   npm run db:setup
   npm run build
   npm start
   ```

   Buka [beranda](http://localhost:3000), [loket](http://localhost:3000/loket), [admin](http://localhost:3000/admin), atau [monitor](http://localhost:3000/monitor). Untuk pengembangan gunakan `npm run dev`. Kedua mode memakai port standar **3000**.

## Akses Sumping dari PST, admin, dan monitor

Jalankan `npm start` di IPDS. Tiap PST menjalankan penghubung printer Windows dengan `npm run printer:loket` dan membuka web Sumping lewat browser. Komputer petugas dan monitor cukup membuka browser pada jaringan kantor.

1. Pada server, jalankan `ipconfig` dan lihat alamat IPv4 adaptor jaringan kantor. Gunakan alamat tetap atau reservasi DHCP agar tautan perangkat tetap berlaku.
2. Izinkan koneksi TCP masuk ke port **3000** dari jaringan kantor pada firewall server. Pastikan server tetap berjalan. Jika alamat server `192.168.1.20`, gunakan alamat berikut pada perangkat masing-masing.

   | Perangkat              | Contoh alamat                                                             |
   | ---------------------- | ------------------------------------------------------------------------- |
   | Komputer loket 1 dan 2 | `http://192.168.1.20:3000/loket`                                          |
   | Komputer petugas       | `http://192.168.1.20:3000/admin`                                          |
   | Monitor ruang tunggu   | `http://192.168.1.20:3000/monitor`. Pilih layar penuh dan aktifkan suara. |

3. **Kamera langsung** memerlukan alamat yang diperlakukan browser sebagai origin aman. Gunakan HTTPS yang dipercaya browser, atau gunakan alamat HTTP LAN yang sudah diizinkan oleh kebijakan browser di PST. Untuk HTTPS, arahkan domain melalui reverse proxy ke port 3000 di IPDS, teruskan nama host asli, dan isi `BETTER_AUTH_URL` dengan URL HTTPS tersebut.
4. Setelah penghubung printer dipasang di kedua loket, lakukan satu kunjungan uji per loket. Cocokkan nomor pada tiket yang keluar dari printer loket dengan panggilan admin dan monitor. Tayangan YouTube membutuhkan internet. Audio panggilan dan aset aplikasi tersedia dari server lokal.

### Penghubung printer di tiap PST

1. Pasang driver printer thermal USB, kemudian cetak halaman uji Windows. Gunakan setelan kertas yang sudah dipakai. Lihat nama antreannya melalui PowerShell.

   ```powershell
   Get-Printer | Format-Table Name,PortName
   ```

2. Pasang Node.js 24 dan salin kode proyek ke PST. Jalankan instalasi dari folder proyek.

   ```powershell
   npm ci --omit=dev --include=optional
   ```

3. Buat `.env` pada PST dan isi dengan dua baris berikut. IPDS memakai `.env` sendiri untuk database. Jika PST sudah memiliki `.env`, tambahkan atau perbarui kedua variabel di file itu. Alamat harus sama dengan yang dibuka di browser, termasuk HTTP/HTTPS dan port. Nama printer mengikuti kolom **Name** di Windows PST.

   ```dotenv
   SUMPING_WEB_ORIGIN=http://192.168.1.20:3000
   SUMPING_PRINTER_NAME="Xprinter XP-80"
   ```

4. Jalankan penghubung dan biarkan terminal terbuka selama loket beroperasi.

   ```powershell
   npm run printer:loket
   ```

5. Buka Sumping dari browser masing-masing loket. Jika Edge atau Chrome meminta izin akses jaringan lokal, izinkan untuk situs Sumping. Untuk server yang masih memakai HTTP LAN, gunakan alamat yang sudah diperlakukan browser sebagai origin aman untuk kamera, atau gunakan HTTPS yang dipercaya. Penghubung hanya mendengarkan di `127.0.0.1:17380` pada komputer loket, jadi port ini tidak perlu dibuka di firewall LAN.

Jika muncul `ERR_MODULE_NOT_FOUND` untuk Koffi, jalankan kembali langkah instalasi dependensi pada **komputer loket**. Jika `OpenPrinter` gagal, cocokkan kembali nama antrean dan coba halaman uji dari Windows pada komputer loket yang sama.

## Pemeriksaan pengembangan

```powershell
npm run build
npm run typecheck
npm run lint
npm test
npm run test:flow
```

Uji alur memakai Edge dan MySQL lokal. Pengujian membuat database sementara berdasarkan struktur tabel lama, menjalankan dua loket, dan memeriksa cetak, pengiriman ulang, admin, serta monitor. Penghubung uji menyimpan data cetak ke berkas sebagai pengganti printer fisik.

Pada layar penuh, monitor menampilkan jam WIB, tanggal, video, nomor panggilan, dan foto petugas. Tekan Esc untuk kembali ke kontrol monitor. Logo WBK bersumber dari [Pengadilan Negeri Tanjung Karang](https://pn-tanjungkarang.go.id/wbk.png).
