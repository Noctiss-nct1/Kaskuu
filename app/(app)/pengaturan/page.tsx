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
import { categoryName } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("Pengaturan") };
}

export default async function Pengaturan() {
  const { supabase, user } = await getSession();
  const t = await getT();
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
        <h1 className="text-xl font-bold">{t("Pengaturan")}</h1>
        <p className="text-sm text-slate-600">{profile.name ? t("Masuk sebagai {name}", { name: profile.name }) : t("Kamu sudah masuk")}</p>
      </header>

      <div className="stagger grid items-start gap-4 lg:grid-cols-2">
      <div className="space-y-4">
      {/* ── Profil ── */}
      <section className="card" aria-label={t("Profil")}>
        <h2 className="mb-3 text-sm font-semibold">{t("Profil")}</h2>
        <ActionForm action={saveProfile} className="space-y-3">
          <div>
            <label className="label" htmlFor="pf-name">{t("Nama")}</label>
            <input id="pf-name" name="name" defaultValue={profile.name} required minLength={2} maxLength={60} autoComplete="name" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="pf-phone">{t("Nomor HP (opsional)")}</label>
            <input id="pf-phone" name="phone" defaultValue={profile.phone} inputMode="tel" autoComplete="tel" maxLength={20} className="input" placeholder={t("mis. 081234567890")} />
          </div>
          <div>
            <label className="label" htmlFor="pf-email">{t("Email")}</label>
            <input id="pf-email" value={user.email} readOnly aria-readonly="true" tabIndex={-1} className="input bg-slate-50 text-slate-600" />
            <p className="mt-1 text-xs text-slate-600">{t("Email dipakai untuk masuk dan tidak bisa diubah di sini.")}</p>
          </div>
          {!profile.ready && <p className="text-xs font-medium text-amber-700">{t("Profil butuh pembaruan database (SQL Profil) yang belum dijalankan; perubahan belum bisa disimpan.")}</p>}
          <SubmitButton className="btn-primary">{t("Simpan profil")}</SubmitButton>
        </ActionForm>
      </section>

      {/* ── Keamanan ── */}
      <section className="card" aria-label={t("Keamanan")}>
        <h2 className="text-sm font-semibold">{t("Keamanan")}</h2>
        <p className="mb-3 text-xs text-slate-600">
          {user.hasPin
            ? t("Ganti PIN yang dipakai untuk masuk dengan email.")
            : t("Akunmu masuk lewat Google. Buat PIN bila ingin bisa masuk juga dengan email dan PIN.")}
        </p>
        <ActionForm action={changePin} className="space-y-3">
          <div>
            <label className="label" htmlFor="pin-baru">{user.hasPin ? t("PIN baru") : t("Buat PIN")} {t("(minimal 6 karakter)")}</label>
            <input id="pin-baru" name="pin" type="password" required minLength={6} maxLength={72} autoComplete="new-password" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="pin-ulang">{t("Ulangi PIN")}</label>
            <input id="pin-ulang" name="pin2" type="password" required minLength={6} maxLength={72} autoComplete="new-password" className="input" />
          </div>
          <SubmitButton className="btn-primary">{user.hasPin ? t("Ganti PIN") : t("Buat PIN")}</SubmitButton>
        </ActionForm>
      </section>

      {/* ── Preferensi ── */}
      <section className="card" aria-label={t("Preferensi")}>
        <h2 className="mb-3 text-sm font-semibold">{t("Preferensi")}</h2>
        <Preferences />
      </section>

      {/* ── Kategori ── */}
      <section className="card" aria-label={t("Kategori||daftar")}>
        <h2 className="mb-3 text-sm font-semibold">{t("Kategori||daftar")}</h2>
        {(["keluar", "masuk"] as const).map((type) => (
          <div key={type} className="mb-3">
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">{type === "keluar" ? t("Pengeluaran") : t("Pemasukan")}</h3>
            <ul className="space-y-1">
              {categories.filter((c) => c.type === type).map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <ActionForm action={saveCategory} className="flex flex-1 items-center gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="type" value={c.type} />
                    <input name="icon" defaultValue={c.icon} maxLength={8} aria-label={t("Ikon {name}", { name: c.name })} className="input !w-14 px-1 text-center text-lg" />
                    <input name="name" defaultValue={c.name} maxLength={40} aria-label={t("Nama kategori")} className="input flex-1" />
                    <SubmitButton className="btn-soft btn-sm" pendingText="…">{t("Simpan")}</SubmitButton>
                  </ActionForm>
                  <form action={deleteCategory}>
                    <input type="hidden" name="id" value={c.id} />
                    <button aria-label={t("Hapus kategori {name}", { name: c.name })} className="grid size-10 place-items-center rounded-lg text-red-700 hover:bg-red-50">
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
            <label className="label" htmlFor="nc-icon">{t("Ikon")}</label>
            <input id="nc-icon" name="icon" defaultValue="🏷️" maxLength={8} className="input !w-14 px-1 text-center text-lg" />
          </div>
          <div className="min-w-32 flex-1">
            <label className="label" htmlFor="nc-name">{t("Kategori baru")}</label>
            <input id="nc-name" name="name" required maxLength={40} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="nc-type">{t("Tipe")}</label>
            <Select id="nc-type" name="type" defaultValue="keluar" title={t("Tipe kategori")} options={[{ value: "keluar", label: t("Pengeluaran") }, { value: "masuk", label: t("Pemasukan") }]} />
          </div>
          <SubmitButton className="btn-primary">{t("Tambah")}</SubmitButton>
        </ActionForm>
        <p className="mt-2 text-xs text-slate-600">{t("Menghapus kategori tidak menghapus transaksinya; transaksi itu menjadi “Belum dikategorikan”.")}</p>
      </section>

      {/* ── Aturan merchant ── */}
      <section className="card" aria-label={t("Aturan merchant")}>
        <h2 className="text-sm font-semibold">{t("Aturan merchant → kategori")}</h2>
        <p className="mb-3 text-xs text-slate-600">
          {t("Transaksi otomatis yang merchant-nya memuat pola ini langsung dikategorikan. Saat kamu mengoreksi kategori transaksi otomatis, aturan baru dibuat sendiri.")}
        </p>
        {rules.length === 0 ? (
          <p className="mb-3 text-sm text-slate-600">{t("Belum ada aturan.")}</p>
        ) : (
          <ul className="mb-3 divide-y divide-slate-100">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="min-w-0 truncate">
                  <code className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-800">{r.pattern}</code>
                  {" → "}{catById.get(r.category_id)?.icon} {catById.get(r.category_id) ? categoryName(t, catById.get(r.category_id)!.name) : "?"}
                </span>
                <form action={deleteRule}>
                  <input type="hidden" name="id" value={r.id} />
                  <button aria-label={t("Hapus aturan {pattern}", { pattern: r.pattern })} className="grid size-10 place-items-center rounded-lg text-red-700 hover:bg-red-50">
                    <Icon name="trash" className="size-4" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={saveRule} className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label className="label" htmlFor="r-pat">{t("Nama merchant memuat…")}</label>
            <input id="r-pat" name="pattern" required minLength={2} maxLength={80} placeholder={t("mis. kopi kenangan")} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="r-cat">{t("Kategori")}</label>
            <Select
              id="r-cat" name="category_id" required placeholder={t("Pilih…")} title={t("Kategori")}
              options={categories.map((c) => ({ value: c.id, label: `${c.icon} ${categoryName(t, c.name)} (${c.type === "keluar" ? t("keluar") : t("masuk")})` }))}
            />
          </div>
          <SubmitButton className="btn-primary">{t("Tambah")}</SubmitButton>
        </ActionForm>
      </section>

      </div>
      <div className="space-y-4">
      {/* ── Otomatisasi ── */}
      <section aria-label={t("Otomatisasi")}>
        <Link href="/sumber" prefetch className="card flex min-h-16 items-center gap-3 hover:bg-blue-50/50">
          <span className="grid size-10 place-items-center rounded-full bg-blue-50 text-blue-600"><Icon name="link" /></span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">{t("Otomatisasi: sumber transaksi")}</span>
            <span className="block text-xs text-slate-600">{t("Email forward, tempel teks notifikasi, webhook ponsel")}</span>
          </span>
          <Icon name="chevron" className="size-4 text-slate-400" />
        </Link>
      </section>

      {/* ── Notifikasi push ── */}
      <section className="card space-y-2" aria-label={t("Notifikasi")}>
        <h2 className="text-sm font-semibold">{t("Notifikasi ke ponsel")}</h2>
        <p className="text-xs text-slate-600">
          {t("Tiap pagi (sekitar pukul 08.00 WITA) Kaskuu mengirim pengingat: cicilan terlambat atau jatuh tempo, anggaran hampir habis, dan transaksi yang perlu ditinjau. Tidak ada yang dikirim bila tidak ada yang perlu diingat. Aktifkan terpisah di tiap perangkat.")}
        </p>
        <PushToggle />
      </section>

      {/* ── Ekspor ── */}
      <section className="card" aria-label={t("Ekspor")}>
        <h2 className="mb-2 text-sm font-semibold">{t("Ekspor CSV")}</h2>
        <form action="/api/export" className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label className="label" htmlFor="x-dari">{t("Dari")}</label>
            <input id="x-dari" name="dari" type="date" defaultValue={monthStart} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="x-sampai">{t("Sampai")}</label>
            <input id="x-sampai" name="sampai" type="date" defaultValue={dayKey(new Date())} className="input" />
          </div>
          <button className="btn-primary"><Icon name="download" className="size-4" /> {t("Unduh")}</button>
        </form>
      </section>

      {/* ── Privasi ── */}
      <section className="card space-y-3" aria-label={t("Privasi dan data")}>
        <h2 className="text-sm font-semibold">{t("Privasi & data")}</h2>
        <p className="text-sm text-slate-700">
          Kaskuu hanya membaca email dari pengirim bank di daftar putih; email lain dibuang tanpa disimpan. Aplikasi tidak pernah meminta PIN, OTP, atau kata sandi m-banking.
          Teks email asli disimpan terenkripsi, dengan OTP, tautan, dan nomor panjang yang sudah disamarkan (rekening hanya 4 digit terakhir). Nomor rekening yang Anda isi di Dompet disimpan terenkripsi dan tidak pernah ditampilkan lagi. Teks email dan notifikasi tidak dikirim ke layanan AI; hanya foto struk yang Anda pindai sendiri yang dikirim ke AI (Anthropic) untuk dibaca, dan foto itu tidak disimpan.
          Data setiap akun terpisah di database dan hanya bisa dibaca pemiliknya. Anda bisa menghapus seluruh akun dan data kapan saja di bawah ini.
        </p>
        <form action={deleteAllRawTexts}>
          <SubmitButton className="btn-ghost" pendingText="Menghapus…">{t("Hapus semua teks email asli (transaksi tetap ada)")}</SubmitButton>
        </form>

        <details className="rounded-xl border border-red-200 p-3">
          <summary className="cursor-pointer select-none text-sm font-semibold text-red-700">{t("Hapus seluruh akun dan data")}</summary>
          <ActionForm action={deleteEverything} className="mt-3 space-y-2">
            <p className="text-sm text-slate-700">{t("Semua akun, transaksi, kategori, dan koneksi dihapus permanen dan tidak bisa dikembalikan. Ekspor CSV dulu bila perlu.")}</p>
            <label className="label" htmlFor="del-confirm">{t("Ketik HAPUS untuk melanjutkan")}</label>
            <input id="del-confirm" name="confirm" autoComplete="off" className="input" />
            <SubmitButton className="btn-danger" pendingText="Menghapus…">{t("Hapus permanen")}</SubmitButton>
          </ActionForm>
        </details>
      </section>

      <LogoutButton variant="wide" />
      </div>
      </div>
    </div>
  );
}
