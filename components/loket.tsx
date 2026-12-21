"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import Image from "next/image";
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
  ticketTime,
  type Kind,
  type VisitResult,
} from "@/lib/domain";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./ui/dialog";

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
  const print = useMutation({
    mutationFn: () =>
      request<{ submitted: boolean }>("/api/visits/print", {
        requestKey: data.requestKey,
      }),
  });
  const submitted = data.queued && (data.submitted || print.data?.submitted);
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
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) done();
      }}
    >
      <DialogContent className="ticket-dialog">
        <div className="ticket-dialog-heading">
          <DialogTitle>Nomor antrean {code(data.number)}</DialogTitle>
          <DialogDescription>
            Periksa tiket, lalu pilih Print untuk mengirimnya ke printer loket.
          </DialogDescription>
        </div>
        <section
          className="ticket-preview"
          aria-label="Pratinjau tiket antrean"
        >
          <div className="ticket-logos">
            <Image
              src="/media/bps-tasikmalaya.webp"
              alt="Badan Pusat Statistik Kota Tasikmalaya"
              width={200}
              height={38}
              unoptimized
            />
            <Image
              src="/media/berakhlak.webp"
              alt="BerAKHLAK"
              width={100}
              height={37}
              unoptimized
            />
            <Image
              src="/media/bangga-melayani-bangsa.webp"
              alt="Bangga Melayani Bangsa"
              width={85}
              height={37}
              unoptimized
            />
          </div>
          <hr />
          <h2>Nomor antrean Anda</h2>
          <strong>{code(data.number)}</strong>
          <time>{ticketTime(data.createdAt)}</time>
          <p className="ticket-preview-officer">
            Petugas pelayanan
            <b>{data.officerName ?? "Belum ditugaskan"}</b>
          </p>
          <hr />
          <p className="ticket-preview-motto">
            PELAYANAN PUBLIK PRIMA!
            <br />
            BERSIH DALAM MELAYANI!
            <br />
            BEBAS PUNGUTAN!
          </p>
        </section>
        {print.error ? (
          <Notice>
            {print.error.message}. Periksa printer dan kertas, lalu coba Print
            lagi.
          </Notice>
        ) : (
          <p className="ticket-print-status" role="status">
            {submitted
              ? "Tiket sudah dikirim. Tekan Print lagi jika memerlukan salinan kedua."
              : print.data?.submitted === false
                ? "Printer belum menerima tiket. Periksa printer dan kertas, lalu tekan Print lagi."
                : "Tiket siap dicetak."}
          </p>
        )}
        <div className="ticket-dialog-actions">
          <button
            className="btn btn-primary"
            disabled={print.isPending}
            onClick={() => print.mutate()}
          >
            <Printer size={17} />
            {print.isPending ? "Mengirim…" : submitted ? "Print lagi" : "Print"}
          </button>
          <button
            className="btn btn-outline"
            disabled={print.isPending}
            onClick={done}
          >
            Selesai
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
export function Loket({ initialKind }: { initialKind?: Kind } = {}) {
  const [service, setService] = useState<Service | null>(null),
    [showMenu, setShowMenu] = useState(!initialKind),
    [ticket, setTicket] = useState<TicketStatus | null>(null);
  const list = useQuery({
    queryKey: ["services"],
    queryFn: () => request<Service[]>("/api/services"),
    refetchInterval: 10000,
  });
  const selectedService =
    service ??
    (!showMenu && initialKind
      ? (list.data?.find((item) => item.kind === initialKind) ?? null)
      : null);
  const reset = () => {
    setTicket(null);
    setService(null);
    setShowMenu(true);
    void list.refetch();
    window.scrollTo(0, 0);
  };
  const finishTicket = () => {
    setTicket(null);
    setService(list.data?.find((item) => item.kind === "guest") ?? null);
    setShowMenu(false);
    void list.refetch();
    window.scrollTo(0, 0);
  };
  return (
    <>
      <Header />
      <main id="utama" className="container workspace">
        {ticket ? (
          <TicketResult data={ticket} done={finishTicket} />
        ) : selectedService ? (
          <VisitForm
            key={selectedService.id}
            service={selectedService}
            back={reset}
            issued={(t) => {
              setTicket(t);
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
