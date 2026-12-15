import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Icon } from "@/components/icons";
import {
  deleteAccount, deleteAllRawTexts, deleteCategory, deleteEverything, deleteRule, saveAccount, saveCategory, saveRule,
  setAccountArchived, signOut,
} from "@/lib/actions";
import { BANK_OPTIONS } from "@/lib/banks";
import { getAccounts, getCategories, getSession } from "@/lib/data";
import { dayKey, monthKey, rupiah, startOfWibMonth } from "@/lib/format";
import { KIND_LABEL, type AccountWithBalance } from "@/lib/types";

export const metadata = { title: "Pengaturan" };

function AccountFields({ a }: { a?: AccountWithBalance }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`an-${a?.id ?? "new"}`}>Nama akun</label>
        <input id={`an-${a?.id ?? "new"}`} name="name" required maxLength={60} defaultValue={a?.name} placeholder="mis. BCA Tabungan" className="input" />
      </div>
      <div>
        <label className="label" htmlFor={`ak-${a?.id ?? "new"}`}>Jenis</label>
        <select id={`ak-${a?.id ?? "new"}`} name="kind" defaultValue={a?.kind ?? "bank"} className="input">
          {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`ao-${a?.id ?? "new"}`}>Saldo awal (Rp)</label>
        <input id={`ao-${a?.id ?? "new"}`} name="opening_balance" inputMode="numeric" defaultValue={a?.opening_balance ?? 0} className="input" />
      </div>
      <div>
        <label className="label" htmlFor={`ab-${a?.id ?? "new"}`}>Bank (untuk pencocokan otomatis)</label>
        <select id={`ab-${a?.id ?? "new"}`} name="bank_key" defaultValue={a?.bank_key ?? ""} className="input">
          <option value="">— bukan BCA/Mandiri —</option>
          {BANK_OPTIONS.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`al-${a?.id ?? "new"}`}>4 digit akhir rekening</label>
        <input id={`al-${a?.id ?? "new"}`} name="last4" inputMode="numeric" maxLength={4} pattern="\d{4}" defaultValue={a?.last4 ?? ""} placeholder="1234" className="input" />
      </div>
    </div>
  );
}

export default async function Pengaturan() {
  const { supabase, user } = await getSession();
  const [accounts, categories, rulesRes] = await Promise.all([
    getAccounts(),
    getCategories(),
    supabase.from("rules").select("id,pattern,category_id").order("pattern"),
  ]);
  const rules = rulesRes.data ?? [];
  const catById = new Map(categories.map((c) => [c.id, c]));
  const monthStart = dayKey(startOfWibMonth(monthKey(new Date())));

  return (
    <div className="stagger space-y-4">
      <header>
        <h1 className="text-xl font-bold">Pengaturan</h1>
        <p className="text-sm text-slate-600">Masuk sebagai {user.email}</p>
      </header>

      <Link href="/sumber" className="card flex min-h-14 items-center gap-3 hover:bg-blue-50/50">
        <span className="grid size-10 place-items-center rounded-full bg-blue-50 text-blue-600"><Icon name="link" /></span>
        <span className="flex-1">
          <span className="block text-sm font-semibold">Sumber otomatis</span>
          <span className="block text-xs text-slate-600">Email forward, tempel teks, webhook ponsel</span>
        </span>
        <Icon name="chevron" className="size-4 text-slate-400" />
      </Link>

      {/* ── Akun ── */}
      <section id="akun" className="card scroll-mt-4" aria-label="Akun">
        <h2 className="mb-1 text-sm font-semibold">Akun</h2>
        <p className="mb-3 text-xs text-slate-600">Rekening bank, e-wallet, dan tunai. Saldo berjalan = saldo awal + masuk − keluar.</p>
        <ul className="space-y-2">
          {accounts.map((a) => (
            <li key={a.id} className={`rounded-xl border border-slate-200 ${a.archived ? "bg-slate-50" : ""}`}>
              <details>
                <summary className="flex min-h-12 cursor-pointer select-none items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{a.name}{a.archived && " (diarsipkan)"}</span>
                    <span className="block text-xs text-slate-600">
                      {KIND_LABEL[a.kind]}{a.bank_key ? ` · ${a.bank_key.toUpperCase()}` : ""}{a.last4 ? ` ••${a.last4}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{rupiah(a.balance)}</span>
                </summary>
                <div className="space-y-3 border-t border-slate-100 p-3">
                  <ActionForm action={saveAccount} className="space-y-3">
                    <AccountFields a={a} />
                    <SubmitButton className="btn-primary btn-sm">Simpan akun</SubmitButton>
                  </ActionForm>
                  <div className="flex flex-wrap gap-2">
                    <form action={setAccountArchived}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="archived" value={a.archived ? "0" : "1"} />
                      <button className="btn-ghost btn-sm">{a.archived ? "Aktifkan kembali" : "Arsipkan"}</button>
                    </form>
                    <ActionForm action={deleteAccount}>
                      <input type="hidden" name="id" value={a.id} />
                      <SubmitButton className="btn-danger btn-sm" pendingText="…">Hapus</SubmitButton>
                    </ActionForm>
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <details className="mt-3 rounded-xl border border-dashed border-blue-200 bg-blue-50/40" open={accounts.length === 0}>
          <summary className="flex min-h-12 cursor-pointer select-none items-center gap-2 px-3 text-sm font-semibold text-blue-800">
            <Icon name="plus" className="size-4" /> Tambah akun
          </summary>
          <ActionForm action={saveAccount} className="space-y-3 p-3">
            <AccountFields />
            <SubmitButton className="btn-primary btn-sm">Buat akun</SubmitButton>
          </ActionForm>
        </details>
      </section>

      {/* ── Kategori ── */}
      <section className="card" aria-label="Kategori">
        <h2 className="mb-3 text-sm font-semibold">Kategori</h2>
        {(["keluar", "masuk"] as const).map((type) => (
          <div key={type} className="mb-3">
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">{type === "keluar" ? "Pengeluaran" : "Pemasukan"}</h3>
            <ul className="space-y-1">
              {categories.filter((c) => c.type === type).map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <ActionForm action={saveCategory} className="flex flex-1 items-center gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="type" value={c.type} />
                    <input name="icon" defaultValue={c.icon} maxLength={8} aria-label={`Ikon ${c.name}`} className="input !w-14 px-1 text-center text-lg" />
                    <input name="name" defaultValue={c.name} maxLength={40} aria-label="Nama kategori" className="input flex-1" />
                    <SubmitButton className="btn-soft btn-sm" pendingText="…">Simpan</SubmitButton>
                  </ActionForm>
                  <form action={deleteCategory}>
                    <input type="hidden" name="id" value={c.id} />
                    <button aria-label={`Hapus kategori ${c.name}`} className="grid size-10 place-items-center rounded-lg text-red-700 hover:bg-red-50">
                      <Icon name="trash" className="size-4" />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <ActionForm action={saveCategory} className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
          <div>
            <label className="label" htmlFor="nc-icon">Ikon</label>
            <input id="nc-icon" name="icon" defaultValue="🏷️" maxLength={8} className="input !w-14 px-1 text-center text-lg" />
          </div>
          <div className="min-w-32 flex-1">
            <label className="label" htmlFor="nc-name">Kategori baru</label>
            <input id="nc-name" name="name" required maxLength={40} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="nc-type">Tipe</label>
            <select id="nc-type" name="type" className="input"><option value="keluar">Keluar</option><option value="masuk">Masuk</option></select>
          </div>
          <SubmitButton className="btn-primary">Tambah</SubmitButton>
        </ActionForm>
        <p className="mt-2 text-xs text-slate-600">Menghapus kategori tidak menghapus transaksinya; transaksi itu menjadi “Belum dikategorikan”.</p>
      </section>

      {/* ── Aturan merchant ── */}
      <section className="card" aria-label="Aturan merchant">
        <h2 className="text-sm font-semibold">Aturan merchant → kategori</h2>
        <p className="mb-3 text-xs text-slate-600">
          Transaksi otomatis yang merchant-nya memuat pola ini langsung dikategorikan. Saat kamu mengoreksi kategori transaksi otomatis, aturan baru dibuat sendiri.
        </p>
        {rules.length === 0 ? (
          <p className="mb-3 text-sm text-slate-600">Belum ada aturan.</p>
        ) : (
          <ul className="mb-3 divide-y divide-slate-100">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="min-w-0 truncate">
                  <code className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-800">{r.pattern}</code>
                  {" → "}{catById.get(r.category_id)?.icon} {catById.get(r.category_id)?.name ?? "?"}
                </span>
                <form action={deleteRule}>
                  <input type="hidden" name="id" value={r.id} />
                  <button aria-label={`Hapus aturan ${r.pattern}`} className="grid size-10 place-items-center rounded-lg text-red-700 hover:bg-red-50">
                    <Icon name="trash" className="size-4" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={saveRule} className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label className="label" htmlFor="r-pat">Nama merchant memuat…</label>
            <input id="r-pat" name="pattern" required minLength={2} maxLength={80} placeholder="mis. kopi kenangan" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="r-cat">Kategori</label>
            <select id="r-cat" name="category_id" required defaultValue="" className="input">
              <option value="" disabled>Pilih…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name} ({c.type})</option>)}
            </select>
          </div>
          <SubmitButton className="btn-primary">Tambah</SubmitButton>
        </ActionForm>
      </section>

      {/* ── Ekspor ── */}
      <section className="card" aria-label="Ekspor">
        <h2 className="mb-2 text-sm font-semibold">Ekspor CSV</h2>
        <form action="/api/export" className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label className="label" htmlFor="x-dari">Dari</label>
            <input id="x-dari" name="dari" type="date" defaultValue={monthStart} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="x-sampai">Sampai</label>
            <input id="x-sampai" name="sampai" type="date" defaultValue={dayKey(new Date())} className="input" />
          </div>
          <button className="btn-primary"><Icon name="download" className="size-4" /> Unduh</button>
        </form>
      </section>

      {/* ── Privasi ── */}
      <section className="card space-y-3" aria-label="Privasi dan data">
        <h2 className="text-sm font-semibold">Privasi &amp; data</h2>
        <p className="text-sm text-slate-700">
          Kaskuu hanya membaca email dari pengirim bank di daftar putih; email lain dibuang tanpa disimpan. Aplikasi tidak pernah meminta PIN, OTP, atau kata sandi m-banking.
          Teks email asli disimpan terenkripsi, dengan OTP, tautan, dan nomor panjang yang sudah disamarkan (rekening hanya 4 digit terakhir). Tidak ada data yang dikirim ke layanan AI.
          Data setiap akun terpisah di database dan hanya bisa dibaca pemiliknya. Anda bisa menghapus seluruh akun dan data kapan saja di bawah ini.
        </p>
        <form action={deleteAllRawTexts}>
          <SubmitButton className="btn-ghost" pendingText="Menghapus…">Hapus semua teks email asli (transaksi tetap ada)</SubmitButton>
        </form>

        <details className="rounded-xl border border-red-200 p-3">
          <summary className="cursor-pointer select-none text-sm font-semibold text-red-700">Hapus seluruh akun dan data</summary>
          <ActionForm action={deleteEverything} className="mt-3 space-y-2">
            <p className="text-sm text-slate-700">Semua akun, transaksi, kategori, dan koneksi dihapus permanen dan tidak bisa dikembalikan. Ekspor CSV dulu bila perlu.</p>
            <label className="label" htmlFor="del-confirm">Ketik HAPUS untuk melanjutkan</label>
            <input id="del-confirm" name="confirm" autoComplete="off" className="input" />
            <SubmitButton className="btn-danger" pendingText="Menghapus…">Hapus permanen</SubmitButton>
          </ActionForm>
        </details>
      </section>

      <form action={signOut}>
        <SubmitButton className="btn-ghost w-full" pendingText="Keluar…">Keluar</SubmitButton>
      </form>
    </div>
  );
}
