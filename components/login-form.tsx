"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { Turnstile } from "@/components/turnstile";
import {
  describeAuthError,
  describeSignUpError,
  validateLogin,
  validateSignup,
  type LoginFieldErrors,
} from "@/lib/login-validation";
import { createClient } from "@/lib/supabase/browser";
import { useT } from "@/components/lang-provider";

const INVALID = "aria-invalid:border-red-600 aria-invalid:bg-red-50/40 aria-invalid:focus:outline-red-600/30";

type Mode = "masuk" | "daftar";

/** Kolom PIN dengan tombol mata. `error` berisi pesan; spasi tunggal = tandai merah tanpa pesan. */
function PinField({
  id,
  label,
  value,
  onChange,
  error,
  show,
  onToggle,
  autoComplete,
  inputRef,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  show: boolean;
  onToggle: () => void;
  autoComplete: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const t = useT();
  const msg = error?.trim();
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={msg ? `${id}-error` : undefined}
          className={`input pr-12 ${INVALID}`}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={show ? t("Sembunyikan PIN") : t("Tampilkan PIN")}
          aria-pressed={show}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-slate-600 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <Icon name={show ? "eyeOff" : "eye"} />
        </button>
      </div>
      {msg && <p id={`${id}-error`} className="mt-1 text-xs font-medium text-red-700">{t(msg)}</p>}
    </div>
  );
}

export function LoginForm({ next, googleEnabled, turnstileSiteKey }: { next: string; googleEnabled: boolean; turnstileSiteKey: string }) {
  const t = useT();
  const [mode, setMode] = useState<Mode>("masuk");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaDown, setCaptchaDown] = useState(false);
  const [captchaReset, setCaptchaReset] = useState(0);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);
  const pin2Ref = useRef<HTMLInputElement>(null);

  const needsCaptcha = turnstileSiteKey !== "";
  const signup = mode === "daftar";

  function switchMode(m: Mode) {
    if (m === mode) return;
    setMode(m);
    setFieldErrors({});
    setFormError(null);
    setPin2("");
  }

  function clear(field: keyof LoginFieldErrors) {
    setFieldErrors((f) => ({ ...f, [field]: undefined }));
    setFormError(null);
  }

  /** Spasi tunggal = kolom ditandai merah tanpa pesan sendiri (pesannya ada di kotak galat umum). */
  function markFields(fields: Array<"email" | "pin">): LoginFieldErrors {
    return { email: fields.includes("email") ? " " : undefined, pin: fields.includes("pin") ? " " : undefined };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setFormError(null);

    const errors = signup ? validateSignup(email, pin, pin2, name) : validateLogin(email, pin);
    setFieldErrors(errors);
    if (errors.name || errors.email || errors.pin || errors.pin2) {
      (errors.name ? nameRef : errors.email ? emailRef : errors.pin ? pinRef : pin2Ref).current?.focus();
      return;
    }
    if (needsCaptcha && !captcha) {
      setFormError(captchaDown ? t("Verifikasi keamanan tidak bisa dimuat.") : t("Tunggu sebentar, verifikasi keamanan sedang berjalan."));
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const captchaToken = needsCaptcha ? (captcha ?? undefined) : undefined;

    if (signup) {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: pin,
        options: {
          // `via=email` membuat callback tahu ini tautan konfirmasi (untuk pesan galat yang tepat).
          emailRedirectTo: `${location.origin}/auth/callback?via=email&next=${encodeURIComponent(next)}`,
          captchaToken,
          // Nama tampilan akun (tersimpan di data pengguna Supabase; tampil di Pengaturan).
          data: { full_name: name.trim().replace(/\s+/g, " ") },
        },
      });
      const f = error ? describeSignUpError(error) : null;
      // Email yang sudah terdaftar diperlakukan sama seperti sukses: tidak membocorkan siapa yang punya akun.
      if (!error || f?.alreadyRegistered) {
        if (data?.session) {
          window.location.assign(next); // bila konfirmasi email dimatikan di Supabase
          return;
        }
        setSentTo(email.trim());
        setBusy(false);
        return;
      }
      setFormError(f!.message);
      setFieldErrors(markFields(f!.fields));
      if (f!.resetCaptcha && needsCaptcha) setCaptchaReset((n) => n + 1);
      setBusy(false);
      (f!.fields.includes("email") ? emailRef : f!.fields.includes("pin") ? pinRef : null)?.current?.focus();
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: pin,
      options: captchaToken ? { captchaToken } : undefined,
    });
    if (error) {
      const f = describeAuthError(error);
      setFormError(f.message);
      setFieldErrors(markFields(f.fields));
      if (f.resetCaptcha && needsCaptcha) setCaptchaReset((n) => n + 1);
      setBusy(false);
      (f.fields.includes("email") ? emailRef : f.fields.includes("pin") ? pinRef : null)?.current?.focus();
      return;
    }
    // Pindah halaman penuh (bukan router.replace) agar cookie sesi pasti terkirim; lebih andal di ponsel.
    window.location.assign(next);
  }

  async function withGoogle() {
    setBusy(true);
    setFormError(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setFormError(t("Login Google belum diaktifkan di Supabase."));
      setBusy(false);
    }
  }

  const emailMsg = fieldErrors.email?.trim();

  if (sentTo) {
    return (
      <div className="space-y-4 text-center" role="status">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-green-50 text-green-700">
          <Icon name="check" className="size-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">{t("Cek email Anda")}</h2>
        <p className="text-sm text-slate-700">
          {t("Kami mengirim tautan konfirmasi ke")} <strong className="break-all">{sentTo}</strong>. {t("Buka email itu lalu klik tautannya untuk mengaktifkan akun.")}
        </p>
        <p className="text-xs text-slate-600">
          {t("Belum masuk setelah beberapa menit? Periksa folder spam. Kalau Anda sudah punya akun, kembali dan pilih “Masuk”.")}
        </p>
        <button type="button" onClick={() => { setSentTo(null); switchMode("masuk"); setPin(""); }} className="btn-ghost w-full">
          {t("Kembali ke Masuk")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={t("Masuk atau daftar")} className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {(["masuk", "daftar"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            id={`tab-${m}`}
            aria-selected={mode === m}
            aria-controls="form-auth"
            onClick={() => switchMode(m)}
            className={`min-h-10 rounded-lg text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-blue-600 ${
              mode === m ? "bg-white text-blue-800 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {m === "masuk" ? t("Masuk") : t("Daftar")}
          </button>
        ))}
      </div>

      <form id="form-auth" role="tabpanel" aria-labelledby={`tab-${mode}`} onSubmit={submit} noValidate className="space-y-3">
        {signup && (
          <div>
            <label htmlFor="name" className="label">{t("Nama")}</label>
            <input
              ref={nameRef}
              id="name"
              type="text"
              autoComplete="name"
              maxLength={60}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clear("name");
              }}
              aria-invalid={fieldErrors.name ? true : undefined}
              aria-describedby={fieldErrors.name ? "name-error" : undefined}
              className={`input ${INVALID}`}
            />
            {fieldErrors.name && <p id="name-error" className="mt-1 text-xs font-medium text-red-700">{t(fieldErrors.name)}</p>}
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input
            ref={emailRef}
            id="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clear("email");
            }}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={emailMsg ? "email-error" : undefined}
            className={`input ${INVALID}`}
          />
          {emailMsg && <p id="email-error" className="mt-1 text-xs font-medium text-red-700">{t(emailMsg)}</p>}
        </div>

        <PinField
          id="pin"
          label={signup ? t("Buat PIN (minimal 6 karakter)") : t("PIN")}
          value={pin}
          onChange={(v) => {
            setPin(v);
            clear("pin");
          }}
          error={fieldErrors.pin}
          show={showPin}
          onToggle={() => setShowPin((v) => !v)}
          autoComplete={signup ? "new-password" : "current-password"}
          inputRef={pinRef}
        />

        {signup && (
          <PinField
            id="pin2"
            label={t("Ulangi PIN")}
            value={pin2}
            onChange={(v) => {
              setPin2(v);
              clear("pin2");
            }}
            error={fieldErrors.pin2}
            show={showPin}
            onToggle={() => setShowPin((v) => !v)}
            autoComplete="new-password"
            inputRef={pin2Ref}
          />
        )}

        {needsCaptcha && (
          <div>
            <Turnstile siteKey={turnstileSiteKey} onToken={setCaptcha} onUnavailable={() => setCaptchaDown(true)} resetSignal={captchaReset} />
            {captchaDown && (
              <p className="mt-1 text-xs font-medium text-red-700">
                {t("Verifikasi keamanan tidak bisa dimuat. Matikan pemblokir iklan atau ganti jaringan, lalu muat ulang halaman.")}
              </p>
            )}
          </div>
        )}

        {formError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{t(formError)}</p>
        )}
        <button type="submit" disabled={busy || (needsCaptcha && !captcha)} className="btn-primary w-full">
          {busy ? (signup ? t("Mendaftar…") : t("Masuk…")) : signup ? t("Daftar") : t("Masuk")}
        </button>
        {signup && (
          <p className="text-center text-xs text-slate-600">{t("Kami akan mengirim tautan konfirmasi ke email Anda.")}</p>
        )}
      </form>

      {googleEnabled && (
        <>
          <div className="flex items-center gap-3" role="separator" aria-label={t("atau")}>
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-600">{t("atau")}</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          <button type="button" onClick={withGoogle} disabled={busy} className="btn-ghost w-full">
            <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
              <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2 1.4-4.9 2.4-8.5 2.4-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
            </svg>
            {t("Masuk atau daftar dengan Google")}
          </button>
        </>
      )}
    </div>
  );
}
