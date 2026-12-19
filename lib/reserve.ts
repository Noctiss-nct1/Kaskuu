import { depositDate, type Period } from "./installment-calc";
import { splitProportional } from "./installment-plan";

export interface ReserveItem {
  id: string;
  /** Alokasi per periode. */
  allocation: number;
  /** Yang ingin dicapai: tagihan terdekat (atau tunggakan / sisa utang). */
  target: number;
  /** Jatuh tempo; setoran setelah tanggal ini tidak lagi dihitung untuk cicilan ini. */
  due: string | null;
}

export interface ReserveState {
  id: string;
  /** Sudah disisihkan sampai hari ini. */
  reserved: number;
  target: number;
  full: boolean;
  /** Perkiraan terkumpul pada jatuh tempo (atau saat target tercapai) bila setoran terus berjalan dan dana terbatas. */
  projected: number;
}

export interface ReserveResult {
  /** Banyaknya setoran yang sudah berlaku sampai hari ini. */
  deposits: number;
  items: ReserveState[];
  /** Total yang sudah disisihkan, dan sisa dana, per hari ini. */
  spent: number;
  left: number;
  /** Tanggal setoran terakhir yang masih tertutup penuh oleh dana; null bila belum ada setoran. */
  lastFullDate: string | null;
  /** Tanggal dana tidak lagi cukup untuk setoran penuh; null bila semua target tercapai sebelum dana habis. */
  exhaustedOn: string | null;
}

const MAX_STEPS = 1200;

/**
 * Dana `pool` disisihkan otomatis tiap periode mulai `start` (setoran pertama pada `start`):
 * tiap cicilan mendapat alokasinya, dibatasi target dan jatuh temponya. Bila dana tak cukup untuk satu setoran penuh,
 * sisa dana dibagi sebanding lalu berhenti. Hasilnya keadaan per `today`, ditambah perkiraan sampai kapan dana cukup.
 */
export function reserveProgress(pool: number, start: string, today: string, period: Period, items: ReserveItem[]): ReserveResult {
  const reserved = new Map(items.map((i) => [i.id, 0]));
  let left = Math.max(0, Math.floor(pool));
  let deposits = 0;
  let snap: { reserved: Map<string, number>; left: number; deposits: number } | null = null;
  let lastFullDate: string | null = null;
  let exhaustedOn: string | null = null;
  const take = () => ({ reserved: new Map(reserved), left, deposits });

  for (let n = 1; n <= MAX_STEPS; n++) {
    const date = depositDate(start, period, n);
    if (!snap && date > today) snap = take();
    const want = items.map((i) => (i.allocation > 0 && (!i.due || date <= i.due) ? Math.max(0, Math.min(i.allocation, i.target - (reserved.get(i.id) ?? 0))) : 0));
    const sumWant = want.reduce((s, w) => s + w, 0);
    if (sumWant === 0) break;
    let give = want;
    let full = true;
    if (left < sumWant) {
      give = splitProportional(left, want);
      full = false;
      exhaustedOn = date;
    }
    items.forEach((i, k) => reserved.set(i.id, (reserved.get(i.id) ?? 0) + give[k]));
    left -= give.reduce((s, g) => s + g, 0);
    if (date <= today) deposits = n;
    if (!full) break;
    lastFullDate = date;
  }
  const at = snap ?? take();
  const states = items.map((i) => {
    const r = at.reserved.get(i.id) ?? 0;
    return { id: i.id, reserved: r, target: i.target, full: r >= i.target, projected: reserved.get(i.id) ?? 0 };
  });
  const spent = states.reduce((s, x) => s + x.reserved, 0);
  return { deposits: at.deposits, items: states, spent, left: at.left, lastFullDate, exhaustedOn };
}
