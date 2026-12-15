export const metadata = { title: "Persiapan" };

// Ditampilkan proxy.ts selama variabel lingkungan Supabase belum diisi.
export default function Setup() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-blue-800">Kaskuu belum dikonfigurasi</h1>
      <p className="mt-2 text-slate-700">Selesaikan langkah ini sekali saja, lalu muat ulang halaman.</p>
      <ol className="mt-6 list-decimal space-y-4 pl-5 text-sm text-slate-800">
        <li>
          Buat proyek gratis di <strong>supabase.com</strong>. Buka <em>SQL Editor</em>, tempel seluruh isi{" "}
          <code className="rounded bg-blue-50 px-1">supabase/schema.sql</code>, lalu jalankan.
        </li>
        <li>
          Salin <code className="rounded bg-blue-50 px-1">.env.example</code> menjadi{" "}
          <code className="rounded bg-blue-50 px-1">.env.local</code> dan isi URL, anon key, dan service role key dari
          <em> Project Settings → API</em>, serta <code>RAW_ENC_KEY</code>.
        </li>
        <li>
          Aktifkan login: di Supabase → <em>Authentication → Providers → Google</em> (isi Client ID dan Secret dari Google Cloud), lalu set{" "}
          <code>NEXT_PUBLIC_GOOGLE_LOGIN=true</code>. Opsional: <em>Authentication → Users → Add user</em> untuk login email + PIN.
        </li>
        <li>Mulai ulang server (<code>npm run dev</code>) dan masuk.</li>
      </ol>
    </main>
  );
}
