export type LoginFieldErrors = { name?: string; email?: string; pin?: string; pin2?: string };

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

/** Pemeriksaan form Daftar: sama seperti masuk, ditambah nama dan PIN yang harus diulang dengan sama. */
export function validateSignup(email: string, pin: string, pin2: string, name = ""): LoginFieldErrors {
  const errors = validateLogin(email, pin);
  const n = name.trim();
  if (!n) errors.name = "Isi nama Anda.";
  else if (n.length < 2) errors.name = "Nama minimal 2 huruf.";
  else if (n.length > 60) errors.name = "Nama maksimal 60 karakter.";
  if (!pin2) errors.pin2 = "Ulangi PIN Anda.";
  else if (!errors.pin && pin2 !== pin) errors.pin2 = "PIN tidak sama.";
  return errors;
}

export type SignupFailure = LoginFailure & { alreadyRegistered?: boolean };

/** Galat Supabase saat mendaftar. Email yang sudah terdaftar sengaja tidak dibedakan (mencegah tebak-tebakan email). */
export function describeSignUpError(err: { message?: string; code?: string; status?: number }): SignupFailure {
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();

  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered"))
    return { message: "", fields: [], resetCaptcha: true, alreadyRegistered: true };
  if (code === "weak_password" || msg.includes("password should"))
    return { message: "PIN terlalu lemah. Pakai minimal 6 karakter yang tidak mudah ditebak.", fields: ["pin"], resetCaptcha: true };
  if (code === "email_address_invalid" || msg.includes("email address") && msg.includes("invalid"))
    return { message: "Alamat email tidak valid.", fields: ["email"], resetCaptcha: true };
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || err.status === 429)
    return { message: "Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.", fields: [], resetCaptcha: true };
  if (code === "signup_disabled")
    return { message: "Pendaftaran sedang ditutup.", fields: [], resetCaptcha: false };

  const f = describeAuthError(err);
  return f.message.startsWith("Masuk gagal") ? { ...f, message: "Pendaftaran gagal. Coba lagi sebentar lagi." } : f;
}
