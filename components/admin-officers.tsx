"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { request } from "@/lib/client";
import type { Assignment, Service } from "@/lib/domain";
import { Notice } from "./site";

async function preparePhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Pilih foto JPEG, PNG, atau WebP.");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 320;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Foto belum dapat diproses.");
    const scale = Math.max(240 / bitmap.width, 320 / bitmap.height);
    const width = bitmap.width * scale,
      height = bitmap.height * scale;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 240, 320);
    ctx.drawImage(bitmap, (240 - width) / 2, (320 - height) / 2, width, height);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally {
    bitmap.close();
  }
}

function OfficerForm({
  serviceId,
  purpose,
  current,
  close,
}: {
  serviceId: number;
  purpose: string;
  current?: Assignment;
  close: () => void;
}) {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: async ({
      name,
      file,
      removePhoto,
    }: {
      name: string | null;
      file?: File;
      removePhoto?: boolean;
    }) => {
      const photo = file?.size ? await preparePhoto(file) : undefined;
      return request("/api/admin/officers", {
        serviceId,
        purpose,
        name,
        photo,
        removePhoto,
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["admin", "officers"] });
      close();
    },
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    save.mutate({
      name: String(data.get("name")).trim(),
      file: data.get("photo") as File,
      removePhoto: data.has("removePhoto"),
    });
  }
  return (
    <form className="panel edit-service" onSubmit={submit}>
      <h2>{purpose}</h2>
      <fieldset disabled={save.isPending} className="officer-fields">
        <label className="field">
          Nama petugas
          <input
            name="name"
            defaultValue={current?.name}
            required
            maxLength={100}
          />
        </label>
        <label className="field">
          Foto petugas (3:4)
          <input
            type="file"
            name="photo"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
        {current?.hasPhoto && (
          <Image
            src={"/api/officer-photo?id=" + current.officerId}
            alt={"Foto tersimpan " + current.name}
            width={54}
            height={72}
            unoptimized
          />
        )}
        {current?.hasPhoto && (
          <label>
            <input type="checkbox" name="removePhoto" /> Hapus foto tersimpan
          </label>
        )}
        <div className="officer-actions">
          <button className="btn btn-primary">
            {save.isPending ? "Menyimpan…" : "Simpan petugas"}
          </button>
          <button type="button" className="btn btn-outline" onClick={close}>
            Batal
          </button>
          {current && (
            <button
              className="text-btn"
              type="button"
              onClick={() => save.mutate({ name: null })}
            >
              Lepas penugasan
            </button>
          )}
        </div>
      </fieldset>
      {save.error && <Notice>{save.error.message}</Notice>}
    </form>
  );
}

export function OfficersView() {
  const services = useQuery({
    queryKey: ["admin", "services"],
    queryFn: () => request<Service[]>("/api/admin/services"),
  });
  const officers = useQuery({
    queryKey: ["admin", "officers"],
    queryFn: () => request<Assignment[]>("/api/admin/officers"),
  });
  const [selected, setSelected] = useState<number>();
  const [editing, setEditing] = useState<string | null>(null);
  const queueServices = services.data?.filter(
    (item) => item.kind !== "partner",
  );
  const service =
    queueServices?.find((s) => s.id === selected) ?? queueServices?.[0];
  const assignments = officers.data?.filter(
    (item) => item.serviceId === service?.id,
  );
  return (
    <>
      <div className="admin-heading">
        <div>
          <h1>Petugas pelayanan</h1>
          <p>
            Tentukan nama dan foto petugas untuk setiap keperluan. Perubahan
            berlaku untuk tiket berikutnya.
          </p>
        </div>
      </div>
      {services.error && (
        <Notice retry={() => services.refetch()}>
          {services.error.message}
        </Notice>
      )}
      {officers.error && (
        <Notice retry={() => officers.refetch()}>
          {officers.error.message}
        </Notice>
      )}
      {(services.isPending || officers.isPending) && (
        <p role="status">Memuat penugasan…</p>
      )}
      {queueServices?.length === 0 && (
        <p>Belum ada layanan Buku Tamu atau Pengaduan yang aktif.</p>
      )}
      {service && officers.data && (
        <>
          <label className="field">
            Layanan
            <select
              value={service.id}
              onChange={(e) => {
                setSelected(Number(e.target.value));
                setEditing(null);
              }}
            >
              {queueServices?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          {editing && (
            <OfficerForm
              key={service.id + "/" + editing}
              serviceId={service.id}
              purpose={editing}
              current={assignments?.find((item) => item.purpose === editing)}
              close={() => setEditing(null)}
            />
          )}
          <div className="service-admin-list">
            {[...service.purposes, "Lainnya"].map((purpose) => {
              const officer = assignments?.find(
                (item) => item.purpose === purpose,
              );
              return (
                <article className="panel managed-service" key={purpose}>
                  <div className="managed-text">
                    <h2>{purpose}</h2>
                    <p>{officer?.name ?? "Belum ditugaskan"}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline"
                    aria-label={"Atur petugas untuk " + purpose}
                    onClick={() => {
                      setEditing(purpose);
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    <Pencil size={16} /> Atur petugas
                  </button>
                </article>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
