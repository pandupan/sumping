"use client";

import { useDeferredValue, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { Download, Printer, Search } from "lucide-react";
import {
  code,
  dateLabel,
  periodLabels,
  statusLabel,
  type Period,
} from "@/lib/domain";
import { request } from "@/lib/client";
import type { Report } from "@/lib/report";
import { Notice } from "./site";
import { Pager } from "./pager";
import { Analytics, minutes } from "./analytics";
import { Stats, Trend } from "./admin-queue";

type Row = Report["rows"][number];
const features = tableFeatures({});
const h = createColumnHelper<typeof features, Row>();
const columns = h.columns([
  h.accessor("number", {
    header: "Nomor",
    cell: (c) => <b className="ticket-code">{code(c.getValue())}</b>,
  }),
  h.accessor("createdAt", {
    header: "Waktu daftar",
    cell: (c) => (
      <>
        {dateLabel(c.row.original.day)}
        <small className="table-sub">{c.getValue().slice(11, 16)} WIB</small>
      </>
    ),
  }),
  h.accessor("name", { header: "Pengunjung" }),
  h.accessor("serviceName", { header: "Layanan" }),
  h.accessor("purpose", {
    header: "Keperluan",
    cell: (c) =>
      c.row.original.detail ? (
        <details>
          <summary>{c.getValue()}</summary>
          <p className="complaint-detail">{c.row.original.detail}</p>
          <small>
            {[c.row.original.phone, c.row.original.email]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </details>
      ) : (
        c.getValue()
      ),
  }),
  h.accessor("institution", {
    header: "Instansi",
    cell: (c) => c.getValue() || "—",
  }),
  h.accessor("waitSeconds", {
    header: "Waktu tunggu",
    cell: (c) => minutes(c.getValue()),
  }),
  h.accessor("serviceSeconds", {
    header: "Durasi layanan",
    cell: (c) => minutes(c.getValue()),
  }),
  h.accessor("status", {
    header: "Status",
    cell: (c) => (
      <span className={"badge " + c.getValue()}>
        {statusLabel[c.getValue()]}
      </span>
    ),
  }),
]);
function VisitTable({ data }: { data: Row[] }) {
  const table = useTable({ features, columns, data });
  return (
    <div className="table-wrap">
      <table>
        <thead>
          {table.getHeaderGroups().map((g) => (
            <tr key={g.id}>
              {g.headers.map((c) => (
                <th key={c.id}>
                  <table.FlexRender header={c} />
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id}>
              {r.getAllCells().map((c) => (
                <td key={c.id}>
                  <table.FlexRender cell={c} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function ReportsView({ day }: { day: string }) {
  const [period, setPeriod] = useState<Period>("day"),
    [anchor, setAnchor] = useState(day),
    [term, setTerm] = useState(""),
    [page, setPage] = useState(1);
  const text = useDeferredValue(term),
    params = new URLSearchParams({
      period,
      anchor,
      q: text,
      page: String(page),
    }).toString();
  const q = useQuery({
    queryKey: ["admin", "report", params],
    queryFn: () => request<Report>("/api/admin/report?" + params),
  });
  const data = q.data,
    counts = data?.counts ?? {};
  const caption = data?.range
    ? dateLabel(data.range.start) +
      (data.range.start !== data.range.end
        ? " – " + dateLabel(data.range.end)
        : "")
    : "Seluruh riwayat Sumping";
  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">
            <i /> Riwayat pelayanan
          </p>
          <h1>Rekap kunjungan</h1>
          <p>Tinjau antrean berdasarkan periode dan tanggal acuan.</p>
        </div>
        <div className="header-actions">
          <a
            className="btn btn-outline"
            target="_blank"
            rel="noreferrer"
            href={"/admin/cetak?" + params}
          >
            <Printer size={16} /> Cetak / PDF
          </a>
          <a className="btn btn-primary" href={"/api/admin/export?" + params}>
            <Download size={16} /> Ekspor CSV
          </a>
        </div>
      </div>
      <div className="filters panel">
        <label className="field">
          Periode
          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value as Period);
              setPage(1);
            }}
          >
            {Object.entries(periodLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {period !== "all" && (
          <label className="field">
            Tanggal acuan
            <input
              type="date"
              required
              value={anchor}
              onChange={(e) => {
                if (e.target.value) {
                  setAnchor(e.target.value);
                  setPage(1);
                }
              }}
            />
          </label>
        )}
        <label className="field filter-search">
          Cari kunjungan
          <span className="search-input">
            <Search size={15} />
            <input
              type="search"
              value={term}
              maxLength={100}
              placeholder="Nomor, nama, layanan, atau keperluan"
              onChange={(e) => {
                setTerm(e.target.value);
                setPage(1);
              }}
            />
          </span>
        </label>
      </div>
      {q.error && <Notice retry={() => q.refetch()}>{q.error.message}</Notice>}
      {q.isPending && <p role="status">Memuat rekap…</p>}
      {data && (
        <>
          <Stats
            total={data.total}
            waiting={counts.waiting ?? 0}
            active={(counts.called ?? 0) + (counts.serving ?? 0)}
            done={counts.done ?? 0}
          />
          <Analytics data={data} />
          <div className="queue-grid">
            <Trend data={data.trend} caption={caption} />
            <Trend
              data={data.byHour}
              title="Jam sibuk pelayanan"
              caption="Distribusi jam kedatangan (WIB)"
            />
          </div>
          <section className="panel">
            <div className="panel-title">
              <h2>Daftar kunjungan</h2>
              <p>
                {data.total} kunjungan · {caption}
              </p>
            </div>
            {data.rows.length ? (
              <VisitTable data={data.rows} />
            ) : (
              <div className="empty">
                Tidak ada kunjungan yang sesuai dengan filter.
              </div>
            )}
            <Pager page={data.page} pages={data.pages} go={setPage} />
          </section>
        </>
      )}
    </>
  );
}
