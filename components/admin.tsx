"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BookOpen,
  ContactRound,
  ChartNoAxesColumn,
  ClipboardPenLine,
  LogOut,
  Megaphone,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Brand, Clock, Notice, ThemeButton } from "./site";
import { QueueView } from "./admin-queue";
import { ReportsView } from "./admin-reports";
import { OfficersView } from "./admin-officers";
import { ServicesView } from "./admin-services";

const nav = [
  {
    key: "antrean",
    title: "Panggil antrean",
    Icon: Megaphone,
    href: "/admin/antrean",
  },
  {
    key: "rekap",
    title: "Rekap kunjungan",
    Icon: ChartNoAxesColumn,
    href: "/admin/rekap",
  },
  {
    key: "layanan",
    title: "Menu layanan",
    Icon: BookOpen,
    href: "/admin/layanan",
  },
  { key: "petugas", title: "Petugas pelayanan", Icon: ContactRound, href: "/admin/petugas" },
];
export function Admin({
  section: route,
  day,
}: {
  section: string;
  day: string;
}) {
  const section = route || "antrean";
  const [small, setSmall] = useState(false),
    [error, setError] = useState("");
  const client = useQueryClient();
  async function logout() {
    try {
      const res = await authClient.signOut();
      if (res.error) throw new Error();
      client.clear();
      window.location.replace("/masuk");
    } catch {
      setError("Gagal keluar. Periksa koneksi, lalu coba lagi.");
    }
  }
  return (
    <div className={"admin-shell" + (small ? " compact" : "")}>
      <aside className="sidebar">
        <div className="side-brand">
          <Brand />
        </div>
        <div className="side-caption">Ruang kerja</div>
        <nav aria-label="Administrasi" className="side-nav">
          {nav.map(({ key, title, Icon, href }) => (
            <Link
              key={key}
              href={href}
              aria-current={section === key ? "page" : undefined}
              title={title}
            >
              <Icon size={18} />
              <span>{title}</span>
            </Link>
          ))}
        </nav>
        <div className="side-caption">Akses publik</div>
        <nav className="side-nav public-nav" aria-label="Halaman publik">
          <Link href="/loket" target="_blank" title="Loket mandiri">
            <ClipboardPenLine size={17} />
            <span>Loket mandiri</span>
            <ArrowUpRight size={13} />
          </Link>
          <Link href="/monitor" target="_blank" title="Monitor antrean">
            <Monitor size={17} />
            <span>Monitor antrean</span>
            <ArrowUpRight size={13} />
          </Link>
        </nav>
        <div className="side-user">
          <span className="avatar">AD</span>
          <div>
            <strong>Administrator</strong>
            <small>BPS Kota Tasikmalaya</small>
          </div>
          <button
            onClick={logout}
            className="icon-btn"
            aria-label="Keluar dari akun"
            title="Keluar"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-bar">
          <div>
            <button
              onClick={() => setSmall(!small)}
              className="icon-btn sidebar-toggle"
              aria-label="Ubah lebar navigasi"
            >
              {small ? (
                <PanelLeftOpen size={18} />
              ) : (
                <PanelLeftClose size={18} />
              )}
            </button>
            <span>Ruang admin</span>
            <b>/</b>
            <strong>{nav.find((n) => n.key === section)?.title}</strong>
          </div>
          <div>
            <Clock />
            <ThemeButton />
            <button
              className="icon-btn mobile-logout"
              aria-label="Keluar"
              onClick={logout}
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>
        <main id="utama" className="admin-content">
          {error && <Notice>{error}</Notice>}
          {section === "rekap" ? (
            <ReportsView day={day} />
          ) : section === "layanan" ? (
            <ServicesView />
          ) : section === "petugas" ? (
            <OfficersView />
          ) : (
            <QueueView />
          )}
        </main>
      </div>
    </div>
  );
}
