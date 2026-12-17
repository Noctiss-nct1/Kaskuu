import { type Status } from "@/lib/installments";
import { PROVIDER_BY_KEY } from "@/lib/providers";
import type { CustomProvider, Installment } from "@/lib/types";
import type { BadgeSource } from "./provider-badge";
import { Tx } from "./tx";

const TONE: Record<Status, string> = {
  belum: "bg-slate-100 text-slate-700",
  jatuh_tempo: "border border-amber-600/40 bg-amber-50 text-amber-900",
  lunas: "bg-green-50 text-green-800",
  terlambat: "border border-red-600/30 bg-red-50 text-red-700",
};

/** Status ditulis dengan kata (bukan hanya warna). */
export function StatusChip({ status }: { status: Status }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[status]}`}>{status === "belum" ? <Tx>Belum jatuh tempo</Tx> : status === "jatuh_tempo" ? <Tx>{"Jatuh tempo||status"}</Tx> : status === "lunas" ? <Tx>Lunas</Tx> : <Tx>Terlambat</Tx>}</span>;
}

export function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full bg-blue-800" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function badgeSource(i: Installment, custom: CustomProvider[]): BadgeSource {
  return {
    providerKey: i.provider_key && PROVIDER_BY_KEY.has(i.provider_key) ? i.provider_key : null,
    custom: i.provider_id ? (custom.find((c) => c.id === i.provider_id) ?? null) : null,
    fallbackName: i.name,
  };
}

/** Penyedia yang terakhir dipakai (paling baru dulu), untuk mengurutkan daftar pilihan. */
export function recentProviderKeys(list: Installment[]): string[] {
  const out: string[] = [];
  for (const i of list) {
    const k = i.provider_key ? `b:${i.provider_key}` : i.provider_id ? `c:${i.provider_id}` : null;
    if (k && !out.includes(k)) out.push(k);
  }
  return out;
}
