import Link from "next/link";
import { fmtTime, rupiah } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { Icon } from "./icons";
import { CatName, Tx } from "./tx";

export type TxnRowData = Transaction & {
  accounts: { name: string } | null;
  categories: { name: string; icon: string } | null;
};

/** Nominal: warna + tanda +/− + ikon panah, jadi artinya tidak bergantung pada warna saja. */
export function Amount({ type, value, className = "" }: { type: "masuk" | "keluar"; value: number; className?: string }) {
  const masuk = type === "masuk";
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap font-semibold tabular-nums ${
        masuk ? "text-green-700" : "text-red-600"
      } ${className}`}
    >
      <Icon name={masuk ? "down" : "up"} className="size-3.5" />
      <span className="sr-only">{masuk ? <Tx>Uang masuk</Tx> : <Tx>Uang keluar</Tx>}</span>
      {masuk ? "+" : "−"}
      {rupiah(value)}
    </span>
  );
}

export function AutoBadge({ t }: { t: Pick<Transaction, "source" | "status"> }) {
  if (t.status === "perlu_ditinjau") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-600/40 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        <Icon name="alert" className="size-3" /> <Tx>Perlu ditinjau</Tx>
      </span>
    );
  }
  if (t.source === "manual") return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
      <Icon name="bolt" className="size-3" /> <Tx>Otomatis</Tx>
    </span>
  );
}

/** Label kecil untuk transfer dan setoran dana cicilan (bukan pemasukan/pengeluaran). */
export function KindBadge({ kind }: { kind?: string }) {
  if (kind !== "transfer" && kind !== "setoran" && kind !== "tabungan") return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
      {kind === "transfer" ? <Tx>Transfer</Tx> : kind === "tabungan" ? <Tx>Tabungan</Tx> : <Tx>Setoran dana cicilan</Tx>}
    </span>
  );
}

export function TxnRow({ t }: { t: TxnRowData }) {
  const transfer = t.kind === "transfer";
  const title = t.merchant || t.note || (t.categories?.name && <CatName name={t.categories.name} />) || (transfer ? <Tx>Transfer</Tx> : t.type === "masuk" ? <Tx>Pemasukan</Tx> : <Tx>Pengeluaran</Tx>);
  return (
    <Link
      href={`/transaksi/${t.id}`}
      className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-blue-50/60 focus-visible:outline-2 focus-visible:outline-blue-600"
    >
      <span
        className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-50 text-lg"
        aria-hidden="true"
      >
        {transfer ? "🔁" : t.kind === "tabungan" ? "🐷" : (t.categories?.icon ?? (t.type === "masuk" ? "📥" : "📤"))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-900">{title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
          <span>{fmtTime(t.occurred_at)}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{transfer ? <Tx>Transfer antar dompet</Tx> : (t.categories?.name ? <CatName name={t.categories.name} /> : (t.kind === "setoran" ? <Tx>Setoran</Tx> : t.kind === "tabungan" ? <Tx>Tabungan</Tx> : <Tx>Belum dikategorikan</Tx>))}</span>
          {t.accounts && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{t.accounts.name}</span>
            </>
          )}
          <AutoBadge t={t} />
          <KindBadge kind={t.kind} />
        </span>
      </span>
      <Amount type={t.type} value={t.amount} className="text-sm" />
    </Link>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/50 px-4 py-8 text-center">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {children && <div className="mt-1 text-sm text-slate-600">{children}</div>}
    </div>
  );
}

export const TXN_SELECT = "*, accounts(name), categories(name,icon)";
