import { Suspense } from "react";
import Image from "next/image";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminSession } from "@/lib/auth";
import {
  code,
  dateLabel,
  periodBounds,
  periodLabels,
  statusLabel,
} from "@/lib/domain";
import { printableRows, reportParams } from "@/lib/report";
import { PrintButton } from "@/components/print-button";

export const metadata = {
  title: "Cetak rekap kunjungan",
  robots: { index: false },
};
type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
async function Sheet({ searchParams }: Props) {
  if (!(await adminSession(await headers()))) redirect("/masuk");
  const url = new URL("http://localhost");
  for (const [k, v] of Object.entries(await searchParams))
    if (typeof v === "string") url.searchParams.set(k, v);
  const p = reportParams(url),
    range = periodBounds(p.period, p.anchor),
    rows = await printableRows(p);
  return (
    <main id="utama" className="print-report">
      <div className="report-letterhead">
        <Image
          src="/media/bps-tasikmalaya.webp"
          alt="Badan Pusat Statistik Kota Tasikmalaya"
          width={210}
          height={40}
        />
        <PrintButton />
      </div>
      <h1>Rekap kunjungan Sumping</h1>
      <p>
        {periodLabels[p.period]}
        {range &&
          " · " +
            dateLabel(range.start) +
            (range.start === range.end
              ? ""
              : " – " + dateLabel(range.end))}{" "}
        · {rows.length} kunjungan
      </p>
      {p.q && <p>Pencarian “{p.q}”</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {[
                "Tanggal",
                "Nomor",
                "Pengunjung",
                "Layanan",
                "Keperluan",
                "Daftar (WIB)",
                "Panggil (WIB)",
                "Tunggu (detik)",
                "Layanan (detik)",
                "Status",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.day}</td>
                <td>{code(r.number)}</td>
                <td>{r.name}</td>
                <td>{r.serviceName}</td>
                <td>{r.purpose}</td>
                <td>{r.createdAt.slice(11, 16)}</td>
                <td>{r.calledAt?.slice(11, 16) || "—"}</td>
                <td>{r.waitSeconds ?? "—"}</td>
                <td>{r.serviceSeconds ?? "—"}</td>
                <td>{statusLabel[r.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>Tidak ada kunjungan pada pilihan ini.</p>}
    </main>
  );
}
export default function Page(props: Props) {
  return (
    <Suspense
      fallback={
        <main id="utama" className="container workspace">
          Menyiapkan rekap…
        </main>
      }
    >
      <Sheet {...props} />
    </Suspense>
  );
}
