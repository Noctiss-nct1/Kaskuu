import { Emblem } from "./emblem";

/** Hiasan latar halaman Masuk: lengkung berlapis di dua sudut, gunungan emas, dan pita segitiga emas di tepi bawah. */
export function AuthBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <svg viewBox="0 0 400 400" className="auth-arcs absolute -left-44 -top-44 size-[36rem]" fill="none" stroke="currentColor" strokeWidth="1.6">
        {[60, 100, 140, 180, 220].map((r) => <circle key={r} cx="0" cy="0" r={r} />)}
      </svg>
      <svg viewBox="0 0 400 400" className="auth-arcs absolute -bottom-44 -right-44 size-[36rem]" fill="none" stroke="currentColor" strokeWidth="1.6">
        {[60, 100, 140, 180, 220].map((r) => <circle key={r} cx="400" cy="400" r={r} />)}
      </svg>
      <Emblem variant="gold" className="auth-emblem absolute -right-10 top-[10%] h-[24rem] w-auto sm:right-[6%]" />
      <Emblem variant="gold" className="auth-emblem absolute -left-8 bottom-[12%] h-[15rem] w-auto sm:left-[8%]" />
      <div className="auth-zigzag absolute inset-x-0 bottom-0" />
    </div>
  );
}
