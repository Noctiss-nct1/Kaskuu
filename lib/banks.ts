// Bank yang didukung di MVP dan daftar putih pengirim email (PRD bagian 4 & 10).

export type BankKey = "bca" | "mandiri";

export const BANKS: Record<BankKey, { label: string; senders: string[] }> = {
  bca: { label: "BCA", senders: ["bca@bca.co.id"] },
  mandiri: { label: "Mandiri", senders: ["noreply.livin@bankmandiri.co.id"] },
};

export const BANK_OPTIONS = (Object.keys(BANKS) as BankKey[]).map((k) => ({ key: k, label: BANKS[k].label }));

export const SENDER_WHITELIST: string[] = Object.values(BANKS).flatMap((b) => b.senders);

/** Email konfirmasi dari Gmail saat mengaktifkan penerusan; disimpan agar kodenya bisa dibaca di tab "Tidak terbaca". */
export const GMAIL_FORWARD_CONFIRM_SENDER = "forwarding-noreply@google.com";

export function bankFromSender(addr: string | null | undefined): BankKey | null {
  if (!addr) return null;
  const a = addr.toLowerCase();
  for (const k of Object.keys(BANKS) as BankKey[]) {
    if (BANKS[k].senders.includes(a)) return k;
  }
  return null;
}

/** Ambil alamat email dari "Nama <alamat@x.com>" atau "alamat@x.com". */
export function extractEmail(from: string | null | undefined): string | null {
  if (!from) return null;
  const m = /<([^>\s]+@[^>\s]+)>/.exec(from) ?? /([^\s<>"',;]+@[^\s<>"',;]+)/.exec(from);
  return m ? m[1].toLowerCase() : null;
}
