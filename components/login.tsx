"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createAuthClient } from "better-auth/react";
import { ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole } from "lucide-react";
import { Footer, Header, Notice } from "./site";
export const authClient = createAuthClient();
export function Login() {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [show, setShow] = useState(false);
  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    setError("");
    setBusy(true);
    try {
      const name = String(fields.get("username")).trim().toLowerCase();
      const result = await authClient.signIn.email({
        email: name + "@sumping.local",
        password: String(fields.get("password")),
        rememberMe: false,
      });
      if (result.error)
        throw new Error(
          result.error.status === 429
            ? "Terlalu banyak percobaan. Tunggu sebentar sebelum masuk kembali."
            : "Nama pengguna atau kata sandi salah.",
        );
      router.replace("/admin");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal terhubung ke server.");
      setBusy(false);
    }
  }
  return (
    <>
      <Header />
      <main id="utama" className="login-page container">
        <div className="login-art">
          <p className="eyebrow hero-kicker">
            <span /> Ruang admin
          </p>
          <h2>
            Pelayanan
            <br />
            hari ini.
          </h2>
          <p>Pusat kendali antrean dan kunjungan BPS Kota Tasikmalaya.</p>
        </div>
        <form onSubmit={signIn} className="login-form">
          <div className="card-icon tone-blue">
            <KeyRound size={24} />
          </div>
          <h1>Masuk admin</h1>
          <p>Gunakan akun admin untuk mengelola pelayanan.</p>
          <label className="field">
            Nama pengguna
            <input
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              required
            />
          </label>
          <label className="field">
            Kata sandi
            <span className="password-box">
              <input
                name="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                aria-label={
                  show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
                }
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>
          {error && <Notice>{error}</Notice>}
          <button className="btn btn-primary full" disabled={busy}>
            {busy ? "Memeriksa…" : "Masuk"} <ArrowRight size={16} />
          </button>
          <span className="login-note">
            <LockKeyhole size={13} /> Khusus administrator Sumping
          </span>
        </form>
      </main>
      <Footer />
    </>
  );
}
