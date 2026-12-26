import { depositsBy, type Period } from "./installment-calc";

export interface PriorityInput {
  id: string;
  name: string;
  /** Yang harus terkumpul: tagihan terdekat atau tunggakan. */
  amount: number;
  /** Tanggal paling lambat terkumpul (jatuh tempo, atau tanggal selesai menyisihkan bila lebih awal). */
  due: string | null;
  overdue: boolean;
  /** Denda bila terlambat (per tagihan). */
  lateFee: number;
}

export type PriorityStatus = "penuh" | "sebagian" | "belum";

export interface PriorityRow extends PriorityInput {
  rank: number;
  /** Bagian dana yang dialokasikan ke cicilan ini. */
  funded: number;
  shortfall: number;
  status: PriorityStatus;
  /** Banyaknya setoran dari tanggal mulai sampai `due` (1 bila sudah jatuh tempo). */
  deposits: number;
  /** Setoran per periode agar `funded` terkumpul pada `due`. */
  perPeriod: number;
}

export interface PriorityPlan {
  rows: PriorityRow[];
  used: number;
  leftover: number;
  /** Total kekurangan dari semua cicilan. */
  short: number;
  fullCount: number;
}

/** Urutan prioritas: tunggakan, denda terbesar, jatuh tempo terdekat, lalu tagihan terkecil. */
export function sortByPriority<T extends PriorityInput>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    if (a.lateFee !== b.lateFee) return b.lateFee - a.lateFee;
    const ad = a.due ?? "9999-12-31";
    const bd = b.due ?? "9999-12-31";
    if (ad !== bd) return ad < bd ? -1 : 1;
    if (a.amount !== b.amount) return a.amount - b.amount;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Dana `pool` yang sudah dimiliki dialokasikan menurut prioritas: cicilan teratas ditutup penuh dulu, lalu berikutnya,
 * sampai dana habis (satu cicilan bisa tertutup sebagian). Setoran per periode dihitung dari tanggal mulai sampai
 * jatuh tempo masing-masing, jadi dana yang terlepas setelah satu cicilan jatuh tempo tidak terbuang.
 */
export function priorityPlan(pool: number, start: string, period: Period, items: PriorityInput[]): PriorityPlan {
  const list = sortByPriority(items.filter((i) => i.amount > 0 && (i.overdue || i.due)));
  let left = Math.max(0, Math.floor(pool));
  const rows = list.map((i, k): PriorityRow => {
    const funded = Math.min(left, i.amount);
    left -= funded;
    const deposits = i.overdue || !i.due ? 1 : Math.max(1, depositsBy(start, i.due, period));
    return {
      ...i,
      rank: k + 1,
      funded,
      shortfall: i.amount - funded,
      status: funded >= i.amount ? "penuh" : funded > 0 ? "sebagian" : "belum",
      deposits,
      perPeriod: funded > 0 ? Math.ceil(funded / deposits) : 0,
    };
  });
  return {
    rows,
    used: rows.reduce((s, r) => s + r.funded, 0),
    leftover: left,
    short: rows.reduce((s, r) => s + r.shortfall, 0),
    fullCount: rows.filter((r) => r.status === "penuh").length,
  };
}
