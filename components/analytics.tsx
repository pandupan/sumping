import type { Report } from "@/lib/report";

export function minutes(seconds: number | null) {
  if (seconds === null) return "—";
  return (
    (Number(seconds) / 60).toLocaleString("id-ID", {
      maximumFractionDigits: 1,
    }) + " mnt"
  );
}
function Distribution({
  title,
  data,
}: {
  title: string;
  data: { label: string; total: number }[];
}) {
  const total = data.reduce((n, r) => n + r.total, 0);
  return (
    <section className="panel distribution">
      <div className="panel-title">
        <h2>{title}</h2>
      </div>
      {!total ? (
        <div className="empty">Belum ada data pada periode ini.</div>
      ) : (
        <ul>
          {data.map((r) => (
            <li key={r.label}>
              <div>
                <span>{r.label || "Tanpa keterangan"}</span>
                <strong>
                  {r.total} · {Math.round((r.total * 100) / total)}%
                </strong>
              </div>
              <progress aria-label={r.label} value={r.total} max={total} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
export function Analytics({ data }: { data: Report }) {
  const delta = data.previous === null ? null : data.total - data.previous;
  return (
    <>
      <div className="stats analytics-stats">
        <article className="stat">
          <div>Rerata waktu tunggu</div>
          <strong>{minutes(data.wait)}</strong>
          <small>Daftar hingga panggilan pertama</small>
        </article>
        <article className="stat">
          <div>Rerata durasi layanan</div>
          <strong>{minutes(data.serve)}</strong>
          <small>Waktu pelayanan tiket selesai</small>
        </article>
        <article className="stat">
          <div>Antrean dilewati</div>
          <strong>{data.counts.skipped ?? 0}</strong>
          <small>Dalam periode pilihan</small>
        </article>
        <article className="stat">
          <div>Perubahan kunjungan</div>
          <strong>
            {delta === null ? "—" : (delta > 0 ? "+" : "") + delta}
          </strong>
          <small>
            {data.previous === null
              ? "Seluruh periode"
              : data.previous +
                " pada periode sebelumnya" +
                (data.previous > 0
                  ? " · " +
                    ((delta! * 100) / data.previous).toLocaleString("id-ID", {
                      maximumFractionDigits: 1,
                    }) +
                    "%"
                  : "")}
          </small>
        </article>
      </div>
      <div className="queue-grid">
        <Distribution title="Distribusi layanan" data={data.byService} />
        <Distribution
          title="Asal instansi pengunjung"
          data={data.byInstitution}
        />
      </div>
    </>
  );
}
