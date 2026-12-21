"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BellRing,
  CircleCheck,
  Clock3,
  CornerUpLeft,
  Megaphone,
  RotateCw,
  SkipForward,
  Ticket,
  Trash2,
  Users,
} from "lucide-react";
import { request } from "@/lib/client";
import { code, dateLabel, statusLabel } from "@/lib/domain";
import type { QueueState } from "@/lib/queue";
import type { Report } from "@/lib/report";
import { Notice } from "./site";

export function Stats({
  total,
  waiting,
  active,
  done,
}: {
  total: number;
  waiting: number;
  active: number;
  done: number;
}) {
  const metrics = [
    { title: "Total kunjungan", value: total, Icon: Ticket, tone: "blue" },
    { title: "Menunggu", value: waiting, Icon: Clock3, tone: "orange" },
    { title: "Panggilan aktif", value: active, Icon: Users, tone: "blue" },
    { title: "Selesai", value: done, Icon: CircleCheck, tone: "green" },
  ];
  return (
    <div className="stats">
      {metrics.map(({ title, value, Icon, tone }) => (
        <div className={"stat tone-" + tone} key={title}>
          <div>
            <span>{title}</span>
            <Icon size={17} />
          </div>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
export function Trend({
  data,
  caption,
  title = "Tren kunjungan",
}: {
  data: Report["trend"];
  caption: string;
  title?: string;
}) {
  return (
    <section className="panel chart-panel">
      <div className="panel-title">
        <h2>{title}</h2>
        <p>{caption}</p>
      </div>
      {data.some((r) => r.total > 0) ? (
        <div
          className="chart"
          role="img"
          aria-label={
            "Jumlah kunjungan per periode. " +
            data.map((r) => r.label + " " + r.total).join(", ")
          }
        >
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={data}
              margin={{ top: 9, left: -22, right: 8, bottom: 0 }}
            >
              <CartesianGrid
                stroke="var(--line)"
                vertical={false}
                strokeDasharray="3 4"
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-text)" }}
                tickFormatter={(s) =>
                  s.length === 10 ? s.slice(8) + "/" + s.slice(5, 7) : s
                }
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-text)" }}
              />
              <Tooltip
                cursor={{ fill: "var(--wash)" }}
                contentStyle={{
                  background: "var(--surface)",
                  color: "var(--ink)",
                  border: "1px solid var(--line)",
                  borderRadius: 8,
                }}
              />
              <Bar
                dataKey="total"
                name="Kunjungan"
                fill="var(--brand)"
                radius={[4, 4, 0, 0]}
                maxBarSize={46}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="empty chart-empty">
          <Ticket size={26} />
          <strong>Belum ada kunjungan</strong>
          <span>Grafik akan terisi saat pengunjung mengambil nomor.</span>
        </div>
      )}
    </section>
  );
}
function QueueControl({
  data,
  act,
  busy,
}: {
  data: QueueState;
  act: (action: string, id: number) => void;
  busy: boolean;
}) {
  const current = data.current,
    shown = current ?? data.lastCalled,
    next = data.waiting[0],
    nextId = next?.id;
  return (
    <section className="panel control-panel">
      <div className="panel-title">
        <div className="eyebrow">
          <i /> {current ? "Panggilan aktif" : "Panggilan terakhir"}
        </div>
        <h2>Meja pelayanan</h2>
      </div>
      <div className="control-ticket">
        {shown && <strong>{code(shown.number)}</strong>}
        <span>
          {current?.name ??
            data.lastCalled?.serviceName ??
            "Belum ada panggilan"}
        </span>
        {current ? (
          <small>
            {current.serviceName} · {statusLabel[current.status]}
          </small>
        ) : (
          shown?.calledAt && (
            <small>
              {dateLabel(shown.day)} · {shown.calledAt.slice(11, 16)} WIB
            </small>
          )
        )}
      </div>
      <button
        className="btn btn-primary full"
        disabled={busy || !next}
        onClick={nextId === undefined ? undefined : () => act("next", nextId)}
      >
        <Megaphone size={17} /> Panggil berikutnya
        {next ? " · " + code(next.number) : ""}
      </button>
      {!next && (
        <p className="muted small center">Belum ada nomor yang menunggu.</p>
      )}
      {current && (
        <div className="control-buttons">
          <button
            className="btn btn-outline"
            onClick={() => act("recall", current.id)}
            disabled={busy}
          >
            <RotateCw size={16} /> Panggil ulang
          </button>
          <button
            className="btn btn-primary"
            onClick={() => act("finish", current.id)}
            disabled={busy}
          >
            <CircleCheck size={16} /> Selesaikan pelayanan
          </button>
          <button
            className="text-btn"
            onClick={() => act("skip", current.id)}
            disabled={busy}
          >
            <SkipForward size={16} /> Lewati
          </button>
        </div>
      )}
    </section>
  );
}
export function QueueView() {
  const client = useQueryClient();
  const queue = useQuery({
    queryKey: ["admin", "queue"],
    queryFn: () => request<QueueState>("/api/admin/queue"),
    refetchInterval: 2000,
  });
  const change = useMutation({
    mutationFn: (args: {
      action: string;
      ticketId: number;
      day: string;
      currentId: number | null;
    }) => request("/api/admin/queue", args),
    onSettled: async () => {
      await client.invalidateQueries({ queryKey: ["admin"] });
    },
  });
  const reset = useMutation({
    mutationFn: (day: string) =>
      request<{ day: string; deletedTickets: number }>("/api/admin/reset", {
        day,
        confirm: "reset-hari-ini",
      }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin"] }),
        client.invalidateQueries({ queryKey: ["history"] }),
      ]);
    },
  });
  const data = queue.data,
    act = (action: string, ticketId: number) => {
      if (data)
        change.mutate({
          action,
          ticketId,
          day: data.day,
          currentId: data.current?.id ?? null,
        });
    };
  if (!data)
    return queue.error ? (
      <Notice retry={() => queue.refetch()}>{queue.error.message}</Notice>
    ) : (
      <p role="status">Memuat antrean…</p>
    );
  const counts = data.counts,
    total = Object.values(counts).reduce((n, v) => n + v, 0);
  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">
            <i /> Pelayanan hari ini
          </p>
          <h1>Panggil antrean</h1>
          <p>{dateLabel(data.day, true)}</p>
        </div>
        <button
          className="btn btn-outline reset-day"
          disabled={reset.isPending || queue.isError}
          onClick={() => {
            const confirmed = window.confirm(
              "Reset semua data pelayanan Sumping hari ini? Tiket, kunjungan mitra, pengaduan, serta entri Buku Tamu yang terkait akan dihapus. Tindakan ini tidak dapat dibatalkan.",
            );
            if (confirmed) reset.mutate(data.day);
          }}
        >
          <Trash2 size={16} />
          {reset.isPending ? "Mereset data…" : "Reset data hari ini"}
        </button>
      </div>
      {reset.error && <Notice>{reset.error.message}</Notice>}
      {reset.isSuccess && (
        <p className="reset-success" role="status">
          Data Sumping tanggal {dateLabel(reset.data.day)} berhasil direset.
        </p>
      )}
      {queue.error && (
        <Notice retry={() => queue.refetch()}>
          Pembaruan antrean terhenti. Periksa koneksi.
        </Notice>
      )}
      {change.error && <Notice>{change.error.message}</Notice>}
      <Stats
        total={total}
        waiting={counts.waiting ?? 0}
        active={(counts.called ?? 0) + (counts.serving ?? 0)}
        done={counts.done ?? 0}
      />
      <div className="queue-grid">
        <QueueControl
          data={data}
          busy={change.isPending || queue.isError}
          act={act}
        />
        {
          <section className="panel">
            <div className="panel-title">
              <h2>Nomor dilewati</h2>
              <p>Panggil kembali nomor yang sudah siap dilayani.</p>
            </div>
            {!data.skipped.length ? (
              <div className="empty">Belum ada nomor yang dilewati.</div>
            ) : (
              <ul className="queue-list">
                {data.skipped.map((r) => (
                  <li key={r.id}>
                    <b>{code(r.number)}</b>
                    <div>
                      <strong>{r.name}</strong>
                      <small>{r.serviceName}</small>
                    </div>
                    <button
                      className="btn btn-outline"
                      disabled={change.isPending || queue.isError}
                      onClick={() => act("restore", r.id)}
                    >
                      <CornerUpLeft size={14} /> Panggil kembali
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        }
      </div>
      <section className="panel">
        <div className="panel-title row-between">
          <div>
            <h2>Daftar tunggu</h2>
            <p>Urutan berdasarkan waktu pengambilan nomor.</p>
          </div>
          <span className="count-tag">
            <BellRing size={14} />
            {counts.waiting ?? 0} menunggu
          </span>
        </div>
        {!data.waiting.length ? (
          <div className="empty">Belum ada pengunjung yang menunggu.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nomor</th>
                  <th>Pengunjung</th>
                  <th>Layanan</th>
                  <th>Keperluan</th>
                  <th>Waktu daftar</th>
                </tr>
              </thead>
              <tbody>
                {data.waiting.map((r) => (
                  <tr key={r.id}>
                    <td className="ticket-code">{code(r.number)}</td>
                    <td>{r.name}</td>
                    <td>{r.serviceName}</td>
                    <td>{r.purpose}</td>
                    <td>{r.createdAt.slice(11, 16)} WIB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
