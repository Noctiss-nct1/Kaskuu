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

  // Isi kotak diberi ukuran piksel pasti (bukan persen) supaya logo selalu muat utuh dengan jarak yang rata.
  const PAD = 6;
  if (known?.logo) {
    // Logo penyedia umumnya lebar, jadi kotaknya dibuat lebih lebar agar terbaca.
    const w = Math.round(size * 1.5);
    return (
      <span className="grid shrink-0 place-items-center rounded-xl border border-slate-100 bg-white logo-tile" style={{ height: size, width: w }}>
        <span className="block" style={{ height: size - 2 * PAD - 2, width: w - 2 * PAD - 2 }}>
          <ProviderLogo provider={known.logo} className="h-full w-full" />
        </span>
      </span>
    );
  }
  if (src.custom?.logo_data) {
    return (
      <span className="grid shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-white logo-tile" style={box}>
        <span className="block" style={{ height: size - 2 * PAD - 2, width: size - 2 * PAD - 2 }}>
          <Image unoptimized src={src.custom.logo_data} alt={src.custom.name} width={size} height={size} className="h-full w-full object-contain" />
        </span>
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
