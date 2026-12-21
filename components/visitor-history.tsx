"use client";
import { useDeferredValue, useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  TableCell,
} from "./ui/table";
import { Pager } from "./pager";
import { Notice } from "./site";
import { request } from "@/lib/client";
import type { History } from "@/lib/history";

function Portrait({ name, url }: { name: string; url?: string }) {
  const [broken, setBroken] = useState(false);
  return url && !broken ? (
    <Image
      className="history-photo"
      alt=""
      width={36}
      height={36}
      unoptimized
      loading="lazy"
      src={url}
      onError={() => setBroken(true)}
    />
  ) : (
    <span className="avatar">
      {name.trim().slice(0, 1).toUpperCase() || "•"}
    </span>
  );
}
export function VisitorHistory({ kind }: { kind: "guest" | "partner" }) {
  const [page, go] = useState(1),
    [q, search] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState("");
  const term = useDeferredValue(q);
  const params = new URLSearchParams({
    kind,
    page: String(page),
    q: term,
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  }).toString();
  const result = useQuery({
    queryKey: ["history", params],
    queryFn: () => request<History>("/api/history?" + params),
    refetchInterval: 15000,
  });
  const data = result.data;
  return (
    <section className="panel legacy-history">
      <div className="panel-title">
        <h2>Riwayat kunjungan {kind === "guest" ? "tamu" : "mitra"}</h2>
        <p>
          Daftar pengunjung yang sudah mengisi{" "}
          {kind === "guest" ? "Buku Tamu" : "Buku Mitra"}.
        </p>
      </div>
      <div className="history-filters">
        <label className="field">
          Cari kunjungan
          <input
            type="search"
            maxLength={80}
            placeholder="Nama atau keperluan"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              go(1);
            }}
          />
        </label>
        <label className="field">
          Dari tanggal
          <input
            type="date"
            max={to || undefined}
            value={from}
            onChange={(e) => {
              start(e.target.value);
              go(1);
            }}
          />
        </label>
        <label className="field">
          Sampai tanggal
          <input
            type="date"
            min={from || undefined}
            value={to}
            onChange={(e) => {
              end(e.target.value);
              go(1);
            }}
          />
        </label>
      </div>
      {result.isPending && (
        <p className="empty" role="status">
          Memuat riwayat…
        </p>
      )}
      {result.error && (
        <Notice retry={() => result.refetch()}>{result.error.message}</Notice>
      )}
      {data && (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pengunjung</TableHead>
                <TableHead>Tanggal & waktu (WIB)</TableHead>
                {kind === "guest" && (
                  <>
                    <TableHead>Instansi</TableHead>
                    <TableHead>Pekerjaan</TableHead>
                  </>
                )}
                <TableHead>Keperluan</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((r) => (
                <TableRow key={(r.source ?? kind) + "/" + r.id}>
                  <TableCell>
                    <span className="history-person">
                      <Portrait
                        name={r.name || ""}
                        url={
                          r.photo
                            ? "/api/history/photo?kind=" +
                              kind +
                              "&id=" +
                              r.id +
                              (r.source ? "&source=" + r.source : "")
                            : undefined
                        }
                      />
                      {r.name || "Mitra"}
                    </span>
                  </TableCell>
                  <TableCell>{r.time}</TableCell>
                  {kind === "guest" && (
                    <>
                      <TableCell>{r.institution}</TableCell>
                      <TableCell>{r.occupation}</TableCell>
                    </>
                  )}
                  <TableCell>{r.purpose}</TableCell>
                </TableRow>
              ))}
              {!data.rows.length && (
                <TableRow>
                  <TableCell colSpan={kind === "guest" ? 5 : 3}>
                    <div className="empty">
                      Belum ada kunjungan yang sesuai.
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <Pager page={data.page} pages={data.pages} go={go} />
        </>
      )}
    </section>
  );
}
