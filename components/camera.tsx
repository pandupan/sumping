"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Camera,
  CameraOff,
  Check,
  ImagePlus,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { Notice } from "./site";

export function CameraField({
  photo,
  setPhoto,
}: {
  photo: string;
  setPhoto: (s: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    mounted = useRef(false);
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop();
    };
  }, []);
  async function start() {
    setError("");
    setBusy(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "Kamera memerlukan HTTPS atau localhost. Anda juga dapat memilih foto.",
        );
      const feed = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      if (!mounted.current) {
        feed.getTracks().forEach((t) => t.stop());
        return;
      }
      stop();
      stream.current = feed;
      setOpen(true);
      if (video.current) {
        video.current.srcObject = feed;
        await video.current.play();
      }
    } catch (e) {
      stop();
      setOpen(false);
      setError(
        e instanceof Error && e.message.includes("HTTPS")
          ? e.message
          : "Kamera belum dapat dibuka. Izinkan akses kamera atau pilih foto.",
      );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  function capture(source: CanvasImageSource, width: number, height: number) {
    if (!width || !height) {
      setError("Kamera belum siap. Ulangi sebentar lagi.");
      return;
    }
    const scale = Math.min(1, 720 / Math.max(width, height)),
      canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    setPhoto(canvas.toDataURL("image/jpeg", 0.84));
    stop();
    setOpen(false);
    setError("");
  }
  async function upload(f?: File) {
    if (!f) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
      f.size > 10_000_000
    ) {
      setError("Pilih gambar JPG, PNG, atau WebP di bawah 10 MB.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(f);
      capture(bitmap, bitmap.width, bitmap.height);
      bitmap.close();
    } catch {
      setError("Gambar tidak dapat dibaca. Pilih foto lain.");
    }
    if (file.current) file.current.value = "";
  }
  return (
    <div className="camera-field">
      <h3>
        <Camera size={18} /> Foto kunjungan
      </h3>
      <p>Hadapkan wajah ke kamera, lalu ambil foto.</p>
      <div className="camera-frame">
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          hidden={!open}
          aria-label="Pratinjau kamera"
        />
        {!open &&
          (photo ? (
            <Image src={photo} alt="Foto kunjungan Anda" fill unoptimized />
          ) : (
            <div className="camera-empty">
              <UserRound size={45} strokeWidth={1.15} />
              <span>Kamera belum aktif</span>
            </div>
          ))}
      </div>
      {error && <Notice>{error}</Notice>}
      {open ? (
        <div className="stack">
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => {
              const v = video.current;
              if (v) capture(v, v.videoWidth, v.videoHeight);
            }}
          >
            <Camera size={16} /> Ambil foto
          </button>
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              stop();
              setOpen(false);
            }}
          >
            <CameraOff size={15} /> Tutup kamera
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-outline full"
          disabled={busy}
          onClick={start}
        >
          {photo ? <RefreshCw size={16} /> : <Camera size={16} />}{" "}
          {busy ? "Membuka kamera…" : photo ? "Ambil ulang" : "Buka kamera"}
        </button>
      )}
      <input
        className="visually-hidden"
        ref={file}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Pilih file foto"
        tabIndex={-1}
        onChange={(e) => upload(e.target.files?.[0])}
      />
      <button
        type="button"
        className="text-btn choose-file"
        onClick={() => file.current?.click()}
      >
        <ImagePlus size={15} /> Pilih foto dari perangkat
      </button>
      {photo && (
        <span className="photo-ok">
          <Check size={14} /> Foto siap digunakan
        </span>
      )}
    </div>
  );
}
