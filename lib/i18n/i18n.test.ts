import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EN } from "./en";
import { translate } from "./index";

const ROOT = process.cwd();
const SKIP = new Set(["node_modules", ".next", "i18n", "preview"]);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(full);
  }
  return out;
}

const unescape = (s: string) => s.replace(/\\(["'`\\])/g, "$1").replace(/\\n/g, "\n");
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

/** Semua teks yang dibungkus t("…") atau <Tx>…</Tx> di kode sumber. */
function usedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  for (const dir of ["app", "components", "lib"]) {
    for (const file of walk(join(ROOT, dir))) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/(?<![\w.$])tr?\(\s*(["'])((?:[^"'\\\n]|\\.)*?)\1/g)) keys.set(unescape(m[2]), file);
      for (const m of src.matchAll(/(?<![\w.$])tr?\(\s*`([^`$]*)`/g)) keys.set(m[1], file);
      for (const m of src.matchAll(/<Tx(?:\s[^>]*?)?>\s*\{\s*(["'])((?:[^"'\\\n]|\\.)*?)\1\s*\}\s*<\/Tx>/g)) keys.set(unescape(m[2]), file);
      for (const m of src.matchAll(/pendingText\s*=\s*"([^"]+)"/g)) keys.set(m[1], file);
      for (const m of src.matchAll(/<Tx(?:\s[^>]*?)?>([^<{}]+)<\/Tx>/g)) keys.set(m[1].replace(/\s+/g, " ").trim(), file);
    }
  }
  return keys;
}

describe("terjemahan", () => {
  it("setiap teks yang dibungkus punya terjemahan Inggris", () => {
    const missing = [...usedKeys()].filter(([k]) => !(k in EN)).map(([k, f]) => `${k}   (${f.replace(ROOT, "")})`);
    expect(missing).toEqual([]);
  });

  it("isian {nama} di teks Indonesia dan Inggris sama", () => {
    const bad = Object.entries(EN).filter(([k, v]) => placeholders(k) !== placeholders(v)).map(([k]) => k);
    expect(bad).toEqual([]);
  });

  it("terjemahan memakai teks sumber bila belum ada, dan mengisi isian", () => {
    expect(translate("en", "teks yang belum diterjemahkan")).toBe("teks yang belum diterjemahkan");
    expect(translate("id", "{n} transaksi", { n: 3 })).toBe("3 transaksi");
    expect(translate("id", "Kategori||daftar")).toBe("Kategori");
    expect(translate("en", "teks baru||konteks")).toBe("teks baru");
    expect(translate("en", "{n} transaksi", { n: 3 })).toMatch(/3/);
  });
});
