import { Suspense } from "react";
import { getNotifications } from "@/lib/notification-feed";
import { LogoutButton } from "./logout-button";
import { NotifMenu } from "./notif-menu";

/** Pengambilan data notifikasi dilakukan terpisah (streaming), jadi tidak menahan tampilan halaman. */
async function Notifications() {
  return <NotifMenu items={await getNotifications()} />;
}

/** Lonceng notifikasi dan tombol Keluar di pojok kanan atas setiap halaman. */
export function HeaderActions() {
  return (
    <div className="mb-3 flex items-center justify-end gap-2">
      <Suspense fallback={<NotifMenu items={[]} loading />}>
        <Notifications />
      </Suspense>
      <LogoutButton />
    </div>
  );
}
