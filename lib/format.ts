import type { Lang } from "./i18n";

// Format uang & tanggal. Semua tanggal ditampilkan dalam WITA (Asia/Makassar, UTC+8, tanpa DST).

const TZ_OFFSET_MS = 8 * 3600 * 1000;
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_LONG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const DAYS_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTHS_SHORT_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAYS_LONG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const DAYS_LONG_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_SHORT_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** 1250000 → "Rp 1.250.000" (negatif: "−Rp 1.000") */
export function rupiah(n: number): string {
  const v = Math.round(n);
  return `${v < 0 ? "−" : ""}Rp ${nf.format(Math.abs(v))}`;
}

/** Angka ringkas untuk sumbu grafik: 1.500.000 → "1,5 jt" */
export function rupiahCompact(n: number): string {
  const a = Math.abs(n);
  const s = n < 0 ? "−" : "";
  if (a >= 1_000_000_000) return `${s}${(a / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  if (a >= 1_000_000) return `${s}${(a / 1_000_000).toFixed(1).replace(".", ",").replace(/,0$/, "")} jt`;
  if (a >= 1_000) return `${s}${Math.round(a / 1_000)} rb`;
  return `${s}${a}`;
}

/** Bagian-bagian tanggal dalam WITA. */
export function localParts(d: Date | string) {
  const t = new Date(d instanceof Date ? d.getTime() : Date.parse(d));
  const s = new Date(t.getTime() + TZ_OFFSET_MS);
  return {
    y: s.getUTCFullYear(),
    m: s.getUTCMonth() + 1,
    d: s.getUTCDate(),
    hh: s.getUTCHours(),
    mm: s.getUTCMinutes(),
    ss: s.getUTCSeconds(),
    dow: s.getUTCDay(),
  };
}

const p2 = (n: number) => String(n).padStart(2, "0");

/** "2026-12-15" (hari menurut WITA) */
export function dayKey(d: Date | string): string {
  const w = localParts(d);
  return `${w.y}-${p2(w.m)}-${p2(w.d)}`;
}

/** "2026-12" (bulan menurut WITA) */
export function monthKey(d: Date | string): string {
  const w = localParts(d);
  return `${w.y}-${p2(w.m)}`;
}

/** Awal hari/bulan WITA sebagai Date (UTC instant). */
export function startOfLocalDay(key: string): Date {
  return new Date(`${key}T00:00:00+08:00`);
}
export function startOfLocalMonth(ym: string): Date {
  return new Date(`${ym}-01T00:00:00+08:00`);
}

export function addMonths(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${p2((idx % 12) + 1)}`;
}

export function isMonthKey(s: string | undefined | null): s is string {
  return !!s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function monthLabel(ym: string, short = false, lang: Lang = "id"): string {
  const [y, m] = ym.split("-").map(Number);
  if (lang === "en") return short ? `${MONTHS_SHORT_EN[m - 1]} ${String(y).slice(2)}` : `${MONTHS_LONG_EN[m - 1]} ${y}`;
  return short ? `${MONTHS_SHORT[m - 1]} ${String(y).slice(2)}` : `${MONTHS_LONG[m - 1]} ${y}`;
}

/** "Sen, 14 Des 2026" (Inggris: "Mon, Dec 14, 2026") */
export function fmtDay(d: Date | string, lang: Lang = "id"): string {
  const w = localParts(d);
  if (lang === "en") return `${DAYS_SHORT_EN[w.dow]}, ${MONTHS_SHORT_EN[w.m - 1]} ${w.d}, ${w.y}`;
  return `${DAYS_SHORT[w.dow]}, ${w.d} ${MONTHS_SHORT[w.m - 1]} ${w.y}`;
}

/** "Kamis, 17 Desember 2026" (Inggris: "Thursday, December 17, 2026") */
export function fmtFullDay(d: Date | string, lang: Lang = "id"): string {
  const w = localParts(d);
  if (lang === "en") return `${DAYS_LONG_EN[w.dow]}, ${MONTHS_LONG_EN[w.m - 1]} ${w.d}, ${w.y}`;
  return `${DAYS_LONG[w.dow]}, ${w.d} ${MONTHS_LONG[w.m - 1]} ${w.y}`;
}

/** "14 Des 2026" (Inggris: "Dec 14, 2026") */
export function fmtDate(d: Date | string, lang: Lang = "id"): string {
  const w = localParts(d);
  if (lang === "en") return `${MONTHS_SHORT_EN[w.m - 1]} ${w.d}, ${w.y}`;
  return `${w.d} ${MONTHS_SHORT[w.m - 1]} ${w.y}`;
}

/** "07:01" */
export function fmtTime(d: Date | string): string {
  const w = localParts(d);
  return `${p2(w.hh)}:${p2(w.mm)}`;
}

export function fmtDateTime(d: Date | string, lang: Lang = "id"): string {
  return `${fmtDate(d, lang)} ${fmtTime(d)}`;
}

/** Nilai untuk <input type="datetime-local"> dalam WITA: "2026-12-15T07:01" */
export function toLocalInput(d: Date | string): string {
  const w = localParts(d);
  return `${w.y}-${p2(w.m)}-${p2(w.d)}T${p2(w.hh)}:${p2(w.mm)}`;
}

/** Kebalikannya: "2026-12-15T07:01" (WITA) → ISO UTC. null bila tidak valid. */
export function fromLocalInput(s: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return null;
  const d = new Date(`${s}:00+08:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** "baru saja", "5 menit lalu", "3 jam lalu", atau tanggal. */
export function timeAgo(d: Date | string, now = Date.now(), lang: Lang = "id"): string {
  const diff = Math.max(0, now - new Date(d).getTime());
  const min = Math.floor(diff / 60000);
  const en = lang === "en";
  if (min < 1) return en ? "just now" : "baru saja";
  if (min < 60) return en ? `${min} min ago` : `${min} menit lalu`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return en ? `${hr} h ago` : `${hr} jam lalu`;
  const day = Math.floor(hr / 24);
  if (day < 7) return en ? `${day} d ago` : `${day} hari lalu`;
  return fmtDate(d, lang);
}
