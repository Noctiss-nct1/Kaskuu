/** Hiasan latar halaman Masuk: lengkung berlapis di dua sudut dan pita segitiga emas di tepi bawah. */
export function AuthBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <svg viewBox="0 0 400 400" className="auth-arcs absolute -left-44 -top-44 size-[36rem]" fill="none" stroke="currentColor" strokeWidth="1.6">
        {[60, 100, 140, 180, 220].map((r) => <circle key={r} cx="0" cy="0" r={r} />)}
      </svg>
      <svg viewBox="0 0 400 400" className="auth-arcs absolute -bottom-44 -right-44 size-[36rem]" fill="none" stroke="currentColor" strokeWidth="1.6">
        {[60, 100, 140, 180, 220].map((r) => <circle key={r} cx="400" cy="400" r={r} />)}
      </svg>
      <div className="auth-zigzag absolute inset-x-0 bottom-0" />
    </div>
  );
}
