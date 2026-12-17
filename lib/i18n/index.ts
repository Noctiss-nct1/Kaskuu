import { EN } from "./en";

/** Bahasa tampilan. Teks sumber di kode ditulis dalam bahasa Indonesia; "en" mencarinya di kamus Inggris. */
export type Lang = "id" | "en";
export const LANG_COOKIE = "kaskuu-bahasa";
export type Vars = Record<string, string | number>;
export type T = (text: string, vars?: Vars) => string;

export const parseLang = (v: string | undefined | null): Lang => (v === "en" ? "en" : "id");

/**
 * Terjemahkan satu teks. Kuncinya adalah teks Indonesia itu sendiri, jadi teks yang belum punya terjemahan
 * tetap tampil dalam bahasa Indonesia (tidak pernah kosong atau rusak). Isian dinamis ditulis {nama}.
 * Dua teks Indonesia yang sama tapi beda arti diberi konteks setelah "||" (mis. "Kategori||daftar"); konteks itu
 * tidak pernah tampil, hanya membedakan kunci kamus.
 */
export function translate(lang: Lang, text: string, vars?: Vars): string {
  const plain = text.split("||")[0];
  const base = lang === "en" ? (EN[text] ?? plain) : plain;
  return vars ? base.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : base;
}

/** Nama kategori bawaan diterjemahkan; kategori buatan sendiri tampil apa adanya. */
export const categoryName = (t: T, name: string): string => t(name === "Lainnya" ? "Lainnya||kategori" : name);

export const makeT = (lang: Lang): T => (text, vars) => translate(lang, text, vars);
