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
  Menu,
  Moon,
  RotateCw,
  Sun,
  X,
} from "lucide-react";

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
        src="/media/bps-mark.webp"
        alt=""
        width={46}
        height={38}
        priority
      />
      <span>
        <strong>
          Sumping<span className="brand-period">.</span>
        </strong>
        <small>BPS Kota Tasikmalaya</small>
      </span>
    </Link>
  );
}
export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header
      className="site-header"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <div className="container header-inner">
        <Brand />
        <nav className="top-nav" aria-label="Navigasi utama">
          <Link aria-current={path === "/" ? "page" : undefined} href="/">
            Beranda
          </Link>
          <Link href="/#akses">Layanan</Link>
          <Link href="/#produk">Produk PPID</Link>
          <Link href="/#statda">Statistik daerah</Link>
        </nav>
        <div className="header-actions">
          <ThemeButton />
          <Link className="btn btn-outline login-link" href="/admin">
            <LogIn size={16} /> Masuk admin
          </Link>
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
          {[
            ["Beranda", "/"],
            ["Layanan", "/#akses"],
            ["Produk PPID", "/#produk"],
            ["Statistik daerah", "/#statda"],
          ].map(([label, url]) => (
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
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Image
            className="official-logo"
            src="/media/bps-tasikmalaya.webp"
            alt="Badan Pusat Statistik Kota Tasikmalaya"
            width={200}
            height={38}
          />
          <p>Sumping · Sentra Unit Mandiri Pelayanan Informasi Pengunjung</p>
        </div>
        <div>
          <h2>Layanan</h2>
          <Link href="/loket">Loket mandiri</Link>
          <Link href="/monitor">Monitor antrean</Link>
          <a href={profileUrl} target="_blank" rel="noreferrer">
            PPID BPS Kota Tasikmalaya <ArrowUpRight size={13} />
          </a>
        </div>
        <div>
          <h2>Media sosial</h2>
          {[
            ["Instagram", "https://www.instagram.com/tasikmalayakota_bps/"],
            ["Facebook", "https://www.facebook.com/tasikmalayakota.bps/"],
            ["YouTube", "https://www.youtube.com/@bpskotatasikmalaya3278"],
          ].map(([name, url]) => (
            <a key={name} href={url} target="_blank" rel="noreferrer">
              {name} <ArrowUpRight size={13} />
            </a>
          ))}
        </div>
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
