// Utilitas teks untuk parser email: HTML → teks, pencarian label/nilai, angka & tanggal format Indonesia.

const ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/** HTML email → teks. Sel tabel dipisah tab supaya "Label | Nilai" tetap terbaca. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|tr|li|h[1-6]|table)>/gi, "\n")
      .replace(/<\/(td|th)>/gi, "\t")
      .replace(/<[^>]+>/g, ""),
  );
}

export function looksLikeHtml(s: string): boolean {
  return /<(table|td|tr|div|p|br|html|body|span)\b/i.test(s);
}

/**
 * Pecah jadi baris bersih. Tab (batas sel tabel) menjadi " : " sehingga
 * "Status<td>Berhasil" dan "Status : Berhasil" diperlakukan sama.
 */
export function toLines(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .replace(/[ ​]/g, " ")
    .split("\n")
    .map((l) =>
      l
        .replace(/[ ]*\t[ \t]*/g, " : ")
        .replace(/(:\s*){2,}/g, ": ")
        .replace(/\s+/g, " ")
        .replace(/^[:\s]+|[:\s]+$/g, "")
        .trim(),
    )
    .filter(Boolean);
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");

// Baris yang tampak seperti "Label : nilai" — dipakai agar nilai tidak salah diambil dari label berikutnya.
const LABEL_LIKE = /^[A-Za-zÀ-ÿ][A-Za-z0-9 ()/.]{1,40}\s*:(\s|$)/;

/** Apakah ada baris yang diawali label ini? */
export function hasLabel(lines: string[], label: string): boolean {
  const re = new RegExp(`^${esc(label)}(\\s*:|$)`, "i");
  return lines.some((l) => re.test(l));
}

/**
 * Ambil nilai untuk salah satu label (dicoba berurutan).
 * Mendukung "Label : nilai" dan "Label" diikuti nilai di baris berikutnya.
 */
export function getField(lines: string[], labels: string[]): string | null {
  for (const label of labels) {
    const withColon = new RegExp(`^${esc(label)}\\s*:\\s*(.*)$`, "i");
    const bare = new RegExp(`^${esc(label)}$`, "i");
    for (let i = 0; i < lines.length; i++) {
      const m = withColon.exec(lines[i]);
      if (m && m[1].trim()) return m[1].trim();
      if (m || bare.test(lines[i])) {
        for (let j = i + 1; j < lines.length && j <= i + 2; j++) {
          const next = lines[j].trim();
          if (LABEL_LIKE.test(next)) break;
          if (next) return next;
        }
      }
    }
  }
  return null;
}

/**
 * Jumlah rupiah dari teks. Mengenali dua format:
 *  - BCA     "IDR 11,360.00"   (koma ribuan, titik desimal)
 *  - Mandiri "Rp 1.010.523,00" (titik ribuan, koma desimal)
 * Hasil dibulatkan ke rupiah. null bila tidak ada angka.
 */
export function parseAmount(s: string | null | undefined): number | null {
  if (!s) return null;
  const withCur = /(?:IDR|Rp\.?)\s*([0-9][0-9.,]*)/i.exec(s);
  const bare = /^\s*([0-9][0-9.,]*)\s*$/.exec(s);
  const raw = withCur?.[1] ?? bare?.[1];
  if (!raw) return null;

  const t = raw.replace(/[.,]+$/, "");
  const lastDot = t.lastIndexOf(".");
  const lastComma = t.lastIndexOf(",");
  let intPart: string;
  let frac = "";

  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? "." : ",";
    const thou = dec === "." ? "," : ".";
    const cleaned = t.split(thou).join("");
    [intPart, frac = ""] = cleaned.split(dec);
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? "." : ",";
    const parts = t.split(sep);
    if (parts.length > 2 || parts[1].length === 3) intPart = parts.join("");
    else [intPart, frac = ""] = parts;
  } else {
    intPart = t;
  }

  const n = Math.round(Number(`${intPart}${frac ? "." + frac : ""}`));
  return Number.isFinite(n) ? n : null;
}

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4,
  mei: 5, may: 5, jun: 6, juni: 6, jul: 7, juli: 7,
  agu: 8, agt: 8, ags: 8, agustus: 8, aug: 8, sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12,
};
const TZ_OFFSET: Record<string, number> = { WIB: 7, WITA: 8, WIT: 9 };

function build(y: number, mo: number, d: number, hh: number, mi: number, ss: number, tz: string | undefined): Date | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || hh > 23 || mi > 59 || ss > 59 || y < 2000 || y > 2100) return null;
  const off = TZ_OFFSET[(tz ?? "WIB").toUpperCase()] ?? 7;
  const dt = new Date(Date.UTC(y, mo - 1, d, hh, mi, ss) - off * 3600 * 1000);
  // tolak tanggal yang "meluap" (mis. 31 Feb)
  const check = new Date(Date.UTC(y, mo - 1, d));
  return check.getUTCMonth() === mo - 1 ? dt : null;
}

const TIME_RE = /(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*(WIB|WITA|WIT)?/i;

/**
 * "13 Des 2026 07:01:19", "7 Des 2026" + jam terpisah "11:25:37 WIB", "13/12/2026 07:01".
 * Tanpa zona waktu dianggap WIB. null bila tidak dikenali.
 */
export function parseIndoDateTime(dateStr: string | null | undefined, timeStr?: string | null): Date | null {
  if (!dateStr) return null;
  let y: number, mo: number, d: number;
  let rest = "";

  const named = /(\d{1,2})[\s\-/]+([A-Za-z]+)\.?[\s\-/,]+(\d{4})/.exec(dateStr);
  const numeric = /(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(dateStr);
  if (named) {
    const mm = MONTHS[named[2].toLowerCase()];
    if (!mm) return null;
    d = +named[1]; mo = mm; y = +named[3];
    rest = dateStr.slice(named.index + named[0].length);
  } else if (numeric) {
    d = +numeric[1]; mo = +numeric[2]; y = +numeric[3];
    rest = dateStr.slice(numeric.index + numeric[0].length);
  } else {
    return null;
  }

  const t = TIME_RE.exec(rest) ?? (timeStr ? TIME_RE.exec(timeStr) : null);
  const tz = t?.[4] ?? (timeStr ? TIME_RE.exec(timeStr)?.[4] : undefined);
  return build(y, mo, d, t ? +t[1] : 0, t ? +t[2] : 0, t?.[3] ? +t[3] : 0, tz);
}

/** 4 digit terakhir dari "1234567890", "xxxx1234", "BCA ****1234". */
export function last4Of(s: string | null | undefined): string | null {
  if (!s) return null;
  const m = /(\d{4})(?!.*\d)/.exec(s);
  return m ? m[1] : null;
}
