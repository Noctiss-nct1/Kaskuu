import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { getNotifications } from "@/lib/notification-feed";
import { LogoutButton } from "./logout-button";
import { NotifMenu } from "./notif-menu";

/** Pengambilan data notifikasi dilakukan terpisah (streaming), jadi tidak menahan tampilan halaman. */
async function Notifications() {
  return <NotifMenu items={await getNotifications()} />;
}

/** Logo (hanya di HP; di desktop sudah ada di sidebar), lonceng notifikasi, dan tombol Keluar di atas setiap halaman. */
export function HeaderActions() {
  return (
    <div className="mb-3 flex items-center justify-between gap-2 md:justify-end">
      <Link href="/" className="hdr-brand flex items-center gap-2 md:hidden" aria-label="Kaskuu">
        <Image src="/icons/icon-192.png" alt="" width={36} height={36} className="size-9 rounded-xl shadow-sm" />
        <span className="hdr-brand-text text-lg font-extrabold tracking-tight text-slate-900">Kaskuu</span>
      </Link>
      <div className="flex items-center gap-2">
        <Suspense fallback={<NotifMenu items={[]} loading />}>
          <Notifications />
        </Suspense>
        <LogoutButton />
      </div>
    </div>
  );
}
