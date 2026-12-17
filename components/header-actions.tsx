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
  // z-10: supaya baris ini selalu di atas pita navy Beranda (yang berada dalam pembungkus animasi halaman).
  return (
    <div className="relative z-10 mb-3 flex items-center justify-between gap-2 md:justify-end">
      <Link href="/" className="hdr-brand flex items-center gap-2 md:hidden" aria-label="Kaskuu">
        {/* Logo tanpa latar: versi navy untuk latar terang, versi terang untuk latar gelap/pita navy (diatur di globals.css). */}
        <Image src="/icons/mark-navy.png" alt="" width={133} height={96} className="hdr-mark-navy h-8 w-auto" />
        <Image src="/icons/mark-light.png" alt="" width={133} height={96} className="hdr-mark-light h-8 w-auto" />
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
