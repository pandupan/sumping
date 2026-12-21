# Sumping

Sumping (Sentra Unit Mandiri Pelayanan Informasi Pengunjung) mengelola kunjungan dan antrean di BPS Kota Tasikmalaya. Beranda berisi satu hero tanpa foto dan langsung membuka formulir Buku Tamu. Footer memakai tema putih. Dua loket dapat menerbitkan tiket secara bersamaan. Admin memanggil pengunjung, sedangkan monitor ruang tunggu menampilkan nomor, nama, dan foto petugas.

## Alur pelayanan

1. Pengunjung membuka **Loket Mandiri**, memilih Buku Tamu, Buku Mitra, atau Pengaduan, lalu mengisi keperluan dan foto. Untuk Buku Mitra, sistem memeriksa NIK di master mitra.
2. Server menerbitkan nomor seperti **A-001** hanya untuk Buku Tamu dan Pengaduan. Kunjungan Buku Mitra disimpan di database Sumping tanpa tiket antrean.
3. Setelah tiket diterbitkan, loket menampilkan pratinjau dalam dialog. Petugas menekan **Print** untuk mengirim tiket ke Xprinter. Dialog tetap terbuka agar tiket dapat dicetak lagi, lalu **Selesai** kembali ke formulir Buku Tamu.
4. Pada **Panggil antrean**, admin dapat memanggil nomor berikutnya, mengulang panggilan, melewati, memanggil kembali nomor yang dilewati, atau menyelesaikan pelayanan aktif. Penyelesaian menyimpan durasi langsung, termasuk saat belum ada nomor berikutnya. Tombol **Reset data hari ini** meminta konfirmasi, lalu menghapus tiket dan kunjungan Sumping hari ini beserta input serta foto terkait. Entri database lama yang tidak terhubung ke tiket Sumping tetap ada. Monitor memeriksa perubahan setiap detik. Aktifkan suara pada monitor untuk mendengar panggilan.
5. Pada **Rekap kunjungan**, admin dapat memfilter periode, melihat waktu tunggu dan pelayanan antrean, mengekspor CSV, serta mencetak laporan. Kunjungan Buku Mitra tanpa antrean terlihat pada riwayat Buku Mitra di loket. Menu **Petugas pelayanan** hanya mengatur layanan yang menggunakan antrean, yaitu Buku Tamu dan Pengaduan.

## Arsitektur

```mermaid
flowchart LR
    L[Browser loket] -->|Pendaftaran| S[Server Windows · Next.js]
    A[Browser admin] -->|Penugasan dan panggilan| S
    M[Browser monitor] -->|Baca panggilan aktif| S
    S -->|Drizzle / mysql2| D[(MySQL · sumping)]
    S -->|Data tamu dan mitra| B[(MySQL · Sabuta dan Sakumit)]
    S --> F[Folder foto kunjungan]
    S -->|Node.js dan Sharp| T[Tiket ESC/POS 24 titik]
    T -->|Koffi · spooler Windows RAW| P[Xprinter XP-58]
```

| Lokasi                                       | Tanggung jawab                                                                          |
| -------------------------------------------- | --------------------------------------------------------------------------------------- |
| `app/`, `components/`                        | Halaman Next.js dan antarmuka loket, admin, serta monitor.                              |
| `app/api/`                                   | Pendaftaran, autentikasi, layanan, panggilan, dan laporan.                              |
| `lib/queue.ts`, `lib/print-queue.ts`         | Transaksi penerbitan nomor, status pelayanan, dan pencegahan pengiriman cetak berulang. |
| `lib/schema.ts`, `lib/legacy.ts`, `drizzle/` | Skema Sumping, pemetaan tabel lama, dan riwayat migrasi.                                |
| `scripts/ticket-layout.mjs`                  | Tata letak tiket 384 titik, ukuran logo, teks, dan pengodean gambar untuk XP-58.        |
| `scripts/windows-printer.mjs`                | Pengiriman satu pekerjaan cetak ke spooler Windows.                                     |
| `public/media/`, `public/audio/`             | Logo, foto, font beserta lisensinya, dan rekaman panggilan yang digunakan aplikasi.     |

Seluruh kode aplikasi dan pencetak menggunakan TypeScript atau JavaScript. Pencetakan berjalan di proses Node.js terpisah agar driver printer tidak menahan proses web. Windows harus dapat mengakses printer dengan akun yang menjalankan server.

## Pemasangan di komputer server

Siapkan **Windows, Node.js 24 dengan npm, MySQL/MariaDB** (misalnya XAMPP), serta driver Xprinter. Hubungkan XP-58 ke server atau pasang printer bersama sebagai antrean Windows pada server. Gunakan nama antrean seperti yang tampil di **Printers & scanners**.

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
   | `SUMPING_PRINTER_NAME`                 | Nama antrean printer Windows. Bawaan `Xprinter XP-58`.                                                                                                      |
   | `BETTER_AUTH_URL`                      | Alamat web resmi bila memakai domain, misalnya `https://sumping.domain-kantor.id`.                                                                          |

3. Siapkan database lama beserta tabel InnoDB `tamu`, `mitra`, dan `kunjungan_mitra`. Untuk komputer pengganti, pulihkan database lama, database Sumping, dan folder foto yang ditetapkan di `.env`. Setup membuat database Sumping jika belum ada lalu menjalankan migrasi. Akun MySQL saat setup memerlukan izin membuat database dan tabel. Saat aplikasi berjalan, akun memerlukan akses baca/tulis ke Sumping, baca/tulis ke tabel tamu, serta baca ke tabel mitra dan riwayat kunjungan lama. Sumping menyimpan kunjungan mitra baru di `partner_visit` dan tidak menulisnya ke tabel `kunjungan_mitra` lama.

4. Jalankan migrasi, build, lalu server.

   ```powershell
   npm run db:setup
   npm run build
   npm start
   ```

   Buka [beranda](http://localhost:3000), [loket](http://localhost:3000/loket), [admin](http://localhost:3000/admin), atau [monitor](http://localhost:3000/monitor). Untuk pengembangan gunakan `npm run dev`. Kedua mode memakai port standar **3000**.

## Loket, admin, dan monitor di perangkat terpisah

Hanya komputer server yang menjalankan Node.js, mengakses database, dan mengirim tiket ke printer. Perangkat lain cukup memakai browser pada jaringan kantor.

1. Pada server, jalankan `ipconfig` dan lihat alamat IPv4 adaptor jaringan kantor. Gunakan alamat tetap atau reservasi DHCP agar tautan perangkat tetap berlaku.
2. Izinkan koneksi TCP masuk ke port **3000** dari jaringan kantor pada firewall server. Pastikan server tetap berjalan. Jika alamat server `192.168.1.20`, gunakan alamat berikut pada perangkat masing-masing.

   | Perangkat              | Contoh alamat                                                             |
   | ---------------------- | ------------------------------------------------------------------------- |
   | Komputer loket 1 dan 2 | `http://192.168.1.20:3000/loket`                                          |
   | Komputer petugas       | `http://192.168.1.20:3000/admin`                                          |
   | Monitor ruang tunggu   | `http://192.168.1.20:3000/monitor`. Pilih layar penuh dan aktifkan suara. |

3. **Kamera langsung** berfungsi melalui `localhost` pada server atau HTTPS yang dipercaya browser. Loket pada perangkat lain memerlukan HTTPS agar dapat mengambil foto. Arahkan domain HTTPS melalui reverse proxy kantor ke server port 3000, teruskan nama host asli, dan isi `BETTER_AUTH_URL` dengan domain tersebut. Kelola sertifikat di reverse proxy. Loket hanya menerima foto yang diambil langsung lewat kamera.
4. Lakukan satu kunjungan uji. Pastikan tiket keluar dari printer **server**, panggil nomornya di admin, lalu cocokkan nomor dan petugas pada monitor. Tayangan YouTube membutuhkan internet. Audio panggilan dan aset aplikasi tersedia dari server lokal.

## Pemeriksaan pengembangan

```powershell
npm run build
npm run typecheck
npm run lint
npm test
npm run test:flow
```

Uji alur memakai Edge dan MySQL lokal. Pengujian membuat database sementara berdasarkan struktur tabel lama, menjalankan dua loket, dan memeriksa cetak, pengiriman ulang, admin, serta monitor. Data cetak uji ditangkap ke berkas sebelum mencapai printer fisik.

Pada layar penuh, monitor menampilkan jam WIB, tanggal, video, nomor panggilan, dan foto petugas. Tekan Esc untuk kembali ke kontrol monitor. Logo WBK bersumber dari [Pengadilan Negeri Tanjung Karang](https://pn-tanjungkarang.go.id/wbk.png).
