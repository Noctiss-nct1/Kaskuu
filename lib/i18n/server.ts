import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { LANG_COOKIE, makeT, parseLang, type Lang, type T } from "./index";

/** Bahasa pilihan pengguna dari cookie (satu kali baca per permintaan). */
export const getLang = cache(async (): Promise<Lang> => parseLang((await cookies()).get(LANG_COOKIE)?.value));

/** Fungsi terjemahan untuk komponen server. */
export async function getT(): Promise<T> {
  return makeT(await getLang());
}
