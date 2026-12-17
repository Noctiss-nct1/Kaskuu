import Image from "next/image";

/** Logo bank dan e-wallet (berkas di /public/logos). Ukuran asli dipakai agar rasio tidak berubah. */
export const LOGOS = {
  bca: { w: 468, h: 160, label: "BCA" },
  mandiri: { w: 408, h: 160, label: "Mandiri" },
  ovo: { w: 376, h: 160, label: "OVO" },
  gopay: { w: 664, h: 160, label: "GoPay" },
  shopeepay: { w: 341, h: 160, label: "ShopeePay" },
  dana: { w: 413, h: 160, label: "DANA" },
  // Penyedia pinjaman / cicilan (dipakai di fitur Cicilan).
  homecredit: { w: 367, h: 160, label: "Home Credit" },
  kredivo: { w: 474, h: 160, label: "Kredivo" },
  kreditpintar: { w: 315, h: 256, label: "KreditPintar" },
  spinjam: { w: 608, h: 160, label: "SPinjam" },
} as const;

export type ProviderKey = keyof typeof LOGOS;

export function ProviderLogo({ provider, className = "h-7 w-auto" }: { provider: ProviderKey; className?: string }) {
  const l = LOGOS[provider];
  return <Image src={`/logos/${provider}.png`} alt={l.label} width={l.w} height={l.h} className={`${className} logo-img object-contain`} />;
}
