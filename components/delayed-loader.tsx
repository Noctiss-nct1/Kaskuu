"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Aturan pemuatan:
//   < 1 detik  → tidak menampilkan apa pun (konten langsung muncul)
//   1–3 detik  → kerangka (skeleton) sesuai halaman
//   ≥ 3 detik  → spinner berputar
export const SKELETON_AFTER_MS = 1000;
export const SPINNER_AFTER_MS = 3000;

type Variant = "home" | "list" | "report" | "form";

function variantFor(path: string): Variant {
  if (path === "/") return "home";
  if (path.startsWith("/laporan")) return "report";
  if (/^\/transaksi\/.+/.test(path) || path.startsWith("/pengaturan") || path.startsWith("/sumber") || path.startsWith("/share")) return "form";
  return "list";
}

const Sk = ({ className = "" }: { className?: string }) => <div className={`skeleton ${className}`} />;

function Row() {
  return (
    <div className="flex items-center gap-3 px-2 py-3">
      <Sk className="size-10 !rounded-full" />
      <div className="flex-1 space-y-2">
        <Sk className="h-3.5 w-2/3" />
        <Sk className="h-3 w-1/3" />
      </div>
      <Sk className="h-4 w-20" />
    </div>
  );
}

function Skeleton({ variant }: { variant: Variant }) {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat halaman" className="anim-fade space-y-4">
      <span className="sr-only">Memuat…</span>
      <div className="space-y-2">
        <Sk className="h-3 w-24" />
        <Sk className="h-6 w-40" />
      </div>

      {variant === "home" && (
        <>
          <Sk className="h-32 !rounded-2xl" />
          <div className="grid grid-cols-2 gap-3">
            <Sk className="h-20 !rounded-xl" />
            <Sk className="h-20 !rounded-xl" />
          </div>
          <Sk className="h-44 !rounded-xl" />
          <div className="card !p-1">{[0, 1, 2].map((i) => <Row key={i} />)}</div>
        </>
      )}

      {variant === "list" && (
        <>
          <Sk className="h-11 !rounded-xl" />
          <div className="flex gap-2">
            <Sk className="h-9 w-16 !rounded-full" />
            <Sk className="h-9 w-24 !rounded-full" />
            <Sk className="h-9 w-24 !rounded-full" />
          </div>
          <div className="card !p-1">{[0, 1, 2, 3, 4, 5].map((i) => <Row key={i} />)}</div>
        </>
      )}

      {variant === "report" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Sk className="h-16 !rounded-xl" />
            <Sk className="h-16 !rounded-xl" />
          </div>
          <div className="card flex items-center gap-4">
            <Sk className="size-36 !rounded-full" />
            <div className="flex-1 space-y-3">
              {[0, 1, 2, 3].map((i) => <Sk key={i} className="h-4" />)}
            </div>
          </div>
          <Sk className="h-44 !rounded-xl" />
        </>
      )}

      {variant === "form" && (
        <>
          <div className="card space-y-4">
            <Sk className="h-11 !rounded-xl" />
            <Sk className="h-11 !rounded-xl" />
            <Sk className="h-11 !rounded-xl" />
            <Sk className="h-11 w-1/3 !rounded-xl" />
          </div>
          <div className="card space-y-3">
            <Sk className="h-4 w-1/3" />
            <Sk className="h-4" />
            <Sk className="h-4 w-4/5" />
          </div>
        </>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <div role="status" aria-live="polite" className="anim-fade grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-3">
        <span className="size-11 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-600">Memuat… hampir selesai</p>
      </div>
    </div>
  );
}

/** Dipasang di loading.tsx. Muncul bertahap sesuai lamanya halaman dimuat. */
export function DelayedLoader() {
  const path = usePathname();
  const [phase, setPhase] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    const a = setTimeout(() => setPhase(1), SKELETON_AFTER_MS);
    const b = setTimeout(() => setPhase(2), SPINNER_AFTER_MS);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  if (phase === 0) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (phase === 1) return <Skeleton variant={variantFor(path)} />;
  return <Spinner />;
}
