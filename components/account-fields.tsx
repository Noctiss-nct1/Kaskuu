import { BANK_OPTIONS } from "@/lib/banks";
import { KIND_LABEL, type AccountWithBalance } from "@/lib/types";

export function AccountFields({ a }: { a?: AccountWithBalance }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="sm:col-span-2">
        <label className="label" htmlFor={`an-${a?.id ?? "new"}`}>Nama dompet / rekening</label>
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
