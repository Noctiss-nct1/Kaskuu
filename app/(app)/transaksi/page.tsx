import Link from "next/link";
import { Icon } from "@/components/icons";
import { Select } from "@/components/select";
import { Amount, EmptyState, TXN_SELECT, TxnRow, type TxnRowData } from "@/components/txn-ui";
import { getAccounts, getCategories, getSession, one, withKind } from "@/lib/data";
import { dayKey, fmtDay, startOfLocalDay } from "@/lib/format";

export const metadata = { title: "Transaksi" };

type SP = Record<string, string | string[] | undefined>;
const isDay = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isId = (s?: string) => !!s && /^[0-9a-f-]{36}$/i.test(s);

export default async function Transaksi({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await getSession();
  const [accounts, categories] = await Promise.all([getAccounts(), getCategories()]);

  const q = (one(sp.q) ?? "").trim().slice(0, 60);
  const tipe = ["masuk", "keluar", "transfer"].includes(one(sp.tipe) ?? "") ? (one(sp.tipe) as "masuk" | "keluar" | "transfer") : "";
  const akun = isId(one(sp.akun)) ? one(sp.akun)! : "";
  const kat = one(sp.kategori) === "none" ? "none" : isId(one(sp.kategori)) ? one(sp.kategori)! : "";
  const dari = isDay(one(sp.dari)) ? one(sp.dari)! : "";
  const sampai = isDay(one(sp.sampai)) ? one(sp.sampai)! : "";
  const limit = Math.min(Math.max(Number(one(sp.limit)) || 100, 100), 2000);

  // "Pemasukan"/"Pengeluaran" tidak menampilkan transfer atau setoran; "Transfer" hanya menampilkan transfer.
  const build = (kindFilter: boolean) => {
    let query = supabase
      .from("transactions")
      .select(TXN_SELECT, { count: "exact" })
      .eq("status", "tercatat")
      .order("occurred_at", { ascending: false })
      .order("id")
      .limit(limit);
    if (tipe === "transfer") query = query.eq("kind", "transfer");
    else if (tipe) {
      query = query.eq("type", tipe);
      if (kindFilter) query = query.eq("kind", "biasa");
    }
    if (akun) query = query.eq("account_id", akun);
    if (kat === "none") query = query.is("category_id", null);
    else if (kat) query = query.eq("category_id", kat);
    if (dari) query = query.gte("occurred_at", startOfLocalDay(dari).toISOString());
    if (sampai) query = query.lt("occurred_at", new Date(startOfLocalDay(sampai).getTime() + 86_400_000).toISOString());
    if (q) {
      const safe = q.replace(/[,()%*\\]/g, " ").trim();
      if (safe) query = query.or(`merchant.ilike.%${safe}%,note.ilike.%${safe}%`);
    }

    return query;
  };
  // Bila kolom kind belum ada (SQL Tahap 2 belum dijalankan), ulangi tanpa penyaring jenis.
  const { data, count } = await withKind((kindFilter) => build(kindFilter));
  const rows = (data ?? []) as TxnRowData[];

  const groups = new Map<string, TxnRowData[]>();
  for (const t of rows) {
    const k = dayKey(t.occurred_at);
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }

  const href = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const cur: Record<string, string> = { q, tipe, akun, kategori: kat, dari, sampai };
    for (const [k, v] of Object.entries({ ...cur, ...over })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/transaksi?${s}` : "/transaksi";
  };

  const filtered = !!(q || tipe || akun || kat || dari || sampai);
  const accName = accounts.find((a) => a.id === akun)?.name;
  const catName = kat === "none" ? "Belum dikategorikan" : categories.find((c) => c.id === kat)?.name;

  return (
    <div className="stagger space-y-4">
      <header className="flex items-end justify-between gap-3">
        <h1 className="text-xl font-bold">Transaksi</h1>
        <a href={`/api/export?dari=${dari}&sampai=${sampai}`} className="btn-ghost btn-sm" download>
          <Icon name="download" className="size-4" /> CSV
        </a>
      </header>

      <form action="/transaksi" className="space-y-3">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
          <input
            name="q" defaultValue={q} type="search" placeholder="Cari merchant atau catatan"
            aria-label="Cari transaksi" className="input pl-10"
          />
        </div>
        <details open={!!(akun || kat || dari || sampai)} className="rounded-xl border border-slate-200 bg-white px-3 py-1">
          <summary className="min-h-10 cursor-pointer select-none py-2 text-sm font-medium text-slate-700">Filter lanjutan</summary>
          <div className="grid gap-3 pb-3 pt-1 sm:grid-cols-2">
            <div>
              <label htmlFor="akun" className="label">Akun</label>
              <Select
                id="akun" name="akun" defaultValue={akun} title="Akun"
                options={[{ value: "", label: "Semua akun" }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
              />
            </div>
            <div>
              <label htmlFor="kategori" className="label">Kategori</label>
              <Select
                id="kategori" name="kategori" defaultValue={kat} title="Kategori"
                options={[
                  { value: "", label: "Semua kategori" },
                  { value: "none", label: "Belum dikategorikan" },
                  ...categories.map((c) => ({ value: c.id, label: `${c.icon} ${c.name} (${c.type})` })),
                ]}
              />
            </div>
            <div>
              <label htmlFor="dari" className="label">Dari tanggal</label>
              <input id="dari" name="dari" type="date" defaultValue={dari} className="input" />
            </div>
            <div>
              <label htmlFor="sampai" className="label">Sampai tanggal</label>
              <input id="sampai" name="sampai" type="date" defaultValue={sampai} className="input" />
            </div>
          </div>
        </details>
        {tipe && <input type="hidden" name="tipe" value={tipe} />}
        <button className="btn-primary btn-sm">Terapkan</button>
      </form>

      <nav aria-label="Jenis transaksi" className="flex flex-wrap gap-2">
        {[["", "Semua"], ["masuk", "Pemasukan"], ["keluar", "Pengeluaran"], ["transfer", "Transfer"]].map(([v, label]) => (
          <Link key={v} href={href({ tipe: v })} aria-current={tipe === v ? "true" : undefined} className={`chip ${tipe === v ? "chip-active" : ""}`}>
            {label}
          </Link>
        ))}
        {filtered && <Link href="/transaksi" className="chip text-blue-800">Hapus filter</Link>}
      </nav>

      {(accName || catName) && (
        <p className="text-xs text-slate-600">
          Menyaring: {[accName && `akun ${accName}`, catName && `kategori ${catName}`].filter(Boolean).join(", ")}
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyState title={filtered ? "Tidak ada transaksi yang cocok" : "Belum ada transaksi"}>
          {filtered ? "Coba ubah atau hapus filter." : "Ketuk tombol + untuk mencatat yang pertama."}
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {[...groups.entries()].map(([day, list]) => {
            // Transfer saling meniadakan (satu keluar, satu masuk), jadi tidak ikut dihitung dalam selisih harian.
            const net = list.filter((t) => t.kind !== "transfer").reduce((s, t) => s + (t.type === "masuk" ? 1 : -1) * Number(t.amount), 0);
            return (
              <section key={day} aria-label={fmtDay(day)}>
                <div className="mb-1 flex items-center justify-between px-2 text-xs font-semibold text-slate-600">
                  <h2>{fmtDay(day)}</h2>
                  <Amount type={net >= 0 ? "masuk" : "keluar"} value={Math.abs(net)} className="text-xs" />
                </div>
                <div className="card !p-1">{list.map((t) => <TxnRow key={t.id} t={t} />)}</div>
              </section>
            );
          })}
          <p className="text-center text-xs text-slate-600">
            Menampilkan {rows.length}
            {count != null && count > rows.length ? ` dari ${count}` : ""} transaksi
          </p>
          {count != null && count > rows.length && (
            <Link href={`${href({})}${href({}).includes("?") ? "&" : "?"}limit=${limit + 100}`} className="btn-ghost w-full">Muat lebih banyak</Link>
          )}
        </div>
      )}
    </div>
  );
}
