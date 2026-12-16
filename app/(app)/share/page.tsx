import { PasteText } from "@/components/paste-text";
import { one } from "@/lib/data";

export const metadata = { title: "Bagikan teks" };

// Tujuan "Bagikan ke Kaskuu" dari aplikasi lain di Android (Web Share Target, GET /share?text=...).
export default async function Share({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const text = [one(sp.title), one(sp.text), one(sp.url)].filter(Boolean).join("\n").slice(0, 5000);

  return (
    <div className="max-w-md stagger md:max-w-xl space-y-4">
      <header>
        <h1 className="text-xl font-bold">Bagikan ke Kaskuu</h1>
        <p className="text-sm text-slate-600">Periksa teksnya, lalu proses. Transaksi akan masuk antrean tinjauan bila belum pasti.</p>
      </header>
      <div className="card">
        <PasteText initialText={text} />
      </div>
    </div>
  );
}
