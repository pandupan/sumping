import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardPenLine,
  LayoutDashboard,
  Monitor,
} from "lucide-react";
import { Footer, Header } from "./site";

const access = [
  {
    href: "/loket",
    title: "Loket Mandiri",
    desc: "Pilih layanan, isi data diri, lalu cetak nomor antrean.",
    Icon: ClipboardPenLine,
    theme: "blue",
  },
  {
    href: "/monitor",
    title: "Monitor Antrian",
    desc: "Ikuti panggilan nomor Anda di ruang tunggu.",
    Icon: Monitor,
    theme: "green",
  },
  {
    href: "/admin",
    title: "Ruang admin",
    desc: "Panggil pengunjung dan lihat rekap pelayanan.",
    Icon: LayoutDashboard,
    theme: "orange",
  },
];
export function Landing() {
  return (
    <>
      <Header />
      <main id="utama" className="home">
        <section className="container sumping-welcome">
          <div>
            <h1>
              Wilujeng Sumping,
              <br />
              <em>Baraya.</em>
            </h1>
            <p>
              Selamat datang di BPS Kota Tasikmalaya. Melalui Sumping, Sentra
              Unit Mandiri Pelayanan Informasi Pengunjung, Anda dapat
              mendaftarkan kunjungan dan mengikuti panggilan pelayanan.
            </p>
          </div>
          <Image
            src="/media/pegawai-bps.webp"
            alt="Pegawai BPS Kota Tasikmalaya berfoto bersama di depan kantor"
            width={1600}
            height={901}
            sizes="(max-width: 700px) 92vw, 50vw"
            preload
          />
        </section>
        <section id="akses" className="destination-band">
          <div className="container">
            <h2>Pilih tujuan Anda</h2>
            <div className="home-access">
              {access.map(({ href, title, desc, Icon, theme }) => (
                <Link
                  href={href}
                  key={href}
                  className={"destination-card tone-" + theme}
                >
                  <span className="card-icon">
                    <Icon size={26} />
                  </span>
                  <ArrowUpRight size={22} />
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
