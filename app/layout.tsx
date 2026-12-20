import type { Metadata } from "next";
import { Providers } from "@/components/site";
import "./globals.css";
import "./sumping.css";
import "./monitor.css";

export const metadata: Metadata = {
  title: {
    default: "Sumping · BPS Kota Tasikmalaya",
    template: "%s · Sumping BPS Kota Tasikmalaya",
  },
  description:
    "Sentra Unit Mandiri Pelayanan Informasi Pengunjung BPS Kota Tasikmalaya. Daftarkan kunjungan dan pantau panggilan antrean Anda.",
  icons: { icon: "/icon.png" },
};
const theme = `try{document.documentElement.classList.toggle('dark',localStorage.getItem('sumping-theme')==='dark')}catch{}`;
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        <a href="#utama" className="skip-link">
          Lewati ke konten
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
