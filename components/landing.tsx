"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ClipboardPenLine,
  FileText,
  LayoutDashboard,
  Monitor,
  Play,
} from "lucide-react";
import { Footer, Header } from "./site";

const access = [
  {
    href: "/loket",
    title: "Loket mandiri",
    desc: "Pilih layanan, isi data diri, lalu cetak nomor antrean.",
    Icon: ClipboardPenLine,
    theme: "blue",
  },
  {
    href: "/monitor",
    title: "Monitor antrean",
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
const organisations = [
  {
    name: "Pemerintah Provinsi Jawa Barat",
    image: "jawa-barat.webp",
    url: "https://jabarprov.go.id/",
  },
  {
    name: "Pemerintah Kota Tasikmalaya",
    image: "kota-tasikmalaya.webp",
    url: "https://portal.tasikmalayakota.go.id/",
  },
  {
    name: "Universitas Siliwangi",
    image: "universitas-siliwangi.webp",
    url: "https://unsil.ac.id/2024/07/22/bps-kota-tasikmalaya-berikan-pembekalan-ilmu-kepada-agen-statistik-universitas-siliwangi/",
  },
  {
    name: "Pojok Statistik",
    image: "pojok-statistik.svg",
    url: "https://pojokstatistik.bps.go.id/",
  },
  {
    name: "Sensus Ekonomi 2026",
    image: "sensus-ekonomi.webp",
    url: "https://se2026.bps.go.id/",
  },
  {
    name: "Sensus Pertanian 2023",
    image: "st2023.webp",
    url: "https://sensus.bps.go.id/main/index/st2023",
  },
];
const ppid = "https://ppid.bps.go.id/app/3278/";
const products = [
  {
    title: "Informasi berkala",
    text: "Telusuri informasi yang diumumkan secara rutin, termasuk rencana dan laporan kinerja BPS.",
    href: ppid + "berkala",
    art: "arsip-3d.webp",
    color: "ice",
  },
  {
    title: "Informasi setiap saat",
    text: "Temukan dokumen publik dan informasi kelembagaan yang dapat diakses ketika dibutuhkan.",
    href: ppid + "setiap_saat",
    art: "buku-3d.webp",
    color: "lilac",
  },
  {
    title: "Permohonan informasi",
    text: "Ajukan permintaan informasi publik kepada PPID dan ikuti prosedur layanannya.",
    href: ppid + "pengajuan_informasi",
    art: "informasi-3d.webp",
    color: "peach",
  },
];
const insights = [
  {
    number: "759.370",
    unit: "jiwa",
    title: "Penduduk Kota Tasikmalaya",
    text: "Proyeksi pertengahan 2025 mencatat 759.370 penduduk, naik 1,24 persen dari tahun sebelumnya.",
    page: 9,
    pdf: 29,
  },
  {
    number: "62,46",
    unit: "%",
    title: "Pekerja di sektor jasa",
    text: "Pada Agustus 2025, sektor jasa menyerap bagian terbesar penduduk usia 15 tahun ke atas yang bekerja.",
    page: 15,
    pdf: 35,
  },
  {
    number: "869",
    unit: "RW",
    title: "Lingkungan rukun warga",
    text: "Pada 2025, Kota Tasikmalaya memiliki 869 rukun warga dan 3.663 rukun tetangga.",
    page: 5,
    pdf: 25,
  },
];
const missions = [
  "Menyediakan data statistik berkualitas dan insight untuk perumusan kebijakan dan pengambilan keputusan.",
  "Menguatkan kepemimpinan BPS dalam penyelenggaraan Sistem Statistik Nasional (SSN).",
  "Menguatkan kapasitas kelembagaan statistik yang efektif dan efisien.",
];
function Film() {
  const [playing, play] = useState(false);
  return (
    <div className="welcome-film">
      {playing ? (
        <iframe
          title="Bermakna — BPS Kota Tasikmalaya"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          src="https://www.youtube.com/embed/NLlf0izCsRo?autoplay=1&rel=0&playsinline=1"
        />
      ) : (
        <button
          type="button"
          className="film-poster"
          onClick={() => play(true)}
          aria-label="Putar Bermakna, video BPS Kota Tasikmalaya"
        >
          <Image
            src="/media/bermakna.webp"
            alt=""
            fill
            sizes="(max-width: 1440px) 92vw, 1280px"
            priority
          />
          <span className="film-info">
            <small>BPS Kota Tasikmalaya</small>
            <strong>Bermakna</strong>
          </span>
          <span className="film-play">
            <Play fill="currentColor" size={24} />
          </span>
        </button>
      )}
    </div>
  );
}
export function Landing() {
  const reduce = useReducedMotion();
  return (
    <>
      <Header />
      <main id="utama" className="home">
        <section className="container welcome">
          <motion.div
            initial={reduce ? false : { y: 12 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="welcome-copy"
          >
            <h1>
              Wilujeng Sumping,
              <br />
              <span>Baraya.</span>
            </h1>
            <p>
              Selamat datang di BPS Kota Tasikmalaya. <strong>Sumping</strong>,
              Sentra Unit Mandiri Pelayanan Informasi Pengunjung, menghubungkan
              Anda dengan layanan statistik di kantor kami.
            </p>
            <div className="welcome-actions">
              <Link className="round-cta" href="/loket">
                Mulai kunjungan <ArrowRight size={18} />
              </Link>
              <a href="#akses" className="round-secondary">
                Jelajahi layanan <ArrowDown size={16} />
              </a>
            </div>
          </motion.div>
          <Film />
        </section>
        <section id="akses" className="container home-block">
          <div className="home-intro">
            <h2>Pilih tujuan Anda.</h2>
            <p>
              Mulai di loket mandiri atau pantau panggilan dari ruang tunggu.
            </p>
          </div>
          <div className="home-access">
            {access.map(({ href, title, desc, Icon, theme }) => (
              <Link
                href={href}
                key={href}
                className={"home-access-card tone-" + theme}
              >
                <span className="card-icon">
                  <Icon size={24} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>
                <ArrowUpRight size={20} />
              </Link>
            ))}
          </div>
        </section>
        <section className="logo-section">
          <div className="container">
            <h2>Mitra dan kegiatan statistik</h2>
            <div className="organisation-logos">
              {organisations.map((o) => (
                <a key={o.name} href={o.url} target="_blank" rel="noreferrer">
                  <Image
                    src={"/media/" + o.image}
                    unoptimized={o.image.endsWith("svg")}
                    alt=""
                    width={94}
                    height={50}
                  />
                  <span>{o.name}</span>
                </a>
              ))}
            </div>
          </div>
        </section>
        <section id="profil" className="mission-band">
          <div className="container">
            <div className="mission-intro">
              <div>
                <p className="home-label">Visi BPS 2025–2029</p>
                <h2>
                  Lembaga yang independen, tepercaya, dan berperan aktif dalam
                  mendukung perumusan kebijakan berbasis data bersama Indonesia
                  Maju menuju Indonesia Emas 2045.
                </h2>
              </div>
              <motion.div
                className="mission-art"
                animate={reduce ? {} : { y: [0, -9, 0] }}
                transition={{
                  duration: 6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <Image
                  src="/media/gedung-3d.webp"
                  alt="Ilustrasi tiga dimensi kantor BPS Kota Tasikmalaya"
                  width={750}
                  height={500}
                />
              </motion.div>
            </div>
            <div className="mission-list">
              <h3>Misi BPS</h3>
              {missions.map((m) => (
                <p key={m}>{m}</p>
              ))}
            </div>
          </div>
        </section>
        <section id="produk" className="container home-block">
          <div className="home-intro">
            <h2>Produk informasi publik.</h2>
            <a
              className="section-link"
              href="https://ppid.bps.go.id/?mfd=3278"
              target="_blank"
              rel="noreferrer"
            >
              Portal PPID <ArrowUpRight size={16} />
            </a>
          </div>
          <div className="product-grid">
            {products.map((product) => (
              <motion.a
                href={product.href}
                target="_blank"
                rel="noreferrer"
                key={product.title}
                whileHover={reduce ? {} : { y: -5 }}
                className={"product-card " + product.color}
              >
                <div className="product-art">
                  <motion.div
                    initial={false}
                    whileInView={
                      reduce ? {} : { y: [5, -4, 0], rotate: [-2, 2, 0] }
                    }
                    transition={{ duration: 1.2 }}
                    viewport={{ once: true }}
                  >
                    <Image
                      width={145}
                      height={145}
                      alt=""
                      src={"/media/" + product.art}
                    />
                  </motion.div>
                </div>
                <h3>{product.title}</h3>
                <p>{product.text}</p>
                <span className="product-link">
                  Buka di PPID <ArrowUpRight size={15} />
                </span>
              </motion.a>
            ))}
          </div>
        </section>
        <section id="statda" className="insights-band">
          <div className="container">
            <p className="home-label">Statistik daerah</p>
            <div className="home-intro">
              <h2>Tahukah Anda?</h2>
              <p>Potret Kota Tasikmalaya dalam angka.</p>
            </div>
            <div className="insight-grid">
              {insights.map((item) => (
                <article className="insight-card" key={item.page}>
                  <p className="metric">
                    {item.number}
                    <small>{item.unit}</small>
                  </p>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  <a
                    href={
                      "/publikasi/statistik-daerah-kota-tasikmalaya-2026.pdf#page=" +
                      item.pdf
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    <FileText size={15} />
                    <span>
                      Statistik Daerah Kota Tasikmalaya 2026, hlm. {item.page}
                    </span>
                    <ArrowUpRight size={14} />
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
