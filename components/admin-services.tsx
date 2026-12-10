"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Pencil, Plus, X } from "lucide-react";
import { kindLabel, kinds, type Service, type Kind } from "@/lib/domain";
import { request } from "@/lib/client";
import { Notice } from "./site";
import { serviceIcons, serviceTones } from "./loket";

function ServiceForm({
  service,
  close,
}: {
  service: Service | null;
  close: () => void;
}) {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (body: object) => request("/api/admin/services", body),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "services"] }),
        client.invalidateQueries({ queryKey: ["services"] }),
      ]);
      close();
    },
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    save.mutate({
      ...(service ? { id: service.id } : {}),
      name: d.get("name"),
      kind: service?.kind ?? d.get("kind"),
      description: d.get("description"),
      purposes: String(d.get("purposes"))
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
      active: d.get("active") === "on",
    });
  }
  return (
    <form className="panel edit-service" onSubmit={submit}>
      <div className="panel-heading row-between">
        <h2>{service ? "Edit layanan" : "Tambah layanan"}</h2>
        <button
          type="button"
          className="icon-btn"
          onClick={close}
          aria-label="Tutup formulir"
        >
          <X size={17} />
        </button>
      </div>
      <div className="form-grid">
        <label className="field">
          Nama layanan
          <input
            name="name"
            required
            maxLength={80}
            defaultValue={service?.name}
            autoFocus
          />
        </label>
        <label className="field">
          Jenis formulir
          <select
            name="kind"
            disabled={!!service}
            defaultValue={service?.kind ?? "guest"}
          >
            {kinds.map((k: Kind) => (
              <option value={k} key={k}>
                {kindLabel[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="field wide">
          Deskripsi
          <input
            name="description"
            required
            maxLength={180}
            defaultValue={service?.description}
          />
        </label>
        <label className="field wide">
          Pilihan keperluan{" "}
          <small>
            Satu pilihan per baris. Pengunjung juga bisa memilih Lainnya.
          </small>
          <textarea
            rows={4}
            name="purposes"
            defaultValue={service?.purposes.join("\n")}
          />
        </label>
        <label className="check-field">
          <input
            type="checkbox"
            name="active"
            defaultChecked={service?.active ?? true}
          />{" "}
          Tampilkan di loket
        </label>
      </div>
      {save.error && <Notice>{save.error.message}</Notice>}
      <div className="form-actions">
        <button className="btn btn-outline" type="button" onClick={close}>
          Batal
        </button>
        <button className="btn btn-primary" disabled={save.isPending}>
          <Check size={16} />
          {save.isPending ? "Menyimpan…" : "Simpan layanan"}
        </button>
      </div>
    </form>
  );
}
export function ServicesView() {
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const q = useQuery({
    queryKey: ["admin", "services"],
    queryFn: () => request<Service[]>("/api/admin/services"),
  });
  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">
            <i /> Pengaturan loket
          </p>
          <h1>Menu layanan</h1>
          <p>
            Atur layanan dan pilihan keperluan yang tersedia bagi pengunjung.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          <Plus size={16} />
          Tambah layanan
        </button>
      </div>
      {editing && (
        <ServiceForm
          key={editing === "new" ? "new" : editing.id}
          service={editing === "new" ? null : editing}
          close={() => setEditing(null)}
        />
      )}
      {q.error && <Notice retry={() => q.refetch()}>{q.error.message}</Notice>}
      {q.isPending && <p role="status">Memuat layanan…</p>}
      <div className="service-admin-list">
        {q.data?.map((s) => {
          const Icon = serviceIcons[s.kind];
          return (
            <article
              className={"panel managed-service tone-" + serviceTones[s.kind]}
              key={s.id}
            >
              <div className="card-icon">
                <Icon size={21} />
              </div>
              <div className="managed-text">
                <h2>
                  {s.name}{" "}
                  <span className={"badge " + (s.active ? "done" : "skipped")}>
                    {s.active ? "Aktif" : "Nonaktif"}
                  </span>
                </h2>
                <p>{s.description}</p>
                <small>
                  Formulir {kindLabel[s.kind]} · {s.purposes.length} pilihan
                  keperluan
                </small>
              </div>
              <button
                className="btn btn-outline"
                aria-label={"Edit " + s.name}
                onClick={() => {
                  setEditing(s);
                  window.scrollTo({ top: 0 });
                }}
              >
                <Pencil size={15} />
                Edit
              </button>
            </article>
          );
        })}
      </div>
    </>
  );
}
