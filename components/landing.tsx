import Link from "next/link";
import { ArrowRight, ClipboardPenLine } from "lucide-react";
import { Footer, Header } from "./site";

export function Landing() {
  return (
    <>
      <Header />
      <main id="utama" className="home">
        <section className="container sumping-welcome">
          <div className="welcome-copy">
            <p className="eyebrow">
              <i /> BPS Kota Tasikmalaya
            </p>
            <h1>
              Wilujeng Sumping,
              <br />
              <em>Baraya.</em>
            </h1>
            <p className="welcome-description">
              Selamat datang di Sumping, Sentra Unit Mandiri Pelayanan Informasi
              Pengunjung BPS Kota Tasikmalaya. Silakan mulai kunjungan Anda
              melalui loket mandiri.
            </p>
          </div>
          <aside className="welcome-book-card">
            <span className="welcome-book-icon">
              <ClipboardPenLine size={29} />
            </span>
            <p className="welcome-book-label">Layanan kunjungan</p>
            <h2>Buku Tamu</h2>
            <p className="welcome-book-description">
              Catat kunjungan, pilih keperluan, dan ambil nomor antrean.
            </p>
            <Link className="welcome-cta" href="/buku-tamu">
              Mulai isi Buku Tamu <ArrowRight size={19} />
            </Link>
          </aside>
        </section>
      </main>
      <Footer />
    </>
  );
}
