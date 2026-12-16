import type { Account } from "@/lib/types";

/**
 * Lencana bank bergaya warna merek (BUKAN berkas logo resmi). Ganti isi komponen ini bila ingin memakai logo resmi.
 */
export function BankLogo({ bank, className = "h-7 w-auto" }: { bank: NonNullable<Account["bank_key"]>; className?: string }) {
  if (bank === "bca") {
    return (
      <svg viewBox="0 0 48 28" className={className} role="img" aria-label="BCA">
        <rect width="48" height="28" rx="6" fill="#005BAC" />
        <text x="24" y="19.5" textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontWeight="800" fontSize="15" fill="#fff" letterSpacing="0.5">BCA</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 76 28" className={className} role="img" aria-label="Mandiri">
      <rect width="76" height="28" rx="6" fill="#003D79" />
      <text x="38" y="17.5" textAnchor="middle" fontFamily="Inter, Arial, sans-serif" fontWeight="700" fontSize="14" fill="#fff">mandiri</text>
      <path d="M10 22.5c9 2.4 47 2.4 56 0" fill="none" stroke="#FDB913" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
