import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";

export const metadata = { title: "Lainnya" };

const LINKS: { href: string; label: string; note: string; icon: IconName }[] = [
  { href: "/dompet", label: "Dompet", note: "Rekening bank, e-wallet, dan tunai beserta saldonya", icon: "wallet" },
  { href: "/cicilan", label: "Cicilan", note: "Tagihan cicilan dan pinjaman beserta jatuh tempo dan pembayarannya", icon: "card" },
  { href: "/anggaran", label: "Anggaran", note: "Batas pengeluaran per kategori tiap bulan", icon: "target" },
  { href: "/pengaturan", label: "Pengaturan", note: "Kategori, aturan, otomatisasi, ekspor, dan keluar", icon: "sliders" },
];

export default function Lainnya() {
  return (
    <div className="stagger space-y-4">
      <header>
        <h1 className="text-xl font-bold">Lainnya</h1>
      </header>
      <ul className="space-y-2">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} prefetch className="card flex min-h-16 items-center gap-3 hover:bg-blue-50/50">
              <span className="grid size-10 place-items-center rounded-full bg-blue-50 text-blue-600"><Icon name={l.icon} /></span>
              <span className="flex-1">
                <span className="block text-sm font-semibold">{l.label}</span>
                <span className="block text-xs text-slate-600">{l.note}</span>
              </span>
              <Icon name="chevron" className="size-4 text-slate-400" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
