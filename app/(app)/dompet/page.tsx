import { AccountFields } from "@/components/account-fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { ProviderLogo } from "@/components/provider-logo";
import { TransferForm } from "@/components/transfer-form";
import { Icon } from "@/components/icons";
import { deleteAccount, saveAccount, setAccountArchived } from "@/lib/actions";
import { getAccounts } from "@/lib/data";
import { rupiah } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { KIND_LABEL } from "@/lib/types";
import { splitWallets } from "@/lib/wallets";

export async function generateMetadata() {
  return { title: (await getT())("Dompet") };
}

export default async function Dompet() {
  const t = await getT();
  const accounts = await getAccounts();
  const { live, funds, total, fundTotal } = splitWallets(accounts);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold">{t("Dompet")}</h1>
        <p className="text-sm text-slate-600">
          {t("Tempat uangmu berada: rekening bank, e-wallet, dan tunai. Saldo berjalan = saldo awal + masuk − keluar.")}
        </p>
      </header>

      <div className="stagger grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <section className="space-y-3" aria-label={t("Daftar dompet")}>
          {live.length > 0 && (
            <div className="hero-navy rounded-3xl px-5 pb-8 pt-5 text-white shadow-sm">
              <p className="text-sm font-medium text-blue-100">{t("Total saldo")}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{rupiah(total)}</p>
              {funds.length > 0 && (
                <p className="mt-2 text-sm text-blue-100">
                  {t("Dana cicilan (terpisah, tidak ikut total):")} <span className="font-semibold text-white">{rupiah(fundTotal)}</span>
                </p>
              )}
            </div>
          )}

          {accounts.length === 0 && (
            <div className="card border-blue-200 bg-blue-50">
              <h2 className="font-semibold text-blue-800">{t("Tambahkan dompet pertamamu")}</h2>
              <p className="mt-1 text-sm text-slate-700">
                {t("Isi nama dan saldo awalnya supaya saldo di Kaskuu cocok dengan saldo di bank atau e-wallet. Formulirnya ada di sebelah kanan (atau di bawah di ponsel).")}
              </p>
            </div>
          )}

          <ul className="space-y-2">
            {accounts.map((a) => (
              <li key={a.id} className={`card !p-0 ${a.archived ? "bg-slate-50" : ""}`}>
                <details>
                  <summary className="flex min-h-14 cursor-pointer select-none items-center justify-between gap-3 px-4 py-2">
                    <span className="flex min-w-0 items-center gap-3">
                      {a.wallet_key || a.bank_key ? (
                        <span className="grid h-10 w-16 shrink-0 place-items-center"><ProviderLogo provider={(a.wallet_key ?? a.bank_key)!} className="h-7 max-w-full w-auto" /></span>
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600">
                          <Icon name="wallet" />
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{a.name}{a.archived && ` (${t("diarsipkan")})`}</span>
                        <span className="block text-xs text-slate-600">
                          {t(KIND_LABEL[a.kind])}{a.last4 ? ` · •••• ${a.last4}` : ""}
                          {a.is_fund && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">{t("Dana cicilan")}</span>}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{rupiah(a.balance)}</span>
                  </summary>
                  <div className="space-y-3 border-t border-slate-100 p-4">
                    <ActionForm action={saveAccount} className="space-y-3">
                      <AccountFields a={a} />
                      <SubmitButton className="btn-primary btn-sm">{t("Simpan perubahan")}</SubmitButton>
                    </ActionForm>
                    <div className="flex flex-wrap gap-2">
                      <form action={setAccountArchived}>
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="archived" value={a.archived ? "0" : "1"} />
                        <button className="btn-ghost btn-sm">{a.archived ? t("Aktifkan kembali") : t("Arsipkan")}</button>
                      </form>
                      <ActionForm action={deleteAccount}>
                        <input type="hidden" name="id" value={a.id} />
                        <SubmitButton className="btn-danger btn-sm" pendingText="…">{t("Hapus")}</SubmitButton>
                      </ActionForm>
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-4 lg:sticky lg:top-6">
          {live.length >= 2 && (
            <section id="transfer" className="card scroll-mt-4" aria-label={t("Transfer antar dompet")}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Icon name="swap" className="size-4" /> {t("Transfer antar dompet")}
              </h2>
              <TransferForm accounts={accounts} />
            </section>
          )}

          <section id="tambah" className="card scroll-mt-4" aria-label={t("Tambah dompet")}>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Icon name="plus" className="size-4" /> {t("Tambah dompet atau rekening")}
            </h2>
            <ActionForm action={saveAccount} className="space-y-3">
              <AccountFields />
              <SubmitButton className="btn-primary btn-sm">{t("Simpan dompet")}</SubmitButton>
            </ActionForm>
          </section>
        </div>
      </div>
    </div>
  );
}
