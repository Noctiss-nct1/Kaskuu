"use client";

import { useEffect, useRef } from "react";

// Cloudflare Turnstile: captcha gratis yang hampir tidak mengganggu pengguna asli.
// Tokennya diperiksa oleh Supabase (Authentication → Attack Protection), bukan oleh kode ini.

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile-load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export function Turnstile({
  siteKey,
  onToken,
  onUnavailable,
  resetSignal,
}: {
  siteKey: string;
  onToken: (token: string | null) => void;
  onUnavailable: () => void;
  /** Naikkan angkanya untuk meminta token baru (token hanya berlaku sekali pakai). */
  resetSignal: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const cb = useRef({ onToken, onUnavailable });
  useEffect(() => {
    cb.current = { onToken, onUnavailable };
  });

  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: siteKey,
          size: "flexible",
          theme: "light",
          language: "id",
          callback: (t: string) => cb.current.onToken(t),
          "expired-callback": () => cb.current.onToken(null),
          "timeout-callback": () => cb.current.onToken(null),
          "error-callback": () => {
            cb.current.onToken(null);
            cb.current.onUnavailable();
          },
        });
      })
      .catch(() => cb.current.onUnavailable());
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetSignal > 0 && widget.current && window.turnstile) {
      cb.current.onToken(null);
      window.turnstile.reset(widget.current);
    }
  }, [resetSignal]);

  return <div ref={box} className="min-h-[65px]" />;
}
