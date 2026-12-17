import Image from "next/image";
import { initials, PROVIDER_BY_KEY } from "@/lib/providers";
import type { CustomProvider } from "@/lib/types";
import { ProviderLogo } from "./provider-logo";

export interface BadgeSource {
  providerKey: string | null;
  custom?: CustomProvider | null;
  /** Nama untuk avatar huruf bila tidak ada logo. */
  fallbackName: string;
}

/** Logo penyedia; tanpa logo dipakai avatar huruf berwarna. `wide` = tampilkan logo selebar aslinya. */
export function ProviderBadge({ src, size = 40 }: { src: BadgeSource; size?: number }) {
  const known = src.providerKey ? PROVIDER_BY_KEY.get(src.providerKey) : undefined;
  const box = { width: size, height: size };

  if (known?.logo) {
    // Logo penyedia umumnya lebar, jadi kotaknya dibuat lebih lebar agar terbaca.
    return (
      <span className="grid shrink-0 place-items-center rounded-xl border border-slate-100 bg-white p-1.5 logo-tile" style={{ height: size, width: Math.round(size * 1.5) }}>
        <ProviderLogo provider={known.logo} className="max-h-full max-w-full object-contain" />
      </span>
    );
  }
  if (src.custom?.logo_data) {
    return (
      <span className="grid shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-white p-1 logo-tile" style={box}>
        <Image unoptimized src={src.custom.logo_data} alt={src.custom.name} width={size} height={size} className="max-h-full max-w-full object-contain" />
      </span>
    );
  }
  const color = known?.color ?? src.custom?.color ?? "#193877";
  return (
    <span
      className="grid shrink-0 place-items-center rounded-xl text-xs font-bold text-white"
      style={{ ...box, background: color }}
      aria-hidden="true"
    >
      {initials(known?.label ?? src.custom?.name ?? src.fallbackName)}
    </span>
  );
}
