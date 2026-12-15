"use client";

import { useRouter } from "next/navigation";
import { TxnForm, type TxnFormInitial } from "./txn-form";
import type { Account, Category } from "@/lib/types";

/** Pembungkus klien untuk halaman ubah: setelah tersimpan kembali ke daftar. */
export function EditTxn(props: {
  accounts: Pick<Account, "id" | "name" | "archived">[];
  categories: Pick<Category, "id" | "name" | "icon" | "type">[];
  initial: TxnFormInitial;
}) {
  const router = useRouter();
  return <TxnForm {...props} onDone={() => router.push("/transaksi")} />;
}
