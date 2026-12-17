import { Emblem } from "./emblem";

/**
 * Latar header Beranda khusus HP: pita navy bermotif batik dengan lengkung berlapis dan gunungan emas, melengkung di bawah.
 * Diletakkan di dalam <header> halaman; posisinya relatif terhadap <main> (yang `relative isolate`), di belakang isinya.
 */
export function HomeBanner() {
  return (
    <div className="home-banner pointer-events-none absolute inset-x-0 top-0 -z-10 h-[9.75rem] md:hidden" aria-hidden="true">
      <svg viewBox="0 0 400 400" className="absolute -left-36 -top-36 size-[20rem] text-gold opacity-30" fill="none" stroke="currentColor" strokeWidth="1.6">
        {[60, 100, 140, 180].map((r) => <circle key={r} cx="0" cy="0" r={r} />)}
      </svg>
      <Emblem variant="gold" className="absolute bottom-5 right-5 h-[5rem] w-auto opacity-70" />
    </div>
  );
}
