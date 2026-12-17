import type { ProviderKey } from "@/components/provider-logo";

/** Penyedia cicilan/pinjaman bawaan. `logo` = berkas logo di /public/logos; tanpa logo dipakai avatar huruf. */
export interface Provider {
  key: string;
  label: string;
  /** Nama cicilan yang diisikan otomatis (boleh diubah pengguna). */
  defaultName: string;
  logo?: ProviderKey;
  /** Warna avatar huruf bila belum ada logo. */
  color: string;
}

export const PROVIDERS: Provider[] = [
  { key: "shopeepay", label: "ShopeePay / SPayLater", defaultName: "ShopeePay", logo: "shopeepay", color: "#ee4d2d" },
  { key: "spinjam", label: "SPinjam", defaultName: "SPinjam", logo: "spinjam", color: "#ee4d2d" },
  { key: "gopaylater", label: "GoPayLater", defaultName: "GoPayLater", logo: "gopay", color: "#00aed6" },
  { key: "kredivo", label: "Kredivo", defaultName: "Kredivo", logo: "kredivo", color: "#f47f35" },
  { key: "akulaku", label: "Akulaku", defaultName: "Akulaku", color: "#e5322d" },
  { key: "traveloka", label: "Traveloka PayLater", defaultName: "Traveloka PayLater", color: "#0770e3" },
  { key: "atome", label: "Atome", defaultName: "Atome", color: "#f5b800" },
  { key: "indodana", label: "Indodana", defaultName: "Indodana", color: "#0a8f5b" },
  { key: "adira", label: "Adira Finance", defaultName: "Adira", color: "#0b5cab" },
  { key: "fif", label: "FIF Group", defaultName: "FIF", color: "#1d4e9e" },
  { key: "homecredit", label: "Home Credit", defaultName: "Home Credit", logo: "homecredit", color: "#e30613" },
  { key: "kreditpintar", label: "KreditPintar", defaultName: "KreditPintar", logo: "kreditpintar", color: "#6cc04a" },
  { key: "bfi", label: "BFI Finance", defaultName: "BFI", color: "#d4202c" },
  { key: "bca", label: "BCA", defaultName: "BCA", logo: "bca", color: "#0060af" },
  { key: "mandiri", label: "Mandiri", defaultName: "Mandiri", logo: "mandiri", color: "#003d79" },
  { key: "bni", label: "BNI", defaultName: "BNI", color: "#f26b1d" },
  { key: "bri", label: "BRI", defaultName: "BRI", color: "#00529c" },
  { key: "cimb", label: "CIMB Niaga", defaultName: "CIMB Niaga", color: "#7e1416" },
  { key: "kartukredit", label: "Kartu kredit lainnya", defaultName: "Kartu kredit", color: "#475569" },
];

export const PROVIDER_BY_KEY = new Map(PROVIDERS.map((p) => [p.key, p]));

/** Huruf awal untuk avatar: "Traveloka PayLater" → "TP", "Atome" → "AT". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Mengurutkan penyedia: yang terakhir dipakai lebih dulu, sisanya sesuai urutan bawaan. */
export function sortByRecent<T extends { key: string }>(list: T[], recentKeys: string[]): T[] {
  const rank = new Map(recentKeys.map((k, i) => [k, i]));
  return [...list].sort((a, b) => {
    const ra = rank.has(a.key) ? rank.get(a.key)! : Infinity;
    const rb = rank.has(b.key) ? rank.get(b.key)! : Infinity;
    return ra - rb; // sort stabil: yang belum pernah dipakai tetap berurutan seperti semula
  });
}

/** Menyaring penyedia menurut kata kunci pencarian (huruf besar/kecil diabaikan). */
export function filterProviders<T extends { label: string }>(list: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  return q ? list.filter((p) => p.label.toLowerCase().includes(q)) : list;
}

/** Data URL gambar kecil yang aman disimpan (logo kustom). */
export function isSafeLogoData(s: string): boolean {
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length <= 60_000;
}
