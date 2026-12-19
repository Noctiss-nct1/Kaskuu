"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { T } from "@/lib/i18n";
import { Icon, type IconName } from "./icons";
import { useT } from "./lang-provider";

type Item = {
  href: string;
  label: string;
  icon: IconName;
  /** Tampil di bilah bawah ponsel. */
  mobile: boolean;
  /** Awalan alamat lain yang ikut menandai menu ini aktif. */
  also?: string[];
};

const items = (t: T): Item[] => [
  { href: "/", label: t("Beranda"), icon: "home", mobile: true },
  { href: "/transaksi", label: t("Transaksi"), icon: "list", mobile: true },
  { href: "/tinjau", label: t("Tinjau"), icon: "inbox", mobile: true },
  { href: "/laporan", label: t("Laporan"), icon: "chart", mobile: true },
  { href: "/dompet", label: t("Dompet"), icon: "wallet", mobile: false },
  { href: "/cicilan", label: t("Cicilan"), icon: "card", mobile: false },
  { href: "/anggaran", label: t("Anggaran"), icon: "target", mobile: false },
  { href: "/tabungan", label: t("Tabungan"), icon: "piggy", mobile: false },
  { href: "/pengaturan", label: t("Pengaturan"), icon: "gear", mobile: false, also: ["/sumber"] },
];

/** Di ponsel, menu yang tidak muat di bilah bawah dikumpulkan di "Lainnya". */
const more = (t: T): Item => ({
  href: "/lainnya",
  label: t("Lainnya"),
  icon: "more",
  mobile: true,
  also: ["/dompet", "/cicilan", "/anggaran", "/tabungan", "/pengaturan", "/sumber"],
});

const matches = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

export function Nav({
  pending,
  collapsed = false,
  onToggle,
}: {
  pending: number;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const path = usePathname();
  const t = useT();
  const ITEMS = items(t);
  const active = (i: Item) => matches(path, i.href) || (i.also ?? []).some((h) => matches(path, h));

  const badge = (href: string) =>
    href === "/tinjau" && pending > 0 ? (
      <span className="absolute -right-2 -top-1.5 min-w-5 rounded-full bg-amber-600 px-1 text-center text-[11px] font-bold leading-5 text-white">
        {pending > 99 ? "99+" : pending}
        <span className="sr-only"> {t("perlu ditinjau")}</span>
      </span>
    ) : null;

  const mobileItems = [...ITEMS.filter((i) => i.mobile), more(t)];

  return (
    <>
      {/* Ponsel: bilah bawah */}
      <nav
        aria-label={t("Menu utama")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-blue-900 bg-blue-800 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {mobileItems.map((i) => (
            <li key={i.href}>
              <Link
                href={i.href}
                prefetch
                aria-current={active(i) ? "page" : undefined}
                className={`group flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors active:scale-95 ${
                  active(i) ? "text-white" : "text-white/70"
                }`}
              >
                <span
                  className={`relative rounded-full px-4 py-1 transition-all duration-300 ease-out ${
                    active(i) ? "scale-110 bg-white/20" : "group-hover:bg-white/10"
                  }`}
                >
                  <Icon name={i.icon} className={`size-6 transition-transform duration-300 ${active(i) ? "-translate-y-0.5" : ""}`} />
                  {badge(i.href)}
                </span>
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Layar lebar: bilah samping, bisa dibuka-tutup */}
      <aside
        data-collapsed={collapsed}
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-slate-200 bg-white py-4 transition-[width] duration-300 ease-out md:flex ${
          collapsed ? "w-[4.5rem] px-3" : "w-56 px-4"
        }`}
      >
        <div className={`mb-6 flex ${collapsed ? "flex-col items-center gap-2" : "items-center justify-between gap-2 pl-1"}`}>
          <Link href="/" aria-label={t("Kaskuu, ke Beranda")} className="flex min-w-0 items-center gap-2 text-lg font-extrabold text-blue-900">
            <Image src="/logo-mark.png" alt="" width={44} height={31} priority className="h-9 w-auto shrink-0" />
            {!collapsed && "Kaskuu"}
          </Link>
          {onToggle && (
            <button
              type="button"
              onClick={onToggle}
              aria-label={collapsed ? t("Buka sidebar") : t("Tutup sidebar")}
              aria-expanded={!collapsed}
              title={collapsed ? t("Buka sidebar") : t("Tutup sidebar")}
              className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <Icon name="panel" />
            </button>
          )}
        </div>
        <nav aria-label={t("Menu utama")}>
          <ul className="space-y-1">
            {ITEMS.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  prefetch
                  title={collapsed ? i.label : undefined}
                  aria-label={collapsed ? i.label : undefined}
                  aria-current={active(i) ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-xl text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                    collapsed ? "justify-center" : "gap-3 px-3"
                  } ${active(i) ? "bg-blue-50 text-blue-800" : `text-slate-700 hover:bg-slate-50 ${collapsed ? "" : "hover:translate-x-1"}`}`}
                >
                  <span className="relative">
                    <Icon name={i.icon} />
                    {badge(i.href)}
                  </span>
                  {!collapsed && i.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </>
  );
}
