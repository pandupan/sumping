"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  UserRound,
  BellRing,
  Expand,
  MonitorPlay,
  Radio,
  Shrink,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  Brand,
  Clock,
  Notice,
  ServiceBadges,
  ThemeButton,
  WbkLogo,
} from "./site";
import { request } from "@/lib/client";
import { announcementFiles, code } from "@/lib/domain";
import type { MonitorState } from "@/lib/queue";

const videoId = "q9BYxUJ-4z4";
type Player = {
  playVideo(): void;
  mute(): void;
  unMute(): void;
  getVolume(): number;
  setVolume(n: number): void;
  destroy(): void;
};
type PlayerAPI = {
  Player: new (element: HTMLElement, options: object) => Player;
};
declare global {
  interface Window {
    YT?: PlayerAPI;
    onYouTubeIframeAPIReady?: () => void;
  }
}
let loaded: Promise<PlayerAPI> | undefined;
function youtube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return (loaded ??= new Promise<PlayerAPI>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      loaded = undefined;
      reject(new Error("YouTube tidak dapat dimuat."));
    };
    document.head.append(script);
  }));
}
function playClip(audio: HTMLAudioElement, name: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const clean = () => {
      audio.onended = null;
      audio.onerror = null;
      signal.removeEventListener("abort", cancel);
    };
    const cancel = () => {
      audio.pause();
      clean();
      reject(new Error("Dibatalkan"));
    };
    if (signal.aborted) {
      cancel();
      return;
    }
    signal.addEventListener("abort", cancel, { once: true });
    audio.onended = () => {
      clean();
      resolve();
    };
    audio.onerror = () => {
      clean();
      reject(new Error("Audio panggilan tidak tersedia."));
    };
    audio.src = "/audio/" + name;
    audio.play().catch((e) => {
      clean();
      reject(e);
    });
  });
}
export function MonitorScreen() {
  const host = useRef<HTMLDivElement>(null),
    player = useRef<Player | null>(null),
    audio = useRef<HTMLAudioElement>(null);
  const calling = useRef(false),
    ducked = useRef<{ target: Player; volume: number } | null>(null);
  const [sound, setSound] = useState(false),
    soundRef = useRef(false),
    [full, setFull] = useState(false);
  const [videoError, setVideoError] = useState(false),
    [soundError, setSoundError] = useState(""),
    [videoAttempt, retryVideo] = useState(0);
  const query = useQuery({
    queryKey: ["monitor"],
    queryFn: () => request<MonitorState>("/api/monitor"),
    refetchInterval: 1000,
    refetchIntervalInBackground: true,
  });
  const active = query.data?.current,
    shown = active ?? query.data?.lastCalled,
    day = query.data?.day,
    version = query.data?.version,
    number = active?.number;
  function lowerVolume(target: Player) {
    const volume = target.getVolume();
    if (typeof volume !== "number" || ducked.current?.target === target) return;
    ducked.current = { target, volume };
    target.setVolume(Math.min(volume, 8));
  }
  useEffect(() => {
    let disposed = false;
    let instance: Player | undefined;
    const timer = setTimeout(() => {
      if (!disposed && !player.current) setVideoError(true);
    }, 14000);
    youtube()
      .then((api) => {
        if (disposed || !host.current) return;
        const el = document.createElement("div");
        host.current.replaceChildren(el);
        instance = new api.Player(el, {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            origin: window.location.origin,
            autoplay: 1,
            mute: 1,
            playsinline: 1,
            controls: 0,
            fs: 0,
            disablekb: 1,
            rel: 0,
            loop: 1,
            playlist: videoId,
          },
          events: {
            onReady: (e: { target: Player }) => {
              if (disposed) return;
              clearTimeout(timer);
              player.current = e.target;
              setVideoError(false);
              if (calling.current) lowerVolume(e.target);
              if (soundRef.current) e.target.unMute();
              else e.target.mute();
              e.target.playVideo();
            },
            onError: () => {
              if (!disposed) setVideoError(true);
            },
          },
        });
      })
      .catch(() => {
        if (!disposed) setVideoError(true);
      });
    return () => {
      disposed = true;
      clearTimeout(timer);
      player.current = null;
      instance?.destroy();
    };
  }, [videoAttempt]);
  useEffect(() => {
    if (!sound || !number || !audio.current) return;
    const controller = new AbortController(),
      voice = audio.current;
    calling.current = true;
    if (player.current) lowerVolume(player.current);
    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      calling.current = false;
      const saved = ducked.current;
      ducked.current = null;
      if (saved && saved.target === player.current)
        saved.target.setVolume(saved.volume);
    };
    (async () => {
      try {
        for (const clip of announcementFiles(number))
          await playClip(voice, clip, controller.signal);
      } catch {
        if (!controller.signal.aborted)
          setSoundError(
            "Suara panggilan belum dapat diputar. Aktifkan kembali suara monitor.",
          );
      } finally {
        restore();
      }
    })();
    return () => {
      controller.abort();
      restore();
    };
  }, [sound, number, day, version]);
  useEffect(() => {
    const displayMode = matchMedia("(display-mode: fullscreen)");
    const change = () =>
      setFull(!!document.fullscreenElement || displayMode.matches);
    change();
    document.addEventListener("fullscreenchange", change);
    displayMode.addEventListener("change", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      displayMode.removeEventListener("change", change);
    };
  }, []);
  function toggleSound() {
    const next = !sound;
    soundRef.current = next;
    setSound(next);
    setSoundError("");
    if (next) {
      player.current?.unMute();
      player.current?.playVideo();
      if (audio.current && !number) {
        audio.current.src = "/audio/bel.mp3";
        void audio.current.play().catch(() => {});
      }
    } else {
      audio.current?.pause();
      player.current?.mute();
    }
  }
  return (
    <div className={"monitor-page" + (full ? " tv-mode" : "")}>
      <header className="monitor-header">
        <div className="monitor-header-inner">
          <div className="monitor-identity">
            <Brand />
            <WbkLogo />
          </div>
          <h1 className="monitor-welcome">
            Wilujeng Sumping di BPS Kota Tasikmalaya
          </h1>
          <div className="monitor-header-end">
            <ServiceBadges withWbk={false} />
            <div className="header-actions">
              <ThemeButton />
              <button
                type="button"
                className="icon-btn"
                aria-label={full ? "Keluar layar penuh" : "Layar penuh"}
                onClick={() => {
                  if (!full && !soundRef.current) toggleSound();
                  (full
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen()
                  ).catch(() =>
                    setSoundError(
                      "Layar penuh belum tersedia pada peramban ini.",
                    ),
                  );
                }}
              >
                {full ? <Shrink size={18} /> : <Expand size={18} />}
              </button>
            </div>
          </div>
        </div>
      </header>
      <main id="utama" className="monitor-main">
        {query.error && (
          <Notice>Monitor sedang menyambungkan ulang ke server.</Notice>
        )}
        <div className="broadcast">
          <div className="monitor-grid">
            <section className="video-card" aria-label="Tayangan ruang tunggu">
              <div className="video-frame">
                <div ref={host} className="video-host" />
                {videoError && (
                  <div className="video-fallback">
                    <MonitorPlay size={40} />
                    <strong>Tayangan belum tersedia</strong>
                    <div>
                      <button
                        className="btn btn-white"
                        onClick={() => {
                          setVideoError(false);
                          retryVideo((n) => n + 1);
                        }}
                      >
                        Muat ulang
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
            <div className="monitor-sidebar">
              <section
                className="monitor-date-card"
                aria-label="Tanggal dan waktu Jakarta"
              >
                <Clock withDate />
              </section>
              <section className="call-card" aria-live="polite">
                <div className="call-heading">
                  <BellRing size={18} aria-hidden="true" />
                  {shown && !active ? "Panggilan terakhir" : "Nomor panggilan"}
                </div>
                {shown && (
                  <motion.div
                    key={shown.day + "/" + version}
                    className="call-number"
                    initial={{ opacity: 0.6, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    {code(shown.number)}
                  </motion.div>
                )}
                {!shown && (
                  <h2>
                    {query.isPending ? "Memuat antrean" : "Menunggu panggilan"}
                  </h2>
                )}
              </section>
              <section className="officer-card" aria-label="Petugas pelayanan">
                <div className="officer-photo-area">
                  {shown?.photoId ? (
                    <Image
                      className="officer-portrait"
                      src={"/api/officer-photo?id=" + shown.photoId}
                      alt={"Foto " + shown.officerName}
                      width={240}
                      height={320}
                      unoptimized
                    />
                  ) : (
                    <div
                      className="officer-portrait empty-portrait"
                      aria-hidden="true"
                    >
                      <UserRound />
                    </div>
                  )}
                </div>
                <div className="officer-caption">
                  <h2>Petugas pelayanan</h2>
                  <p>
                    {shown?.officerName ??
                      (shown ? "Belum ditugaskan" : "Menunggu panggilan")}
                  </p>
                </div>
              </section>
            </div>
          </div>
        </div>
        <div className="monitor-tools">
          <span>
            <Radio size={16} />{" "}
            {query.isError
              ? "Koneksi terganggu"
              : query.isPending
                ? "Menghubungkan…"
                : "Terhubung ke antrean"}
          </span>
          <button
            type="button"
            className={"btn " + (sound ? "btn-outline" : "btn-primary")}
            aria-pressed={sound}
            onClick={toggleSound}
          >
            {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}{" "}
            {sound ? "Matikan suara" : "Aktifkan suara"}
          </button>
        </div>
        {soundError && <Notice>{soundError}</Notice>}
        <audio ref={audio} preload="auto" src="/audio/bel.mp3" />
      </main>
    </div>
  );
}
