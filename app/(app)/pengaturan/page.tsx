import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { LogoutButton } from "@/components/logout-button";
import { Preferences } from "@/components/preferences";
import { PushToggle } from "@/components/push-toggle";
import { Select } from "@/components/select";
import { changePin, deleteAllRawTexts, deleteCategory, deleteEverything, deleteRule, saveCategory, saveProfile, saveRule } from "@/lib/actions";
import { getCategories, getProfileInfo, getSession } from "@/lib/data";
import { dayKey, monthKey, startOfLocalMonth } from "@/lib/format";

export const metadata = { title: "Pengaturan" };

export default async function Pengaturan() {
  const { supabase, user } = await getSession();
  const [categories, rulesRes, profile] = await Promise.all([
    getCategories(),
    supabase.from("rules").select("id,pattern,category_id").order("pattern"),
    getProfileInfo(),
  ]);
  const rules = rulesRes.data ?? [];
  const catById = new Map(categories.map((c) => [c.id, c]));
  const monthStart = dayKey(startOfLocalMonth(monthKey(new Date())));

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold">Pengaturan</h1>
        <p className="text-sm text-slate-600">{profile.name ? `Masuk sebagai ${profile.name}` : "Kamu sudah masuk"}</p>
      </header>

      <div className="stagger grid items-start gap-4 lg:grid-cols-2">
      <div className="space-y-4">
      {/* ── Profil ── */}
      <section className="card" aria-label="Profil">
        <h2 className="mb-3 text-sm font-semibold">Profil</h2>
        <ActionForm action={saveProfile} className="space-y-3">
          <div>
            <label className="label" htmlFor="pf-name">Nama</label>
            <input id="pf-name" name="name" defaultValue={profile.name} required minLength={2} maxLength={60} autoComplete="name" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="pf-phone">Nomor HP (opsional)</label>
            <input id="pf-phone" name="phone" defaultValue={profile.phone} inputMode="tel" autoComplete="tel" maxLength={20} className="input" placeholder="mis. 081234567890" />
          </div>
          <div>
            <label className="label" htmlFor="pf-email">Email</label>
            <input id="pf-email" value={user.email} readOnly aria-readonly="true" tabIndex={-1} className="input bg-slate-50 text-slate-600" />
            <p className="mt-1 text-xs text-slate-600">Email dipakai untuk masuk dan tidak bisa diubah di sini.</p>
          </div>
          {!profile.ready && <p className="text-xs font-medium text-amber-700">Profil butuh pembaruan database (SQL Profil) yang belum dijalankan; perubahan belum bisa disimpan.</p>}
          <SubmitButton className="btn-primary">Simpan profil</SubmitButton>
        </ActionForm>
      </section>

      {/* ── Keamanan ── */}
      <section className="card" aria-label="Keamanan">
        <h2 className="text-sm font-semibold">Keamanan</h2>
        <p className="mb-3 text-xs text-slate-600">
          {user.hasPin
            ? "Ganti PIN yang dipakai untuk masuk dengan email."
            : "Akunmu masuk lewat Google. Buat PIN bila ingin bisa masuk juga dengan email dan PIN."}
        </p>
        <ActionForm action={changePin} className="space-y-3">
          <div>
            <label className="label" htmlFor="pin-baru">{user.hasPin ? "PIN baru" : "Buat PIN"} (minimal 6 karakter)</label>
            <input id="pin-baru" name="pin" type="password" required minLength={6} maxLength={72} autoComplete="new-password" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="pin-ulang">Ulangi PIN</label>
            <input id="pin-ulang" name="pin2" type="password" required minLength={6} maxLength={72} autoComplete="new-password" className="input" />
          </div>
          <SubmitButton className="btn-primary">{user.hasPin ? "Ganti PIN" : "Buat PIN"}</SubmitButton>
        </ActionForm>
      </section>

      {/* ── Preferensi ── */}
      <section className="card" aria-label="Preferensi">
        <h2 className="mb-3 text-sm font-semibold">Preferensi</h2>
        <Preferences />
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
            <Select id="nc-type" name="type" defaultValue="keluar" title="Tipe kategori" options={[{ value: "keluar", label: "Keluar" }, { value: "masuk", label: "Masuk" }]} />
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
            <Select
              id="r-cat" name="category_id" required placeholder="Pilih…" title="Kategori"
              options={categories.map((c) => ({ value: c.id, label: `${c.icon} ${c.name} (${c.type})` }))}
            />
          </div>
          <SubmitButton className="btn-primary">Tambah</SubmitButton>
        </ActionForm>
      </section>

      </div>
      <div className="space-y-4">
      {/* ── Otomatisasi ── */}
      <section aria-label="Otomatisasi">
        <Link href="/sumber" prefetch className="card flex min-h-16 items-center gap-3 hover:bg-blue-50/50">
          <span className="grid size-10 place-items-center rounded-full bg-blue-50 text-blue-600"><Icon name="link" /></span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">Otomatisasi: sumber transaksi</span>
            <span className="block text-xs text-slate-600">Email forward, tempel teks notifikasi, webhook ponsel</span>
          </span>
          <Icon name="chevron" className="size-4 text-slate-400" />
        </Link>
      </section>

      {/* ── Notifikasi push ── */}
      <section className="card space-y-2" aria-label="Notifikasi">
        <h2 className="text-sm font-semibold">Notifikasi ke ponsel</h2>
        <p className="text-xs text-slate-600">
          Tiap pagi (sekitar pukul 08.00 WITA) Kaskuu mengirim pengingat: cicilan terlambat atau jatuh tempo, anggaran hampir habis, dan transaksi yang perlu ditinjau. Tidak ada yang dikirim bila tidak ada yang perlu diingat. Aktifkan terpisah di tiap perangkat.
        </p>
        <PushToggle />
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
          Teks email asli disimpan terenkripsi, dengan OTP, tautan, dan nomor panjang yang sudah disamarkan (rekening hanya 4 digit terakhir). Nomor rekening yang Anda isi di Dompet disimpan terenkripsi dan tidak pernah ditampilkan lagi. Teks email dan notifikasi tidak dikirim ke layanan AI; hanya foto struk yang Anda pindai sendiri yang dikirim ke AI (Anthropic) untuk dibaca, dan foto itu tidak disimpan.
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

      <LogoutButton variant="wide" />
      </div>
      </div>
    </div>
  );
}
