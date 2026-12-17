import Link from "next/link";
import { getNotifications } from "@/lib/notification-feed";
import type { T } from "@/lib/i18n";
import type { NotifLevel } from "@/lib/notifications";
import { Icon } from "@/components/icons";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("Notifikasi") };
}

const DOT: Record<NotifLevel, string> = { danger: "bg-red-600", warn: "bg-amber-600", info: "bg-blue-600" };
const groups = (t: T): { level: NotifLevel; label: string }[] => [
  { level: "danger", label: t("Penting") },
  { level: "warn", label: t("Perhatian") },
  { level: "info", label: t("Info") },
];

export default async function Notifikasi() {
  const t = await getT();
  const items = await getNotifications();

  return (
    <div className="stagger space-y-4">
      <header>
        <h1 className="text-xl font-bold">{t("Notifikasi")}</h1>
        <p className="text-sm text-slate-600">
          {items.length === 0 ? t("Tidak ada yang perlu diperhatikan sekarang.") : t("{n} hal perlu perhatianmu, urut dari yang paling mendesak.", { n: items.length })}
        </p>
      </header>

      {groups(t).map(({ level, label }) => {
        const list = items.filter((n) => n.level === level);
        if (list.length === 0) return null;
        return (
          <section key={level} aria-label={label} className="card !p-2">
            <h2 className="px-2 pb-1 pt-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">{label} · {list.length}</h2>
            <ul className="divide-y divide-slate-100">
              {list.map((n) => (
                <li key={n.id}>
                  <Link href={n.href} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-blue-50">
                    <span className={`size-2.5 shrink-0 rounded-full ${DOT[n.level]}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-slate-900">{n.title}</span>
                      <span className="block text-xs text-slate-600">{n.detail}</span>
                    </span>
                    <Icon name="chevron" className="size-4 shrink-0 text-slate-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
