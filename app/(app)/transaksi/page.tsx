import Link from "next/link";
import { Icon } from "@/components/icons";
import { TxnFilter } from "@/components/txn-filter";
import { Amount, EmptyState, TXN_SELECT, TxnRow, type TxnRowData } from "@/components/txn-ui";
import { getAccounts, getCategories, getSession, one, withKind } from "@/lib/data";
import { dayKey, fmtDay, startOfLocalDay } from "@/lib/format";
import { categoryName } from "@/lib/i18n";
import { getLang, getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("Transaksi") };
}

type SP = Record<string, string | string[] | undefined>;
const isDay = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isId = (s?: string) => !!s && /^[0-9a-f-]{36}$/i.test(s);

export default async function Transaksi({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const t = await getT();
  const lang = await getLang();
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
    if (tipe === "transfer") query = query.in("kind", ["transfer", "tabungan"]);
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
  for (const row of rows) {
    const k = dayKey(row.occurred_at);
    groups.set(k, [...(groups.get(k) ?? []), row]);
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
  const catRaw = categories.find((c) => c.id === kat)?.name;
  const catName = kat === "none" ? t("Belum dikategorikan") : catRaw && categoryName(t, catRaw);

  return (
    <div className="stagger space-y-4">
      <header className="flex items-end justify-between gap-3">
        <h1 className="text-xl font-bold">{t("Transaksi")}</h1>
        <a href={`/api/export?dari=${dari}&sampai=${sampai}`} className="btn-ghost btn-sm" download>
          <Icon name="download" className="size-4" /> CSV
        </a>
      </header>

      <TxnFilter
        q={q} tipe={tipe} akun={akun} kat={kat} dari={dari} sampai={sampai}
        accountOptions={[{ value: "", label: t("Semua akun") }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
        categoryOptions={[
          { value: "", label: t("Semua kategori") },
          { value: "none", label: t("Belum dikategorikan") },
          ...categories.map((c) => ({ value: c.id, label: `${c.icon} ${categoryName(t, c.name)} (${c.type === "keluar" ? t("keluar") : t("masuk")})` })),
        ]}
      />

      <nav aria-label={t("Jenis transaksi")} className="flex flex-wrap gap-2">
        {[["", t("Semua")], ["masuk", t("Pemasukan")], ["keluar", t("Pengeluaran")], ["transfer", t("Transfer")]].map(([v, label]) => (
          <Link key={v} href={href({ tipe: v })} aria-current={tipe === v ? "true" : undefined} className={`chip ${tipe === v ? "chip-active" : ""}`}>
            {label}
          </Link>
        ))}
        {filtered && <Link href="/transaksi" className="chip text-blue-800">{t("Hapus filter")}</Link>}
      </nav>

      {(accName || catName) && (
        <p className="text-xs text-slate-600">
          {t("Menyaring:")} {[accName && t("akun {name}", { name: accName }), catName && t("kategori {name}", { name: catName })].filter(Boolean).join(", ")}
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyState title={filtered ? t("Tidak ada transaksi yang cocok") : t("Belum ada transaksi")}>
          {filtered ? t("Coba ubah atau hapus filter.") : t("Ketuk tombol + untuk mencatat yang pertama.")}
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {/* Layar sangat lebar (mis. browser di-zoom out): hari-hari dibagi dua kolom agar baris tidak terlalu panjang. */}
          <div className="space-y-4 2xl:block 2xl:columns-2 2xl:gap-6 2xl:space-y-0">
          {[...groups.entries()].map(([day, list]) => {
            // Transfer saling meniadakan (satu keluar, satu masuk), jadi tidak ikut dihitung dalam selisih harian.
            const net = list.filter((x) => x.kind !== "transfer" && x.kind !== "tabungan").reduce((s, x) => s + (x.type === "masuk" ? 1 : -1) * Number(x.amount), 0);
            return (
              <section key={day} aria-label={fmtDay(day, lang)} className="2xl:mb-4 2xl:break-inside-avoid">
                <div className="mb-1 flex items-center justify-between px-2 text-xs font-semibold text-slate-600">
                  <h2>{fmtDay(day, lang)}</h2>
                  <Amount type={net >= 0 ? "masuk" : "keluar"} value={Math.abs(net)} className="text-xs" />
                </div>
                <div className="card !p-1">{list.map((x) => <TxnRow key={x.id} t={x} />)}</div>
              </section>
            );
          })}
          </div>
          <p className="text-center text-xs text-slate-600">
            {count != null && count > rows.length
              ? t("Menampilkan {n} dari {total} transaksi", { n: rows.length, total: count })
              : t("Menampilkan {n} transaksi", { n: rows.length })}
          </p>
          {count != null && count > rows.length && (
            <Link href={`${href({})}${href({}).includes("?") ? "&" : "?"}limit=${limit + 100}`} className="btn-ghost w-full">{t("Muat lebih banyak")}</Link>
          )}
        </div>
      )}
    </div>
  );
}
