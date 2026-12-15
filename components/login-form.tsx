"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { Turnstile } from "@/components/turnstile";
import { describeAuthError, validateLogin, type LoginFieldErrors } from "@/lib/login-validation";
import { createClient } from "@/lib/supabase/browser";

const INVALID = "aria-invalid:border-red-600 aria-invalid:bg-red-50/40 aria-invalid:focus:outline-red-600/30";

export function LoginForm({ next, googleEnabled, turnstileSiteKey }: { next: string; googleEnabled: boolean; turnstileSiteKey: string }) {
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaDown, setCaptchaDown] = useState(false);
  const [captchaReset, setCaptchaReset] = useState(0);
  const emailRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);

  const needsCaptcha = turnstileSiteKey !== "";

  async function withPin(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setFormError(null);

    const errors = validateLogin(email, pin);
    setFieldErrors(errors);
    if (errors.email || errors.pin) {
      (errors.email ? emailRef : pinRef).current?.focus();
      return;
    }
    if (needsCaptcha && !captcha) {
      setFormError(captchaDown ? "Verifikasi keamanan tidak bisa dimuat." : "Tunggu sebentar, verifikasi keamanan sedang berjalan.");
      return;
    }

    setBusy(true);
    const { error } = await createClient().auth.signInWithPassword({
      email: email.trim(),
      password: pin,
      options: needsCaptcha ? { captchaToken: captcha ?? undefined } : undefined,
    });
    if (error) {
      const f = describeAuthError(error);
      setFormError(f.message);
      setFieldErrors({ email: f.fields.includes("email") ? " " : undefined, pin: f.fields.includes("pin") ? " " : undefined });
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
      setFormError("Login Google belum diaktifkan di Supabase.");
      setBusy(false);
    }
  }

  const emailMsg = fieldErrors.email?.trim();
  const pinMsg = fieldErrors.pin?.trim();

  return (
    <div className="space-y-4">
      <form onSubmit={withPin} noValidate className="space-y-3">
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
              setFieldErrors((f) => ({ ...f, email: undefined }));
              setFormError(null);
            }}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={emailMsg ? "email-error" : undefined}
            className={`input ${INVALID}`}
          />
          {emailMsg && (
            <p id="email-error" className="mt-1 text-xs font-medium text-red-700">{emailMsg}</p>
          )}
        </div>
        <div>
          <label htmlFor="pin" className="label">PIN</label>
          <div className="relative">
            <input
              ref={pinRef}
              id="pin"
              type={showPin ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setFieldErrors((f) => ({ ...f, pin: undefined }));
                setFormError(null);
              }}
              aria-invalid={fieldErrors.pin ? true : undefined}
              aria-describedby={pinMsg ? "pin-error" : undefined}
              className={`input pr-12 ${INVALID}`}
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-label={showPin ? "Sembunyikan PIN" : "Tampilkan PIN"}
              aria-pressed={showPin}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-slate-600 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <Icon name={showPin ? "eyeOff" : "eye"} />
            </button>
          </div>
          {pinMsg && (
            <p id="pin-error" className="mt-1 text-xs font-medium text-red-700">{pinMsg}</p>
          )}
        </div>

        {needsCaptcha && (
          <div>
            <Turnstile siteKey={turnstileSiteKey} onToken={setCaptcha} onUnavailable={() => setCaptchaDown(true)} resetSignal={captchaReset} />
            {captchaDown && (
              <p className="mt-1 text-xs font-medium text-red-700">
                Verifikasi keamanan tidak bisa dimuat. Matikan pemblokir iklan atau ganti jaringan, lalu muat ulang halaman.
              </p>
            )}
          </div>
        )}

        {formError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{formError}</p>
        )}
        <button type="submit" disabled={busy || (needsCaptcha && !captcha)} className="btn-primary w-full">
          {busy ? "Masuk…" : "Masuk"}
        </button>
      </form>
      {googleEnabled && (
        <>
          <div className="flex items-center gap-3" role="separator" aria-label="atau">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-600">atau</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          <button type="button" onClick={withGoogle} disabled={busy} className="btn-ghost w-full">
            <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
              <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2 1.4-4.9 2.4-8.5 2.4-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
            </svg>
            Masuk atau daftar dengan Google
          </button>
        </>
      )}
    </div>
  );
}
