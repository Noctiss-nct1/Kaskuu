import { fmtDate, rupiah } from "./format";
import { categoryName, makeT, type Lang } from "./i18n";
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
  /** Bahasa teks notifikasi (bawaan Indonesia; pengingat push harian memakai bawaan). */
  lang?: Lang;
}

const ORDER: Record<NotifLevel, number> = { danger: 0, warn: 1, info: 2 };

/** Menyusun daftar notifikasi di dalam aplikasi (urut dari yang paling mendesak). */
export function buildNotifications({ today, pending, installments, budgets, soonDays = 3, lang = "id" }: NotifInput): Notif[] {
  const out: Notif[] = [];
  const t = makeT(lang);

  for (const { id, name, summary: s } of installments) {
    if (s.status === "lunas" || !s.next) continue;
    const href = `/cicilan/${id}`;
    if (s.status === "terlambat") {
      const n = s.overdueCount;
      const detail = [
        n > 1 ? t("{n} tagihan terlambat", { n }) : "",
        t("sisa {amount}", { amount: rupiah(s.remaining) }),
        s.next.due ? t("sejak {date}", { date: fmtDate(s.next.due, lang) }) : "",
      ].filter(Boolean).join(" · ");
      out.push({ id: `c-${id}`, level: "danger", href, title: t("{name} terlambat", { name }), detail });
    } else if (s.status === "jatuh_tempo") {
      out.push({ id: `c-${id}`, level: "warn", href, title: t("{name} jatuh tempo hari ini", { name }), detail: t("Tagihan {amount}", { amount: rupiah(s.next.amount) }) });
    } else if (s.next.due) {
      const left = diffDays(today, s.next.due);
      if (left > 0 && left <= soonDays) {
        out.push({
          id: `c-${id}`, level: "info", href,
          title: left === 1 ? t("{name} jatuh tempo besok", { name }) : t("{name} jatuh tempo {n} hari lagi", { name, n: left }),
          detail: `${fmtDate(s.next.due, lang)} · ${rupiah(s.next.amount)}`,
        });
      }
    }
  }

  for (const b of budgets) {
    if (b.limit <= 0 || b.used < b.limit * 0.8) continue;
    const over = b.used >= b.limit;
    out.push({
      id: `b-${b.id}`, level: over ? "danger" : "warn", href: "/anggaran",
      title: over ? t("Anggaran {icon} {name} melebihi batas", { icon: b.icon, name: categoryName(t, b.name) }) : t("Anggaran {icon} {name} hampir habis", { icon: b.icon, name: categoryName(t, b.name) }),
      detail: t("{pct}% · {used} dari {limit}", { pct: Math.round((b.used / b.limit) * 100), used: rupiah(b.used), limit: rupiah(b.limit) }),
    });
  }

  if (pending > 0) {
    out.push({ id: "pending", level: "warn", href: "/tinjau", title: t("{n} transaksi perlu ditinjau", { n: pending }), detail: t("Transaksi otomatis menunggu persetujuanmu") });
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
