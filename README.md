# Kaskuu

Web app pencatat keuangan pribadi (satu pengguna) yang mengisi transaksinya sendiri dari email bank dan teks notifikasi.
Dibuat mengikuti PRD "Web App Pencatat Keuangan Otomatis". Stack: Next.js 16 + Tailwind 4 (PWA), Supabase (Postgres + Auth).

## Menjalankan

1. **Database** — buat proyek gratis di supabase.com → *SQL Editor* → tempel seluruh isi [`supabase/schema.sql`](supabase/schema.sql) → Run.
2. **Env** — salin `.env.example` menjadi `.env.local`, isi URL, anon key, service role key, `OWNER_EMAIL`, dan `RAW_ENC_KEY`.
3. **Akun pemilik** — Supabase → *Authentication → Users → Add user*: email = `OWNER_EMAIL`, password = PIN (min. 6 karakter), centang *Auto confirm*.
   (Login Google opsional: aktifkan provider Google di Supabase lalu set `NEXT_PUBLIC_GOOGLE_LOGIN=true`.)
4. `npm install` lalu `npm run dev` → buka http://localhost:3000 → masuk dengan email + PIN.
5. Buat akun pertama di **Pengaturan → Akun** (isi bank + 4 digit akhir rekening agar email otomatis cocok).

Pendaftaran ditutup di dua lapis: trigger database menolak pengguna kedua, dan aplikasi menolak email selain `OWNER_EMAIL`.

Deploy: Vercel (paket gratis) — isi variabel yang sama di *Environment Variables*.

## Sumber otomatis

Semua jalur masuk ke satu endpoint `POST /api/ingest/<token>` (alamat lengkapnya tampil di menu **Sumber**, token rahasia per pengguna):

| Jalur | Cara |
|---|---|
| Email forward | Bank → Gmail (filter + penerusan) → Cloudflare Email Routing Worker → endpoint. Kode Worker ada di menu Sumber. |
| Tempel / Bagikan teks | Form di menu Sumber, atau *Bagikan → Kaskuu* di Android (PWA terpasang). |
| Webhook ponsel | Shortcuts iOS / Tasker mengirim teks polos ke endpoint. |

Alur: saring pengirim (daftar putih) → parser template BCA/Mandiri (cadangan generik untuk teks bebas) → cocokkan akun & kategori → deduplikasi → keyakinan ≥ 0,9 langsung tercatat, selain itu masuk **Tinjau**.

## Pengujian

```
npm test          # parser, deduplikasi, pencocokan akun, ambang keyakinan (48 tes)
npm run typecheck
npm run lint
npm run build
```

## Yang perlu diketahui

- **Template parser dibuat dari nama field di PRD, bukan dari email bank asli.** Tesnya memakai email buatan. Begitu ada email asli, tambahkan sebagai fixture di `lib/parser/parser.test.ts`; bila gagal, perbaiki label di `lib/parser/index.ts`. Selama belum cocok, email masuk ke tab **Tidak terbaca** (tidak ada yang tercatat salah).
- Uang masuk **selalu** masuk antrean tinjauan (keputusan PRD, belum ada contoh email uang masuk).
- Bagian yang di PRD berlabel V1/P2 atau belum dikerjakan: Web Push & ringkasan harian (A7; anggaran saat ini ditampilkan di dasbor/laporan), parser cadangan model bahasa, OAuth Gmail/Outlook, mode gelap, 2FA, transaksi berulang (F11), multi-mata uang (F12). Tabel `SourceConnection` diganti pencatatan status dari `raw_messages`.
- Warna teks nominal pemasukan memakai hijau 700 (`#15803D`), bukan 600, agar lolos kontras 4,5:1; hijau 600 tetap dipakai untuk batang grafik.
- Pemuatan halaman: < 1 dtk tanpa indikator, 1–3 dtk skeleton, ≥ 3 dtk spinner (`components/delayed-loader.tsx`). Animasi mati otomatis bila perangkat memilih "kurangi gerakan".
