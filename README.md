# Sumping

Sentra Unit Mandiri Pelayanan Informasi Pengunjung BPS Kota Tasikmalaya. Dua komputer loket berbagi satu server dan satu antrean harian berdasarkan waktu Asia/Jakarta.

## Menjalankan di komputer server

Gunakan Node.js 24 dan nyalakan MySQL di XAMPP. Dari direktori proyek jalankan:

```powershell
npm ci
npm run db:setup
npm run build
npm start
```

Setup membuat `.env` dengan secret acak jika belum ada, menjalankan migrasi Drizzle di database `sumping`, dan menyiapkan akun serta tiga layanan awal. Setup dapat dijalankan ulang. Bila kredensial XAMPP berbeda, salin `.env.example` menjadi `.env`, isi koneksi dan ganti `BETTER_AUTH_SECRET` dengan secret acak minimal 32 karakter sebelum setup.

| Halaman | Alamat lokal |
| --- | --- |
| Beranda | http://localhost:3278 |
| Loket mandiri | http://localhost:3278/loket |
| Monitor antrean | http://localhost:3278/monitor |
| Ruang admin | http://localhost:3278/admin |

Akun admin awal menggunakan nama pengguna **admin** dan kata sandi **admin**. Pengunjung langsung membuka loket. Untuk pengembangan, jalankan `npm run dev` pada port 3278 ketika server produksi di port tersebut berhenti.

## Dua komputer loket dan kamera

1. Di komputer server, jalankan `npm run start:lan` setelah build. Proses ini melayani HTTPS pada port 3443 dan mencetak alamat LAN. Server HTTP lokal dapat tetap berjalan. Kedua proses memakai database yang sama.
2. Pada setiap komputer loket, impor **hanya** `certificates/rootCA.cer` dari komputer server ke **Trusted Root Certification Authorities** milik pengguna Windows. Simpan seluruh berkas kunci privat di komputer server. Sertifikat juga dapat dikelola oleh administrator TI.
3. Buka alamat HTTPS yang tercetak dengan akhiran `/loket` di kedua komputer. Izinkan kamera pada Edge atau Chrome. Keduanya terhubung melalui LAN ke komputer server. Jika Windows memblokir port, izinkan TCP 3443 pada profil jaringan kantor sesuai konfigurasi TI.
4. Pilih layanan, isi data, ambil foto, lalu tekan **Simpan dan cetak nomor**. Setelah tiket dikirim ke printer, loket membersihkan formulir dan kembali ke pilihan layanan. Jika kamera perangkat sedang tidak tersedia, formulir menerima foto dari perangkat.

HTTPS menggunakan OpenSSL XAMPP untuk membuat sertifikat lokal dengan hostname dan alamat IP server. Jalankan ulang server HTTPS setelah IP berubah. Di komputer server sendiri, kamera juga berfungsi pada `http://localhost:3278`.

## Cetak thermal langsung

Tombol **Simpan dan cetak nomor** mengirim satu tiket langsung ke **Xprinter XP-58** yang terpasang pada komputer server Windows. Kedua loket menggunakan printer server tersebut, termasuk saat dibuka di Edge biasa. Server Windows memerlukan Python dengan Pillow (`python -m pip install Pillow`). Tiket dikirim sebagai gambar hitam-putih ESC/POS selebar 384 titik melalui spooler RAW. Gunakan `SUMPING_PYTHON` untuk menentukan lokasi Python jika diperlukan. Nama printer dapat disesuaikan melalui `SUMPING_PRINTER_NAME` di `.env`.

Bila pengiriman gagal, layar loket menyimpan nomor yang sudah terbit dan menyediakan **Cetak kembali**. Periksa kertas sebelum mengulangi pengiriman.

## Pelayanan

- **Buku Tamu** mencatat identitas, pekerjaan, instansi, keperluan, dan foto seperti Sabuta. Konsultasi Statistik berada di pilihan keperluan.
- **Buku Mitra** memeriksa NIK 16 digit pada master mitra Sakumit. Loket menampilkan konfirmasi identitas tersamar dan menyimpan kunjungan dengan `id_mitra`.
- **Pengaduan** mencatat kontak pelapor, kategori, uraian, dan foto. Admin dapat membaca rincian pengaduan melalui kolom keperluan di rekap.
- **Menu layanan** di admin mengatur nama, deskripsi, pilihan keperluan, dan keaktifan. Layanan baru menggunakan salah satu dari tiga jenis formulir. Rekap menyimpan nama layanan ketika tiket terbit.
- **Panggilan antrean** langsung memulai pelayanan. Memanggil nomor berikutnya atau mengembalikan nomor yang dilewati menutup pelayanan sebelumnya dalam transaksi yang sama. Panggil ulang mengumumkan kembali nomor aktif dan mempertahankan waktu mulai. Lewati menyimpan waktu yang sudah berjalan.
- **Monitor** menayangkan video profil BPS dari YouTube. Tekan **Aktifkan suara** sekali saat membuka layar. Saat panggilan, video mengecil dan rekaman nomor berbahasa Indonesia diputar dari server lokal. Volume kembali sesudah panggilan. Video YouTube membutuhkan internet.
- **Rekap** menyediakan periode harian, Senin–Minggu, bulan kalender, triwulan, semester, dan keseluruhan. Pilih tanggal acuan untuk membuka periode lalu. Ekspor CSV dan cetak/simpan PDF mengikuti filter dan mencakup semua halaman. Nomor dimulai dari A-001 setiap hari. Tiket lama tetap tersedia di rekap.

## Database dan foto

| Data | Tujuan bawaan |
| --- | --- |
| Tamu | `3278_sabuta.tamu` dan folder `sabuta/upload` |
| Mitra | Baca `3278_sabuta.mitra`, tulis `3278_sabuta.kunjungan_mitra` dan folder `sakumit/upload` |
| Nomor, panggilan, layanan, sesi admin, pengaduan | Database `sumping` |
| Foto pengaduan | `.data/pengaduan` |

Nama database lama dan direktori foto dapat diatur di `.env`. Database lama harus berada pada server MySQL yang sama dan menggunakan tabel InnoDB yang sudah ada. Akun aplikasi memerlukan akses baca ke master mitra serta akses tulis ke tabel kunjungan. Sumping menyimpan kunjungan dan tiket dalam satu transaksi, memakai penguncian per tanggal serta kunci permintaan untuk pengiriman ulang. Rekap antrean dimulai dari tiket yang diterbitkan Sumping.

## Pemeriksaan

```powershell
npm run typecheck
npm run lint
npm test
npm run test:flow
```

Uji alur membutuhkan build produksi, MySQL XAMPP, dan Microsoft Edge. Uji membuat dua database sementara, menyalin struktur tiga tabel lama, lalu memakai data simulasi di sana. Database dan foto uji dibersihkan setelah selesai.


## Tampilan pelayanan dan sumber

Beranda menampilkan foto pegawai BPS Kota Tasikmalaya dan tiga tujuan pengunjung. Font Inter dan aset logo dilayani dari server lokal. Monitor menempatkan video 16:9 di kiri, nomor panggilan dan profil petugas di kanan. Tekan Esc untuk keluar dari layar penuh. Nomor A-001 hingga A-005 menggunakan rekaman OGG setelah bel.

Kunjungan terdahulu dibaca langsung dari Sabuta dan Sakumit. Tabel publik memuat foto mini, nama, waktu, keperluan, serta pekerjaan dan instansi untuk tamu. NIK dan nomor telepon tidak dikirim oleh API riwayat.

Admin membuka **Panggil antrean** terlebih dahulu. **Rekap kunjungan** berisi grafik, perbandingan periode, indikator waktu, distribusi layanan, instansi dan jam sibuk. Waktu tunggu dihitung dari daftar hingga panggilan pertama. Durasi pelayanan diukur dari panggilan sampai pergantian nomor. Jika pelayanan disela, hanya waktu aktif yang dijumlahkan. Setelah hari berganti, tiket terakhir yang dilayani otomatis masuk hitungan selesai. Bila waktu akhirnya tidak terukur, durasinya dikosongkan dan dikecualikan dari rerata.

Di **Petugas pelayanan**, pilih layanan dan keperluan, lalu isi nama dan unggah foto. Foto dipotong ke rasio 3:4. Penugasan untuk **Lainnya** berlaku bagi keperluan isian bebas. Tiket menyimpan petugas saat diterbitkan sehingga pergantian penugasan hanya berlaku untuk kunjungan berikutnya.

Logo BerAKHLAK dan #Bangga Melayani Bangsa pada tiket bersumber dari [koleksi logo Kemendikdasmen](https://gurupaudpnf.kemendikdasmen.go.id/logo).
