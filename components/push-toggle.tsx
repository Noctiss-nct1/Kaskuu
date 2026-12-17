"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/lib/actions";
import { useT } from "./lang-provider";

type Env = "ssr" | "unsupported" | "ios-install" | "ok";

const noopSubscribe = () => () => {};

/** Dukungan notifikasi push di perangkat ini. Hasilnya string biasa, jadi aman untuk useSyncExternalStore. */
function readEnv(): Env {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  if (ios && !standalone) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return "ok";
}

function toKey(base64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const PUBLIC_KEY = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim().replace(/^["']|["']$/g, "").trim().replace(/=+$/, "");

/** Kunci publik VAPID yang benar: 65 byte (87 karakter), diawali 0x04 (huruf B). */
function validKey(k: string): Uint8Array<ArrayBuffer> | null {
  try {
    const bytes = toKey(k);
    return bytes.length === 65 && bytes[0] === 4 ? bytes : null;
  } catch {
    return null;
  }
}

/** Tombol aktif/nonaktif notifikasi push di Pengaturan. */
export function PushToggle() {
  const t = useT();
  const env = useSyncExternalStore<Env>(noopSubscribe, readEnv, () => "ssr");
  const [sub, setSub] = useState<PushSubscription | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Daftarkan service worker dan lihat apakah perangkat ini sudah berlangganan.
  useEffect(() => {
    if (env !== "ok") return;
    let alive = true;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.pushManager.getSubscription())
      .then((s) => {
        if (!alive) return;
        setSub(s);
        setChecked(true);
      })
      .catch(() => alive && setChecked(true));
    return () => {
      alive = false;
    };
  }, [env]);

  async function enable() {
    setBusy(true);
    setMsg(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setDenied(true);
        return;
      }
      const key = validKey(PUBLIC_KEY);
      if (!key) {
        setMsg({
          ok: false,
          text: t('Kunci publik di server tidak valid (terbaca {n} karakter, diawali "{c}"; seharusnya 87 karakter diawali "B"). Periksa NEXT_PUBLIC_VAPID_PUBLIC_KEY di Vercel: tanpa tanda kutip atau spasi, lalu Redeploy.', { n: PUBLIC_KEY.length, c: PUBLIC_KEY.charAt(0) }),
        });
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const j = s.toJSON();
      const r = await savePushSubscription({ endpoint: j.endpoint ?? "", p256dh: j.keys?.p256dh ?? "", auth: j.keys?.auth ?? "" });
      if (!r.ok) {
        await s.unsubscribe();
        setMsg({ ok: false, text: r.error ? t(r.error) : t("Gagal mengaktifkan.") });
      } else {
        setSub(s);
        setMsg({ ok: true, text: t("Notifikasi aktif di perangkat ini.") });
      }
    } catch (e) {
      setMsg({ ok: false, text: t("Gagal mengaktifkan:") + " " + (e instanceof Error ? e.message : t("kesalahan tak dikenal")) });
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (!sub) return;
    setBusy(true);
    setMsg(null);
    try {
      const endpoint = sub.endpoint;
      await sub.unsubscribe();
      await removePushSubscription(endpoint);
      setSub(null);
      setMsg({ ok: true, text: t("Notifikasi dimatikan di perangkat ini.") });
    } finally {
      setBusy(false);
    }
  }

  /** Tampilkan notifikasi langsung dari browser (tanpa server): memisahkan masalah tampilan di perangkat dari masalah pengiriman. */
  async function testLocal() {
    setMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(t("Kaskuu (uji lokal)"), { body: t("Kalau ini muncul, notifikasi di perangkatmu berfungsi."), icon: "/icons/icon-192.png" });
      setMsg({
        ok: true,
        text: t("Perintah tampil sudah dikirim ke browser (izin: {perm}). Kalau tidak ada yang muncul, masalahnya di pengaturan notifikasi Windows/HP atau browser, bukan di Kaskuu.", { perm: Notification.permission }),
      });
    } catch (e) {
      setMsg({ ok: false, text: t("Gagal menampilkan:") + " " + (e instanceof Error ? e.message : t("kesalahan tak dikenal")) });
    }
  }

  async function test() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await sendTestPush();
      setMsg({ ok: !!r.ok, text: r.ok ? t(r.message ?? "Terkirim.") : t(r.error ?? "Gagal mengirim.") });
    } catch {
      setMsg({ ok: false, text: t("Server tidak bisa dihubungi atau berhenti karena galat. Periksa kunci VAPID di Vercel (tanpa kutip/spasi), Redeploy, lalu coba lagi.") });
    } finally {
      setBusy(false);
    }
  }

  let body: React.ReactNode;
  if (env === "ssr") {
    body = <p className="text-xs text-slate-600">{t("Memeriksa dukungan perangkat…")}</p>;
  } else if (!PUBLIC_KEY) {
    body = <p className="text-xs text-slate-600">{t("Notifikasi push belum diaktifkan di server (kunci VAPID belum diisi).")}</p>;
  } else if (env === "ios-install") {
    body = (
      <p className="text-xs text-slate-600">
        {t("Di iPhone/iPad, pasang Kaskuu dulu ke layar utama: ketuk tombol Bagikan di Safari → Tambah ke Layar Utama, lalu buka Kaskuu dari ikon itu dan aktifkan notifikasi di sini.")}
      </p>
    );
  } else if (env === "unsupported") {
    body = <p className="text-xs text-slate-600">{t("Browser ini belum mendukung notifikasi push. Coba Chrome, Edge, Firefox, atau Safari versi terbaru.")}</p>;
  } else if (denied) {
    body = (
      <p role="alert" className="text-xs font-medium text-red-700">
        {t("Izin notifikasi ditolak. Buka pengaturan situs di browser (ikon gembok di samping alamat) lalu izinkan Notifikasi, kemudian coba lagi.")}
      </p>
    );
  } else if (!checked) {
    body = <p className="text-xs text-slate-600">{t("Memeriksa status…")}</p>;
  } else if (sub) {
    body = (
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip">{t("Aktif di perangkat ini")}</span>
        <button type="button" onClick={test} disabled={busy} className="btn-soft btn-sm">{t("Kirim contoh")}</button>
        <button type="button" onClick={testLocal} disabled={busy} className="btn-soft btn-sm">{t("Tes tampilan")}</button>
        <button type="button" onClick={disable} disabled={busy} className="btn-ghost btn-sm">{t("Matikan")}</button>
      </div>
    );
  } else {
    body = (
      <button type="button" onClick={enable} disabled={busy} className="btn-primary">
        {busy ? t("Mengaktifkan…") : t("Aktifkan notifikasi")}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      {body}
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-sm font-medium ${msg.ok ? "text-green-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
