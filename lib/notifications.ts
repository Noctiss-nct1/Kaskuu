import { fmtDate, rupiah } from "./format";
import { diffDays, type Summary } from "./installments";

export type NotifLevel = "danger" | "warn" | "info";

export interface Notif {
  id: string;
  level: NotifLevel;
  title: string;
  detail: string;
  href: string;
}

export interface NotifInput {
  today: string;
  pending: number;
  installments: { id: string; name: string; summary: Summary }[];
  budgets: { id: string; name: string; icon: string; used: number; limit: number }[];
  /** Tagihan yang jatuh tempo dalam sekian hari ke depan diberi tahu lebih awal. */
  soonDays?: number;
}

const ORDER: Record<NotifLevel, number> = { danger: 0, warn: 1, info: 2 };

/** Menyusun daftar notifikasi di dalam aplikasi (urut dari yang paling mendesak). */
export function buildNotifications({ today, pending, installments, budgets, soonDays = 3 }: NotifInput): Notif[] {
  const out: Notif[] = [];

  for (const { id, name, summary: s } of installments) {
    if (s.status === "lunas" || !s.next) continue;
    const href = `/cicilan/${id}`;
    if (s.status === "terlambat") {
      const n = s.overdueCount;
      out.push({
        id: `c-${id}`, level: "danger", href,
        title: `${name} terlambat`,
        detail: `${n > 1 ? `${n} tagihan terlambat · ` : ""}sisa ${rupiah(s.remaining)}${s.next.due ? ` · sejak ${fmtDate(s.next.due)}` : ""}`,
      });
    } else if (s.status === "jatuh_tempo") {
      out.push({ id: `c-${id}`, level: "warn", href, title: `${name} jatuh tempo hari ini`, detail: `Tagihan ${rupiah(s.next.amount)}` });
    } else if (s.next.due) {
      const left = diffDays(today, s.next.due);
      if (left > 0 && left <= soonDays) {
        out.push({ id: `c-${id}`, level: "info", href, title: `${name} jatuh tempo ${left} hari lagi`, detail: `${fmtDate(s.next.due)} · ${rupiah(s.next.amount)}` });
      }
    }
  }

  for (const b of budgets) {
    if (b.limit <= 0 || b.used < b.limit * 0.8) continue;
    const over = b.used >= b.limit;
    out.push({
      id: `b-${b.id}`, level: over ? "danger" : "warn", href: "/anggaran",
      title: `Anggaran ${b.icon} ${b.name} ${over ? "melebihi batas" : "hampir habis"}`,
      detail: `${Math.round((b.used / b.limit) * 100)}% · ${rupiah(b.used)} dari ${rupiah(b.limit)}`,
    });
  }

  if (pending > 0) {
    out.push({ id: "pending", level: "warn", href: "/tinjau", title: `${pending} transaksi perlu ditinjau`, detail: "Transaksi otomatis menunggu persetujuanmu" });
  }

  return out.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}

export interface DigestPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

/**
 * Ringkasan harian untuk notifikasi push. Kosong (null) bila tidak ada yang perlu diberi tahu,
 * supaya tidak mengirim notifikasi "tidak ada apa-apa".
 */
export function digestPayload(items: Notif[], maxLines = 3): DigestPayload | null {
  if (items.length === 0) return null;
  if (items.length === 1) {
    const n = items[0];
    return { title: n.title, body: n.detail, url: n.href, tag: "kaskuu-harian" };
  }
  const lines = items.slice(0, maxLines).map((n) => `• ${n.title}`);
  const more = items.length - lines.length;
  if (more > 0) lines.push(`+${more} lainnya`);
  return { title: `Kaskuu: ${items.length} hal perlu perhatian`, body: lines.join("\n"), url: "/", tag: "kaskuu-harian" };
}
