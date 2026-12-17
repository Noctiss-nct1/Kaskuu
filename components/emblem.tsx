/** Ornamen daun/gunungan bergaya tema Navy. `gold` dipakai di kartu saldo, `outline` (warna teks saat ini) di judul halaman. */
export function Emblem({ variant = "outline", className = "h-10 w-auto" }: { variant?: "gold" | "outline"; className?: string }) {
  const gold = variant === "gold";
  const stroke = gold ? "#d7b45f" : "currentColor";
  return (
    <svg viewBox="0 0 64 96" className={className} fill="none" stroke={stroke} strokeWidth={gold ? 1.6 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* tiga lapis kelopak, makin ke dalam makin kecil */}
      <path d="M32 3C52 24 55 56 32 93C9 56 12 24 32 3Z" fill={gold ? "#d7b45f" : "none"} fillOpacity={gold ? 0.14 : 0} />
      <path d="M32 14C47 31 49 56 32 84C15 56 17 31 32 14Z" />
      <path d="M32 26C42 38 43 56 32 74C21 56 22 38 32 26Z" />
      <path d="M32 40V76" />
      {/* daun kecil di sisi bawah */}
      <path d="M32 80C24 78 18 72 15 64C22 65 28 70 32 80Z" />
      <path d="M32 80C40 78 46 72 49 64C42 65 36 70 32 80Z" />
    </svg>
  );
}
