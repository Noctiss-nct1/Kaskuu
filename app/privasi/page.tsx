import Link from "next/link";

export const metadata = {
  title: "Kebijakan Privasi",
  description: "Data apa yang dikumpulkan Kaskuu, untuk apa, dan bagaimana Anda bisa menghapusnya.",
};

const UPDATED = "15 Desember 2026";

export default function Privasi() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/login" className="text-sm font-medium text-blue-800 underline underline-offset-2">← Kembali ke Kaskuu</Link>
      <h1 className="mt-4 text-3xl font-extrabold text-blue-800">Kebijakan Privasi</h1>
      <p className="mt-1 text-sm text-slate-600">Terakhir diperbarui: {UPDATED}</p>

      <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-800">
        <p>
          Kaskuu adalah aplikasi web pencatat keuangan pribadi yang mengisi transaksinya dari email dan notifikasi bank yang Anda
          teruskan sendiri. Halaman ini menjelaskan data apa yang kami simpan dan apa yang kami lakukan dengannya.
        </p>

        <section aria-labelledby="p-data">
          <h2 id="p-data" className="mb-2 text-lg font-bold text-slate-900">Data yang kami simpan</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Akun:</strong> alamat email Anda. Jika masuk dengan Google, kami hanya menerima alamat email dan identitas akun dari Google. Kami tidak mengakses Gmail, Drive, kontak, atau data Google lainnya.</li>
            <li><strong>Data keuangan yang Anda buat atau teruskan:</strong> rekening dan dompet (nama, jenis, bank atau e-wallet, nomor rekening atau nomor HP e-wallet bila Anda mengisinya, saldo awal), transaksi, kategori, aturan, dan anggaran.</li>
            <li>
              <strong>Teks email atau notifikasi bank:</strong> hanya dari pengirim bank yang ada di daftar putih. Email dari pengirim lain dibuang tanpa dibaca atau disimpan.
              Sebelum disimpan, OTP dan tautan dihapus, nomor panjang hanya menyisakan 4 digit terakhir, lalu teksnya dienkripsi. Nomor rekening yang Anda ketik sendiri di menu Dompet disimpan dalam bentuk terenkripsi dan tidak pernah ditampilkan kembali; yang terlihat hanya 4 digit terakhirnya.
            </li>
            <li><strong>Cookie:</strong> hanya cookie sesi masuk agar Anda tidak perlu login berulang (hingga 30 hari). Kami tidak memakai cookie iklan atau pelacak.</li>
          </ul>
        </section>

        <section aria-labelledby="p-tidak">
          <h2 id="p-tidak" className="mb-2 text-lg font-bold text-slate-900">Yang tidak kami lakukan</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Kami tidak pernah meminta PIN, OTP, atau kata sandi m-banking Anda.</li>
            <li>Kami tidak menjual atau membagikan data Anda untuk iklan.</li>
            <li>Kami tidak mengirim teks email atau notifikasi bank Anda ke layanan kecerdasan buatan (AI). Satu-satunya yang dikirim ke AI adalah foto struk yang Anda pindai sendiri (lihat bagian Layanan pihak ketiga).</li>
            <li>Kami tidak terhubung ke rekening bank Anda; data hanya masuk lewat email atau teks yang Anda teruskan sendiri.</li>
          </ul>
        </section>

        <section aria-labelledby="p-guna">
          <h2 id="p-guna" className="mb-2 text-lg font-bold text-slate-900">Untuk apa data dipakai</h2>
          <p>Hanya untuk menjalankan fitur aplikasi: mengenali transaksi dari email, menghitung saldo, menampilkan laporan, dan mengekspor data Anda sendiri. Data setiap akun dipisahkan di database sehingga hanya pemilik akun yang dapat membacanya.</p>
        </section>

        <section aria-labelledby="p-pihak">
          <h2 id="p-pihak" className="mb-2 text-lg font-bold text-slate-900">Layanan pihak ketiga</h2>
          <p className="mb-2">Untuk berjalan, Kaskuu memakai layanan berikut. Mereka memproses data sesuai kebijakan masing-masing:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Supabase</strong> — basis data dan autentikasi.</li>
            <li><strong>Vercel</strong> — hosting aplikasi.</li>
            <li><strong>Google</strong> — hanya jika Anda memilih masuk dengan Google.</li>
            <li><strong>Anthropic</strong> — hanya jika Anda memakai fitur “Pindai struk”. Foto struk yang Anda pilih dikirim lewat server Kaskuu ke layanan Claude milik Anthropic hanya untuk dibaca (jumlah, toko, tanggal). Kaskuu tidak menyimpan foto itu, dan Anthropic memprosesnya sesuai kebijakannya sendiri. Jangan memindai dokumen yang memuat data sensitif lain.</li>
            <li><strong>Cloudflare</strong> — Turnstile (pemeriksaan anti-bot) pada halaman masuk, dan Email Routing bila Anda memakai penerusan email.</li>
          </ul>
        </section>

        <section aria-labelledby="p-kontrol">
          <h2 id="p-kontrol" className="mb-2 text-lg font-bold text-slate-900">Kendali Anda atas data</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Unduh:</strong> ekspor transaksi ke CSV di menu Pengaturan.</li>
            <li><strong>Hapus teks email asli:</strong> satu tombol di Pengaturan → Privasi &amp; data; transaksi tetap ada.</li>
            <li><strong>Hapus akun:</strong> Pengaturan → Privasi &amp; data → <em>Hapus seluruh akun dan data</em>. Semua data Anda dihapus permanen dan tidak dapat dikembalikan.</li>
            <li><strong>Cabut akses Google:</strong> kapan saja lewat pengaturan akun Google Anda.</li>
          </ul>
        </section>

        <section aria-labelledby="p-aman">
          <h2 id="p-aman" className="mb-2 text-lg font-bold text-slate-900">Keamanan</h2>
          <p>Koneksi memakai HTTPS, teks email asli dienkripsi (AES-256-GCM), dan akses data dibatasi per akun. Tidak ada sistem yang sepenuhnya kebal, jadi gunakan akun Google atau PIN yang kuat dan jangan membagikannya.</p>
        </section>

        <section aria-labelledby="p-ubah">
          <h2 id="p-ubah" className="mb-2 text-lg font-bold text-slate-900">Perubahan dan kontak</h2>
          <p>
            Bila kebijakan ini berubah, tanggal di atas akan diperbarui. Pertanyaan atau permintaan terkait data Anda dapat disampaikan lewat{" "}
            <a className="font-medium text-blue-800 underline underline-offset-2" href="https://github.com/Noctiss-nct1/Kaskuu/issues" rel="noopener noreferrer" target="_blank">halaman Issues proyek ini di GitHub</a>.
            Jangan menuliskan data keuangan atau kata sandi di sana.
          </p>
        </section>
      </div>
    </main>
  );
}
