export type LoginFieldErrors = { email?: string; pin?: string };

/** Pemeriksaan ringan di browser sebelum dikirim ke Supabase. Pemeriksaan sebenarnya tetap di server. */
export function validateLogin(email: string, pin: string): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const e = email.trim();
  if (!e) errors.email = "Isi email Anda.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) errors.email = "Format email belum benar, contoh: nama@gmail.com.";
  if (!pin) errors.pin = "Isi PIN Anda.";
  else if (pin.length < 6) errors.pin = "PIN minimal 6 karakter.";
  return errors;
}

export type LoginFailure = { message: string; fields: Array<"email" | "pin">; resetCaptcha: boolean };

/** Terjemahkan galat Supabase Auth menjadi pesan yang jelas dan kolom yang perlu ditandai. */
export function describeAuthError(err: { message?: string; code?: string; status?: number }): LoginFailure {
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();

  if (code.includes("captcha") || msg.includes("captcha"))
    return { message: "Verifikasi keamanan gagal. Coba lagi.", fields: [], resetCaptcha: true };
  if (err.status === 429 || code.includes("rate_limit"))
    return { message: "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.", fields: [], resetCaptcha: true };
  if (code === "email_not_confirmed" || msg.includes("not confirmed"))
    return { message: "Email belum dikonfirmasi. Cek kotak masuk Anda.", fields: ["email"], resetCaptcha: true };
  if (code === "invalid_credentials" || msg.includes("invalid login"))
    return { message: "Email atau PIN salah.", fields: ["email", "pin"], resetCaptcha: true };
  if (err.status === 0 || msg.includes("fetch") || msg.includes("network"))
    return { message: "Tidak bisa terhubung ke server. Periksa koneksi internet.", fields: [], resetCaptcha: false };
  return { message: "Masuk gagal. Coba lagi sebentar lagi.", fields: [], resetCaptcha: true };
}
