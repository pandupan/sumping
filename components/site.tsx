"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { create } from "zustand";
import {
  ArrowUpRight,
  Clock3,
  LogIn,
  CircleUserRound,
  Mail,
  MapPin,
  Menu,
  Moon,
  Phone,
  Play,
  RotateCw,
  Sun,
  X,
} from "lucide-react";

import { authClient } from "@/lib/auth-client";

export const profileUrl = "https://ppid.bps.go.id/?mfd=3278";
const useTheme = create<{ dark: boolean; toggle: () => void }>((set) => ({
  dark: false,
  toggle: () => {
    const dark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("sumping-theme", dark ? "dark" : "light");
    } catch {}
    set({ dark });
  },
}));
export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== "sumping-theme" && event.key !== null) return;
      const dark = event.newValue === "dark";
      document.documentElement.classList.toggle("dark", dark);
      useTheme.setState({ dark });
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 0 },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </QueryClientProvider>
  );
}
export function ThemeButton() {
  const toggle = useTheme((s) => s.toggle);
  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      aria-label="Ganti tema terang atau gelap"
      title="Ganti tema"
      onClick={toggle}
    >
      <Moon className="when-light" size={19} />
      <Sun className="when-dark" size={19} />
    </button>
  );
}
export function Brand() {
  return (
    <Link
      className="brand"
      href="/"
      aria-label="Sumping · Beranda BPS Kota Tasikmalaya"
    >
      <Image
        className="official-logo"
        src="/media/bps-tasikmalaya.webp"
        alt="Badan Pusat Statistik Kota Tasikmalaya"
        width={200}
        height={34}
        preload
      />
    </Link>
  );
}
export function WbkLogo() {
  return (
    <Image
      src="/media/wbk.webp"
      alt="WBK · Wilayah Bebas dari Korupsi"
      width={40}
      height={40}
    />
  );
}

export function ServiceBadges({ withWbk = true }: { withWbk?: boolean }) {
  return (
    <div className="service-badges" aria-label="Identitas pelayanan">
      <Image
        src="/media/berakhlak.webp"
        alt="BerAKHLAK"
        width={90}
        height={33}
      />
      <Image
        src="/media/bangga-melayani-bangsa.webp"
        alt="Bangga Melayani Bangsa"
        width={74}
        height={32}
      />
      {withWbk && <WbkLogo />}
    </div>
  );
}
const navigation = [
  ["Beranda", "/"],
  ["Loket Mandiri", "/loket"],
  ["Monitor Antrian", "/monitor"],
];

export function Header() {
  const path = usePathname();
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false);
  return (
    <header
      className="site-header"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <div className="container header-inner">
        <div className="public-brand-group">
          <Brand />
          {path === "/" && <ServiceBadges />}
        </div>
        <nav className="top-nav" aria-label="Navigasi utama">
          {navigation.map(([label, url]) => (
            <Link
              key={url}
              href={url}
              aria-current={
                path === url || (url === "/loket" && path === "/buku-tamu")
                  ? "page"
                  : undefined
              }
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <Clock />
          <ThemeButton />
          {session?.user ? (
            <Link
              className="icon-btn"
              href="/admin"
              aria-label="Profil administrator"
            >
              <CircleUserRound size={22} />
            </Link>
          ) : (
            <Link className="btn btn-outline login-link" href="/masuk">
              <LogIn size={16} /> Login
            </Link>
          )}
          <button
            type="button"
            className="icon-btn menu-mobile"
            aria-expanded={open}
            aria-controls="nav-mobile"
            aria-label={open ? "Tutup navigasi" : "Buka navigasi"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
      {open && (
        <nav
          id="nav-mobile"
          className="mobile-links"
          aria-label="Navigasi seluler"
        >
          {navigation.map(([label, url]) => (
            <Link key={url} href={url} onClick={() => setOpen(false)}>
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
export function Footer() {
  const links = [
    ["ASEAN Stats", "https://www.aseanstats.org/"],
    ["LPSE BPS", "https://lpse.bps.go.id/"],
    ["Politeknik Statistika STIS", "https://www.stis.ac.id/"],
    ["Pusdiklat BPS", "https://pusdiklat.bps.go.id/"],
    ["JDIH BPS", "https://jdih.bps.go.id/"],
  ];
  return (
    <footer className="site-footer">
      <div className="container footer-main">
        <section className="footer-contact" aria-labelledby="footer-bps">
          <div className="footer-brand">
            <Image src="/icon.png" alt="" width={58} height={58} />
            <h2 id="footer-bps">BADAN PUSAT STATISTIK</h2>
          </div>
          <p className="footer-office">BPS Kota Tasikmalaya</p>
          <address>
            <span>
              <MapPin size={18} />
              Jl. Sukarindik No. 71, Tasikmalaya 46151, Jawa Barat
            </span>
            <a href="mailto:bps3278@bps.go.id">
              <Mail size={18} /> bps3278@bps.go.id
            </a>
            <a href="tel:+62265346022">
              <Phone size={18} /> +62 265 346022
            </a>
            <span className="footer-fax">Fax +62 265 346031</span>
          </address>
          <div className="footer-values" aria-label="Nilai dan komitmen BPS">
            <Image
              src="/media/berakhlak.webp"
              alt="BerAKHLAK"
              width={160}
              height={59}
            />
            <Image
              src="/media/bangga-melayani-bangsa.webp"
              alt="Bangga Melayani Bangsa"
              width={122}
              height={54}
            />
            <Image src="/media/wbk.webp" alt="WBK" width={45} height={45} />
          </div>
          <a
            className="footer-link-index"
            href="https://tasikmalayakota.bps.go.id/id/tautan"
          >
            Manual · S&K · Daftar Tautan <ArrowUpRight size={15} />
          </a>
        </section>
        <nav className="footer-links" aria-label="Tentang BPS">
          <h2>Tentang Kami</h2>
          <a
            href="https://ppid.bps.go.id/app/konten/3278/Profil-BPS.html"
            target="_blank"
            rel="noreferrer"
          >
            Profil BPS <ArrowUpRight size={14} />
          </a>
          <a href={profileUrl} target="_blank" rel="noreferrer">
            PPID <ArrowUpRight size={14} />
          </a>
          <Link href="/loket">Loket Mandiri</Link>
          <Link href="/monitor">Monitor Antrian</Link>
        </nav>
        <nav className="footer-links" aria-label="Tautan lainnya">
          <h2>Tautan Lainnya</h2>
          {links.map(([name, url]) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              {name} <ArrowUpRight size={14} />
            </a>
          ))}
        </nav>
      </div>
      <div className="container footer-bottom">
        <p>Hak Cipta © Badan Pusat Statistik</p>
        <nav
          className="footer-social"
          aria-label="Media sosial BPS Kota Tasikmalaya"
        >
          <a
            className="social-facebook"
            href="https://www.facebook.com/925608780980127"
            aria-label="Facebook BPS Kota Tasikmalaya"
            target="_blank"
            rel="noreferrer"
          >
            <span
              className="social-mark social-facebook-mark"
              aria-hidden="true"
            >
              f
            </span>
          </a>
          <a
            className="social-instagram"
            href="https://www.instagram.com/tasikmalayakota_bps/"
            aria-label="Instagram BPS Kota Tasikmalaya"
            target="_blank"
            rel="noreferrer"
          >
            <span className="social-mark" aria-hidden="true">
              ◎
            </span>
          </a>
          <a
            className="social-x"
            href="https://www.twitter.com/bps_statistics"
            aria-label="X BPS"
            target="_blank"
            rel="noreferrer"
          >
            <span aria-hidden="true">𝕏</span>
          </a>
          <a
            className="social-youtube"
            href="https://www.youtube.com/channel/UC8BOMS0s8nsmm7l5GSm0Erw"
            aria-label="YouTube BPS Kota Tasikmalaya"
            target="_blank"
            rel="noreferrer"
          >
            <Play size={20} fill="currentColor" />
          </a>
        </nav>
      </div>
    </footer>
  );
}
export function Clock({ withDate = false }: { withDate?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="clock">
      <Clock3 size={15} />
      {now
        ? [
            withDate &&
              now.toLocaleDateString("id-ID", {
                weekday: "long",
                day: "numeric",
                month: "long",
                timeZone: "Asia/Jakarta",
              }),
            now.toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
              timeZone: "Asia/Jakarta",
            }) + " WIB",
          ]
            .filter(Boolean)
            .join(" · ")
        : "Waktu Indonesia Barat"}
    </span>
  );
}
export function Notice({
  children,
  retry,
}: {
  children: React.ReactNode;
  retry?: () => void;
}) {
  return (
    <div role="alert" className="notice">
      {children}
      {retry && (
        <button type="button" className="text-btn" onClick={retry}>
          <RotateCw size={14} />
          Coba lagi
        </button>
      )}
    </div>
  );
}
