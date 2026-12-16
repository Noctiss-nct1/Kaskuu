"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

const ITEMS: { href: string; label: string; icon: IconName; mobile: boolean }[] = [
  { href: "/", label: "Beranda", icon: "home", mobile: true },
  { href: "/transaksi", label: "Transaksi", icon: "list", mobile: true },
  { href: "/tinjau", label: "Tinjau", icon: "inbox", mobile: true },
  { href: "/laporan", label: "Laporan", icon: "chart", mobile: true },
  { href: "/sumber", label: "Sumber", icon: "link", mobile: false },
  { href: "/pengaturan", label: "Pengaturan", icon: "sliders", mobile: true },
];

export function Nav({ pending }: { pending: number }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

  const badge = (href: string) =>
    href === "/tinjau" && pending > 0 ? (
      <span className="absolute -right-2 -top-1.5 min-w-5 rounded-full bg-amber-600 px-1 text-center text-[11px] font-bold leading-5 text-white">
        {pending > 99 ? "99+" : pending}
        <span className="sr-only"> perlu ditinjau</span>
      </span>
    ) : null;

  return (
    <>
      {/* Ponsel: bilah bawah */}
      <nav
        aria-label="Menu utama"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {ITEMS.filter((i) => i.mobile).map((i) => (
            <li key={i.href}>
              <Link
                href={i.href}
                prefetch
                aria-current={active(i.href) ? "page" : undefined}
                className={`group flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors active:scale-95 ${
                  active(i.href) ? "text-blue-600" : "text-slate-600"
                }`}
              >
                <span
                  className={`relative rounded-full px-4 py-1 transition-all duration-300 ease-out ${
                    active(i.href) ? "scale-110 bg-blue-50" : "group-hover:bg-slate-100"
                  }`}
                >
                  <Icon name={i.icon} className={`size-6 transition-transform duration-300 ${active(i.href) ? "-translate-y-0.5" : ""}`} />
                  {badge(i.href)}
                </span>
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Layar lebar: bilah samping */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-56 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <Link href="/" className="mb-6 flex items-center gap-2 px-2 text-lg font-extrabold text-blue-800">
          <span className="grid size-8 place-items-center rounded-lg bg-blue-600 text-white">K</span>
          Kaskuu
        </Link>
        <nav aria-label="Menu utama">
          <ul className="space-y-1">
            {ITEMS.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  prefetch
                  aria-current={active(i.href) ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                    active(i.href) ? "bg-blue-50 text-blue-800" : "text-slate-700 hover:translate-x-1 hover:bg-slate-50"
                  }`}
                >
                  <span className="relative">
                    <Icon name={i.icon} />
                    {badge(i.href)}
                  </span>
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </>
  );
}
