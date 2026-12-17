"use client";

import { categoryName, type Vars } from "@/lib/i18n";
import { useT } from "./lang-provider";

/**
 * Teks yang diterjemahkan. Bisa dipakai di komponen server maupun klien (di sela JSX):
 * Contoh: komponen Tx berisi teks "Pengaturan", atau berisi "{n} transaksi" dengan isian v={{ n: 3 }}.
 * Isinya harus satu teks Indonesia biasa; kamus Inggris mencarinya dengan teks itu.
 */
/** Nama kategori (bawaan diterjemahkan, buatan sendiri apa adanya). */
export function CatName({ name }: { name: string }) {
  return <>{categoryName(useT(), name)}</>;
}

export function Tx({ children, v }: { children: string; v?: Vars }) {
  return <>{useT()(children, v)}</>;
}
