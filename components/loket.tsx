"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  ClipboardPenLine,
  Handshake,
  MessageSquareText,
  Printer,
} from "lucide-react";
import { CameraField } from "./camera";
import { VisitorHistory } from "./visitor-history";
import { Clock, Footer, Header, Notice } from "./site";
import { request, requestKey } from "@/lib/client";
import {
  code,
  institutions,
  occupations,
  type Receipt,
  type Service,
  type VisitResult,
} from "@/lib/domain";

export const serviceIcons = {
  guest: BookOpen,
  partner: Handshake,
  complaint: MessageSquareText,
};
export const serviceTones = {
  guest: "blue",
  partner: "green",
  complaint: "orange",
};
function Choice({
  name,
  label,
  options,
}: {
  name: string;
  label: string;
  options: string[];
}) {
  const [choice, setChoice] = useState("");
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <select
        id={name}
        name={name}
        required
        value={choice}
        onChange={(e) => setChoice(e.target.value)}
      >
        <option value="" disabled>
          Pilih {label.toLowerCase()}
        </option>
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
        <option value="@other">Lainnya</option>
      </select>
      {choice === "@other" && (
        <label className="subfield">
          Tuliskan {label.toLowerCase()}
          <input name={name + "Other"} required maxLength={50} />
        </label>
      )}
    </div>
  );
}
function TextField({
  name,
  label,
  ...props
}: {
  name: string;
  label: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      {label}
      <input name={name} required {...props} />
    </label>
  );
}
type TicketStatus =
  | (Receipt & { queued: true; submitted: boolean; requestKey: string })
  | { queued: false; requestKey: string };

function VisitForm({
  service,
  back,
  issued,
}: {
  service: Service;
  back: () => void;
  issued: (ticket: TicketStatus) => void;
}) {
  const [photo, setPhoto] = useState(""),
    [nik, setNik] = useState(""),
    [verified, setVerified] = useState("");
  const [message, setMessage] = useState(""),
    key = useRef(""),
    submitting = useRef(false);
  const lookup = useMutation({
    mutationFn: (value: string) =>
      request<{ name: string; address: string; phone: string; email: string }>(
        "/api/partner",
        { nik: value },
      ),
    onSuccess: (_, value) => setVerified(value),
  });
  const submit = useMutation({
    mutationFn: (body: object) => request<VisitResult>("/api/visits", body),
    onSuccess: (result) => issued({ ...result, requestKey: key.current }),
    onSettled: () => {
      submitting.current = false;
    },
  });
  function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    if (submitting.current) return;
    if (service.kind === "partner" && verified !== nik) {
      setMessage("Periksa NIK mitra terlebih dahulu.");
      return;
    }
    if (!photo) {
      setMessage("Ambil atau pilih foto kunjungan terlebih dahulu.");
      return;
    }
    const form = new FormData(e.currentTarget),
      values = Object.fromEntries(form);
    const choice = (k: string) =>
      form.get(k) === "@other" ? form.get(k + "Other") : form.get(k);
    key.current ||= requestKey();
    submitting.current = true;
    submit.mutate({
      ...values,
      serviceId: service.id,
      kind: service.kind,
      nik,
      requestKey: key.current,
      photo,
      occupation: choice("occupation"),
      institution: choice("institution"),
      purpose: choice("purpose"),
      otherPurpose: form.get("purpose") === "@other",
    });
  }
  return (
    <>
      <button
        type="button"
        className="text-btn back"
        disabled={submit.isPending}
        onClick={back}
      >
        <ArrowLeft size={16} /> Pilih layanan lain
      </button>
      <div className="page-heading">
        <p className="eyebrow">
          <i /> Loket mandiri
        </p>
        <h1>{service.name}</h1>
        <p>{service.description}</p>
      </div>
      <form onSubmit={handle} autoComplete="off">
        <fieldset disabled={submit.isPending} className="visit-layout">
          <div className="panel form-panel">
            <div className="panel-heading">
              <ClipboardPenLine size={21} />
              <h2>Data kunjungan</h2>
            </div>
            <div className="form-grid">
              {service.kind === "partner" ? (
                <div className="wide partner-block">
                  <label className="field" htmlFor="nik">
                    NIK sesuai SOBAT BPS
                  </label>
                  <div className="inline-field">
                    <input
                      id="nik"
                      name="nik"
                      value={nik}
                      onChange={(e) => {
                        setNik(e.target.value.replace(/\D/g, ""));
                        setVerified("");
                        lookup.reset();
                      }}
                      maxLength={16}
                      minLength={16}
                      inputMode="numeric"
                      required
                    />
                    <button
                      className="btn btn-outline"
                      type="button"
                      disabled={nik.length !== 16 || lookup.isPending}
                      onClick={() => lookup.mutate(nik)}
                    >
                      {lookup.isPending ? "Memeriksa…" : "Periksa NIK"}
                    </button>
                  </div>
                  {lookup.error && <Notice>{lookup.error.message}</Notice>}
                  {lookup.data && verified === nik && (
                    <div className="partner-result">
                      <strong>
                        <Check size={16} /> Mitra terdaftar
                      </strong>
                      <dl>
                        {Object.entries({
                          Nama: lookup.data.name,
                          Alamat: lookup.data.address,
                          Handphone: lookup.data.phone,
                          Email: lookup.data.email,
                        }).map(([k, v]) => (
                          <div key={k}>
                            <dt>{k}</dt>
                            <dd>{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <TextField
                    name="name"
                    label="Nama lengkap"
                    maxLength={service.kind === "guest" ? 50 : 100}
                  />
                  <TextField
                    name="phone"
                    label="Nomor handphone / WhatsApp"
                    type="tel"
                    inputMode="tel"
                    pattern="[0-9]{10,13}"
                    maxLength={13}
                    placeholder="08xxxxxxxxxx"
                    title="Masukkan 10–13 digit."
                  />
                  <TextField
                    name="email"
                    label="Email (opsional)"
                    type="email"
                    required={false}
                    maxLength={50}
                  />
                  {service.kind === "guest" && (
                    <>
                      <TextField name="address" label="Alamat" maxLength={80} />
                      <Choice
                        name="occupation"
                        label="Pekerjaan"
                        options={occupations}
                      />
                      <Choice
                        name="institution"
                        label="Instansi"
                        options={institutions}
                      />
                    </>
                  )}
                </>
              )}
              <div className="wide">
                <Choice
                  name="purpose"
                  label={
                    service.kind === "complaint"
                      ? "Kategori pengaduan"
                      : "Keperluan"
                  }
                  options={service.purposes}
                />
              </div>
              {service.kind === "complaint" && (
                <label className="field wide">
                  Uraian pengaduan
                  <textarea
                    name="detail"
                    required
                    maxLength={4000}
                    rows={5}
                    placeholder="Ceritakan hal yang ingin Anda sampaikan."
                  />
                </label>
              )}
            </div>
          </div>
          <aside className="panel camera-panel">
            <CameraField photo={photo} setPhoto={setPhoto} />
          </aside>
          <div className="form-bottom">
            <p>
              {service.kind === "partner"
                ? "Kunjungan mitra dicatat tanpa nomor antrean."
                : "Nomor antrean terbit setelah data kunjungan tersimpan."}
            </p>
            <button className="btn btn-primary" type="submit">
              {service.kind === "partner" ? (
                <Check size={17} />
              ) : (
                <Printer size={17} />
              )}
              {submit.isPending
                ? "Menyimpan…"
                : service.kind === "partner"
                  ? "Simpan kunjungan"
                  : "Simpan dan cetak nomor"}
            </button>
          </div>
        </fieldset>
        {(message || submit.error) && (
          <Notice>{message || submit.error?.message}</Notice>
        )}
      </form>
      {service.kind !== "complaint" && <VisitorHistory kind={service.kind} />}
    </>
  );
}
function TicketResult({
  data,
  done,
}: {
  data: TicketStatus;
  done: () => void;
}) {
  const retry = useMutation({
    mutationFn: () =>
      request<{ submitted: boolean }>("/api/visits/print", {
        requestKey: data.requestKey,
      }),
  });
  const submitted = data.queued && (data.submitted || retry.data?.submitted);
  useEffect(() => {
    if (!submitted) return;
    const timer = setTimeout(done, 2500);
    return () => clearTimeout(timer);
  }, [submitted, done]);
  if (!data.queued) {
    return (
      <section className="ticket-result" aria-live="polite">
        <h1>Kunjungan mitra berhasil dicatat</h1>
        <p>
          Data tersimpan di Sumping. Buku Mitra tidak memerlukan nomor antrean.
        </p>
        <div className="ticket-actions">
          <button className="btn btn-primary" onClick={done}>
            Selesai
          </button>
        </div>
      </section>
    );
  }
  return (
    <section className="ticket-result" aria-live="polite">
      <h1>Nomor antrean {code(data.number)}</h1>
      {submitted ? (
        <p>Tiket sudah dikirim ke printer loket.</p>
      ) : (
        <>
          <Notice>
            {retry.error?.message ??
              "Kunjungan sudah tersimpan. Periksa printer dan kertas. Jika tiket belum keluar, cetak kembali nomor ini."}
          </Notice>
          <div className="ticket-actions">
            <button
              className="btn btn-primary"
              disabled={retry.isPending}
              onClick={() => retry.mutate()}
            >
              <Printer size={17} />{" "}
              {retry.isPending ? "Mengirim…" : "Cetak kembali"}
            </button>
            <button
              className="btn btn-outline"
              disabled={retry.isPending}
              onClick={done}
            >
              Kembali ke layanan
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export function Loket() {
  const [service, setService] = useState<Service | null>(null),
    [ticket, setTicket] = useState<TicketStatus | null>(null);
  const list = useQuery({
    queryKey: ["services"],
    queryFn: () => request<Service[]>("/api/services"),
    refetchInterval: 10000,
  });
  const reset = () => {
    setTicket(null);
    setService(null);
    void list.refetch();
    window.scrollTo(0, 0);
  };
  return (
    <>
      <Header />
      <main id="utama" className="container workspace">
        {ticket ? (
          <TicketResult data={ticket} done={reset} />
        ) : service ? (
          <VisitForm
            key={service.id}
            service={service}
            back={reset}
            issued={(t) => {
              setTicket(t);
              setService(null);
              window.scrollTo(0, 0);
            }}
          />
        ) : (
          <>
            <div className="workspace-top">
              <div className="page-heading">
                <p className="eyebrow">
                  <i /> Loket mandiri
                </p>
                <h1>Pilih layanan kunjungan</h1>
                <p>
                  Isi formulir untuk mendaftar kunjungan. Nomor antrean
                  diterbitkan untuk Buku Tamu dan Pengaduan.
                </p>
              </div>
              <Clock withDate />
            </div>
            {list.error && (
              <Notice retry={() => list.refetch()}>{list.error.message}</Notice>
            )}
            {list.isPending && <p role="status">Memuat layanan…</p>}
            <div className="access-grid">
              {list.data?.map((s, idx) => {
                const Icon = serviceIcons[s.kind];
                return (
                  <motion.button
                    key={s.id}
                    type="button"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.2,
                      delay: Math.min(idx, 4) * 0.04,
                    }}
                    className={"access-card tone-" + serviceTones[s.kind]}
                    onClick={() => setService(s)}
                  >
                    <div className="card-icon">
                      <Icon size={25} />
                    </div>
                    <h2>{s.name}</h2>
                    <p>{s.description}</p>
                    <span className="card-link">
                      Isi formulir <ChevronRight size={17} />
                    </span>
                  </motion.button>
                );
              })}
            </div>
            {list.data?.length === 0 && (
              <div className="empty">
                Belum ada layanan aktif. Silakan hubungi petugas.
              </div>
            )}
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
