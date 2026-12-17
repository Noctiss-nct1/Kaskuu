/**
 * Gunungan bergaya Navy: tetesan berlapis dengan pohon kehidupan di tengahnya.
 * `gold` dipakai di kartu saldo; `outline` (warna teks saat ini) untuk tempat lain.
 */
export function Emblem({ variant = "outline", className = "h-10 w-auto" }: { variant?: "gold" | "outline"; className?: string }) {
  const gold = variant === "gold";
  const stroke = gold ? "#d7b45f" : "currentColor";
  return (
    <svg viewBox="0 0 100 150" className={className} fill="none" stroke={stroke} strokeWidth={gold ? 2.6 : 3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* lapisan luar dan dalam */}
      <path d="M50 4C50 4 92 52 92 96C92 124 74 146 50 146C26 146 8 124 8 96C8 52 50 4 50 4Z" fill={gold ? "#ffffff" : "none"} fillOpacity={gold ? 0.07 : 0} />
      <path d="M50 20C50 20 80 58 80 96C80 118 66 134 50 134C34 134 20 118 20 96C20 58 50 20 50 20Z" fill={gold ? "#d7b45f" : "none"} fillOpacity={gold ? 0.1 : 0} />
      {/* pohon kehidupan: batang, bulatan di puncak, dua pasang cabang, dan tapak */}
      <circle cx="50" cy="40" r="3.2" />
      <path d="M50 44V118" />
      <path d="M50 66C41 66 35 72 34 82M50 66C59 66 65 72 66 82" />
      <path d="M50 88C39 88 31 95 30 107M50 88C61 88 69 95 70 107" />
      <path d="M36 128V116H64V128" />
    </svg>
  );
}
