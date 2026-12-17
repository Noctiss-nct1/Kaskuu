import Link from "next/link";
import { headers } from "next/headers";
import { PasteText } from "@/components/paste-text";
import { CopyField } from "@/components/copy-field";
import { SubmitButton } from "@/components/action-form";
import { regenerateIngestToken } from "@/lib/actions";
import { getProfile, getSession } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { getLang, getT } from "@/lib/i18n/server";
import { BANKS } from "@/lib/banks";

export async function generateMetadata() {
  return { title: (await getT())("Sumber otomatis") };
}

const WORKER = `import PostalMime from "postal-mime";

export default {
  async email(message, env) {
    const mail = await PostalMime.parse(message.raw);
    const res = await fetch(env.KASKUU_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        from: mail.from?.address ? \`\${mail.from.name ?? ""} <\${mail.from.address}>\` : message.from,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        received_at: new Date().toISOString(),
        auth_results: message.headers.get("authentication-results") ?? "",
      }),
    });
    if (!res.ok) throw new Error("Kaskuu menolak: " + res.status); // Cloudflare akan mencoba lagi
  },
};`;

export default async function Sumber() {
  const { supabase } = await getSession();
  const profile = await getProfile();
  const t = await getT();
  const lang = await getLang();
  const nowMs = new Date().getTime();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const endpoint = `${proto}://${host}/api/ingest/${profile?.ingest_token ?? ""}`;

  const { data: recent } = await supabase
    .from("raw_messages")
    .select("channel,received_at,parse_status")
    .order("received_at", { ascending: false })
    .limit(300);
  const stat = (ch: string) => {
    const rows = (recent ?? []).filter((r) => r.channel === ch);
    return { n: rows.length, last: rows[0]?.received_at as string | undefined, unread: rows.filter((r) => r.parse_status === "unread").length };
  };
  const channels = [
    { id: "forward", name: "Email forward", note: "Bank → Gmail/Outlook → alamat penerima Kaskuu" },
    { id: "share", name: "Tempel / bagikan teks", note: "Dari form di bawah atau menu Bagikan di Android" },
    { id: "webhook", name: "Webhook ponsel", note: "Shortcuts iOS / Tasker mengirim teks notifikasi" },
  ].map((c) => ({ ...c, ...stat(c.id) }));

  return (
    <div className="space-y-4">
      <header>
        <Link href="/pengaturan" className="text-sm font-medium text-blue-800">{t("← Pengaturan")}</Link>
        <h1 className="text-xl font-bold">{t("Sumber otomatis")}</h1>
        <p className="text-sm text-slate-600">{t("Semua jalur masuk ke parser yang sama. Hanya pesan yang yakin yang langsung tercatat.")}</p>
      </header>

      <div className="stagger grid items-start gap-4 lg:grid-cols-2">
      <div className="space-y-4">
      <section className="card space-y-3" aria-label={t("Status sumber")}>
        <h2 className="text-sm font-semibold">{t("Status")}</h2>
        <ul className="divide-y divide-slate-100">
          {channels.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
              <div>
                <p className="font-medium">{t(c.name)}</p>
                <p className="text-xs text-slate-600">{t(c.note)}</p>
              </div>
              <div className="shrink-0 text-right text-xs">
                {c.last ? (
                  <>
                    <p className="font-semibold text-blue-800">{t("Aktif")}</p>
                    <p className="text-slate-600">{t("Terakhir {when}", { when: timeAgo(c.last, nowMs, lang) })}</p>
                  </>
                ) : (
                  <p className="font-medium text-slate-600">{t("Belum ada pesan masuk")}</p>
                )}
                {c.unread > 0 && <p className="font-medium text-amber-800">{t("{n} tidak terbaca", { n: c.unread })}</p>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-3" aria-label={t("Tempel teks")}>
        <h2 className="text-sm font-semibold">{t("Tempel teks notifikasi")}</h2>
        <PasteText />
      </section>

      <section className="card space-y-3" aria-label={t("Alamat penerima pribadi")}>
        <h2 className="text-sm font-semibold">{t("Alamat penerima pribadi")}</h2>
        <p className="text-sm text-slate-600">
          {t("Alamat ini rahasia: siapa pun yang memilikinya bisa mengirim data ke akunmu. Bila bocor, putuskan dan buat yang baru.")}
        </p>
        <CopyField label={t("Alamat penerima (HTTPS POST)")} value={endpoint} />
        <form action={regenerateIngestToken}>
          <SubmitButton className="btn-danger btn-sm" pendingText="…">{t("Putuskan & buat alamat baru")}</SubmitButton>
        </form>
      </section>

      </div>
      <div className="space-y-4">
      <section className="card space-y-3" aria-label="Cara memasang email forward">
        <h2 className="text-sm font-semibold">Pasang email forward (MVP)</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
          <li>Di Cloudflare, aktifkan <strong>Email Routing</strong> untuk domainmu dan buat alamat khusus, mis. <code>kas@domainmu.id</code>.</li>
          <li>Buat <strong>Email Worker</strong> dengan kode di bawah. Isi variabel <code>KASKUU_URL</code> dengan alamat penerima di atas, lalu arahkan alamat khusus tadi ke Worker itu.</li>
          <li>Di Gmail: Setelan → <em>Penerusan dan POP/IMAP</em> → tambahkan alamat khusus. Kode konfirmasinya akan muncul di tab <strong>Tidak terbaca</strong> pada menu Tinjau.</li>
          <li>Buat filter Gmail: <em>Dari</em> {Object.values(BANKS).flatMap((b) => b.senders).join(" atau ")} → <em>Teruskan ke</em> alamat khusus.</li>
        </ol>
        <details>
          <summary className="cursor-pointer select-none text-sm font-medium text-blue-800">Kode Worker</summary>
          <pre className="mt-2 overflow-auto rounded-lg bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">{WORKER}</pre>
          <p className="mt-2 text-xs text-slate-600">Perlu paket <code>postal-mime</code> (npm i postal-mime) saat membangun Worker.</p>
        </details>
        <p className="text-xs text-slate-600">
          Hanya email dari pengirim bank di daftar putih yang dibaca. Email lain dibuang tanpa disimpan.
        </p>
      </section>

      <section className="card space-y-3" aria-label="Cara memasang webhook ponsel">
        <h2 className="text-sm font-semibold">Notifikasi ponsel (webhook)</h2>
        <p className="text-sm text-slate-700">
          Browser tidak bisa membaca notifikasi ponsel. Kirim teksnya ke alamat penerima di atas dengan <code>POST</code> (isi: teks polos).
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li><strong>iPhone:</strong> Shortcuts → Otomasi → pilih pemicu → aksi <em>Get Contents of URL</em> (metode POST, isi Request Body = teks pesan).</li>
          <li><strong>Android:</strong> pasang Kaskuu ke layar utama, lalu pakai menu <em>Bagikan → Kaskuu</em> pada notifikasi/SMS. Atau pakai Tasker/MacroDroid dengan aksi HTTP POST.</li>
        </ul>
        <details>
          <summary className="cursor-pointer select-none text-sm font-medium text-blue-800">Uji dari terminal</summary>
          <pre className="mt-2 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{`curl -X POST "${endpoint}" \\
  -H "Content-Type: text/plain" \\
  -d "Pembayaran QRIS ke Kopi Kenangan sebesar Rp 28.000 berhasil"`}</pre>
        </details>
        <p className="text-xs text-slate-600">Teks bebas selalu masuk ke antrean “Perlu ditinjau” dulu, karena formatnya tidak pasti.</p>
      </section>
      </div>
      </div>
    </div>
  );
}
