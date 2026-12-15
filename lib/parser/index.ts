// Parser transaksi (PRD A1): template per bank lebih dulu, lalu cadangan generik untuk teks notifikasi.
// Fungsi di sini murni (tanpa I/O) supaya mudah diuji.

import { bankFromSender, BANKS, extractEmail, type BankKey } from "@/lib/banks";
import {
  getField, hasLabel, htmlToText, last4Of, looksLikeHtml, parseAmount, parseIndoDateTime, toLines,
} from "./text";

export type TxnType = "masuk" | "keluar";

export interface ParsedTxn {
  bank: BankKey | null;
  template: string;           // mis. "bca-qris", "bca-transfer", "mandiri-transfer", "generik"
  type: TxnType;
  amount: number;             // rupiah, bilangan bulat
  occurredAt: Date;
  merchant: string | null;
  note: string | null;
  ref: string | null;
  last4: string | null;       // 4 digit akhir rekening sumber, bila ada
  confidence: number;         // 0..1
}

export type ParseOutcome =
  | { kind: "ok"; txn: ParsedTxn }
  | { kind: "ignored"; reason: string }   // email bank yang valid tetapi bukan transaksi berhasil
  | { kind: "unread"; reason: string };   // tidak dikenali → tab "Tidak terbaca"

export interface ParseInput {
  from?: string | null;
  subject?: string | null;
  text?: string | null;
  html?: string | null;
  /** "forward" = email dari jalur forward (hanya template), selain itu boleh memakai parser generik. */
  channel: "forward" | "share" | "webhook";
  /** Dipakai bila tanggal tidak ada di pesan. */
  receivedAt?: Date;
}

const SUCCESS = /berhasil|sukses|success|selesai/i;

export function bodyText(input: Pick<ParseInput, "text" | "html">): string {
  const text = input.text?.trim();
  if (text) return looksLikeHtml(text) ? htmlToText(text) : text;
  return input.html ? htmlToText(input.html) : "";
}

export function parseMessage(input: ParseInput): ParseOutcome {
  const body = bodyText(input);
  if (!body.trim()) return { kind: "unread", reason: "Pesan kosong" };

  const lines = toLines(body);
  const subject = input.subject ?? "";
  const senderBank = bankFromSender(extractEmail(input.from));
  const bank: BankKey | null = senderBank ?? detectBankFromText(`${subject}\n${body}`);

  // Template bank (utama)
  if (bank === "bca") {
    if (hasLabel(lines, "Pembayaran Ke")) return parseBcaQris(lines, subject);
    if (hasLabel(lines, "Rekening Tujuan")) return parseBcaTransfer(lines, subject);
  }
  if (bank === "mandiri" && hasLabel(lines, "Jumlah Transfer")) {
    return parseMandiriTransfer(lines, subject);
  }

  // Email dari pengirim bank resmi tetapi tanpa template yang cocok → jangan ditebak.
  if (input.channel === "forward") {
    return {
      kind: "unread",
      reason: senderBank
        ? `Format email ${BANKS[senderBank].label} belum dikenali`
        : "Format email belum dikenali",
    };
  }

  return parseGeneric(body, bank, input.receivedAt ?? new Date());
}

function detectBankFromText(t: string): BankKey | null {
  if (/\bmyBCA\b|\bBCA\b|\bm-?BCA\b/i.test(t)) return "bca";
  if (/\bLivin\b|\bMandiri\b/i.test(t)) return "mandiri";
  return null;
}

// ───────────────────────── Template BCA ─────────────────────────

function statusCheck(lines: string[], subject: string): { ok: boolean; known: boolean } {
  const status = getField(lines, ["Status"]);
  if (status) return { ok: SUCCESS.test(status), known: true };
  if (SUCCESS.test(subject)) return { ok: true, known: true };
  return { ok: true, known: false };
}

const REF_LABELS = ["Nomor Referensi/RRN", "Nomor Referensi", "No. Referensi", "No Referensi", "Referensi", "RRN"];

function parseBcaQris(lines: string[], subject: string): ParseOutcome {
  const st = statusCheck(lines, subject);
  if (!st.ok) return { kind: "ignored", reason: "Status bukan Berhasil" };

  const amount = parseAmount(getField(lines, ["Total Bayar", "Nominal", "Jumlah"]));
  const when = parseIndoDateTime(getField(lines, ["Tanggal Transaksi", "Tanggal"]));
  if (!amount || amount <= 0) return { kind: "unread", reason: "Jumlah tidak ditemukan (BCA QRIS)" };
  if (!when) return { kind: "unread", reason: "Tanggal tidak ditemukan (BCA QRIS)" };

  const merchant = clean(getField(lines, ["Pembayaran Ke"]));
  const last4 = last4Of(getField(lines, ["Sumber Dana", "Dari Rekening"]));
  const ref = cleanRef(getField(lines, REF_LABELS));

  return ok({
    bank: "bca", template: "bca-qris", type: "keluar", amount, occurredAt: when,
    merchant, note: null, ref, last4,
    confidence: score({ merchant, ref, last4, statusKnown: st.known, expectRef: true, expectLast4: true }),
  });
}

function parseBcaTransfer(lines: string[], subject: string): ParseOutcome {
  const st = statusCheck(lines, subject);
  if (!st.ok) return { kind: "ignored", reason: "Status bukan Berhasil" };

  const amount = parseAmount(getField(lines, ["Nominal Tujuan", "Nominal", "Jumlah"]));
  const when = parseIndoDateTime(getField(lines, ["Tanggal Transaksi", "Tanggal"]));
  if (!amount || amount <= 0) return { kind: "unread", reason: "Jumlah tidak ditemukan (BCA transfer)" };
  if (!when) return { kind: "unread", reason: "Tanggal tidak ditemukan (BCA transfer)" };

  const merchant = clean(getField(lines, ["Nama Penerima", "Penerima"]));
  const last4 = last4Of(getField(lines, ["Dari Rekening", "Rekening Asal", "Sumber Dana"]));
  const ref = cleanRef(getField(lines, REF_LABELS));
  const note = clean(getField(lines, ["Berita", "Catatan"]));

  return ok({
    bank: "bca", template: "bca-transfer", type: "keluar", amount, occurredAt: when,
    merchant, note, ref, last4,
    confidence: score({ merchant, ref, last4, statusKnown: st.known, expectRef: true, expectLast4: true }),
  });
}

// ───────────────────────── Template Mandiri ─────────────────────────

function parseMandiriTransfer(lines: string[], subject: string): ParseOutcome {
  const st = statusCheck(lines, subject);
  if (!st.ok) return { kind: "ignored", reason: "Status bukan Berhasil" };

  const amount = parseAmount(getField(lines, ["Jumlah Transfer", "Nominal Transfer"]));
  const when = parseIndoDateTime(
    getField(lines, ["Tanggal", "Tanggal Transaksi"]),
    getField(lines, ["Jam", "Waktu"]),
  );
  if (!amount || amount <= 0) return { kind: "unread", reason: "Jumlah tidak ditemukan (Mandiri)" };
  if (!when) return { kind: "unread", reason: "Tanggal tidak ditemukan (Mandiri)" };

  // "Penerima" bisa berisi nama, bank, rekening sekaligus (dipisah baris atau " - ").
  const recipient = clean(getField(lines, ["Penerima", "Nama Penerima"]));
  const merchant = recipient ? clean(recipient.split(/\s+[-|•]\s+|\s{2,}/)[0]) : null;
  const last4 = last4Of(getField(lines, ["Rekening Sumber", "Sumber Dana", "Dari Rekening", "Rekening Pengirim"]));
  const ref = cleanRef(getField(lines, REF_LABELS));
  const note = clean(getField(lines, ["Catatan", "Berita"]));

  return ok({
    bank: "mandiri", template: "mandiri-transfer", type: "keluar", amount, occurredAt: when,
    merchant, note, ref, last4,
    // Contoh Mandiri tidak memuat nomor referensi maupun rekening sumber; keduanya tidak dihitung sebagai kekurangan.
    confidence: score({ merchant, ref, last4, statusKnown: st.known, expectRef: false, expectLast4: false }),
  });
}

// ───────────────────────── Cadangan generik (teks notifikasi) ─────────────────────────

const OUT_HINTS =
  /(transfer ke|ditransfer ke|pembayaran|bayar|dibayar|belanja|pembelian|debit|penarikan|tarik tunai|top ?up|dikirim|kirim|payment|purchase|qris)/i;
const IN_HINTS =
  /(menerima|diterima|dana masuk|uang masuk|kredit|transfer masuk|incoming|gaji|salary|received|cashback|setoran)/i;

function parseGeneric(body: string, bank: BankKey | null, receivedAt: Date): ParseOutcome {
  const am = /(?:IDR|Rp\.?)\s*[0-9][0-9.,]*/i.exec(body);
  const amount = am ? parseAmount(am[0]) : null;
  if (!amount || amount <= 0) return { kind: "unread", reason: "Jumlah uang tidak ditemukan" };

  const outIdx = body.search(OUT_HINTS);
  const inIdx = body.search(IN_HINTS);
  let type: TxnType;
  if (outIdx < 0 && inIdx < 0) return { kind: "unread", reason: "Tidak jelas uang masuk atau keluar" };
  if (inIdx < 0) type = "keluar";
  else if (outIdx < 0) type = "masuk";
  else type = inIdx < outIdx ? "masuk" : "keluar";

  const when = parseIndoDateTime(body);
  const mm = /\b(?:ke|kepada|di|dari|to|from)\s+([A-Z0-9][^\n]{2,40}?)(?=\s+(?:sebesar|senilai|pada|tanggal|berhasil|Rp|IDR)\b|[,.;\n]|$)/.exec(body);
  const ref = /(?:ref(?:erensi)?|rrn|no\.?\s*ref)\s*[:.#]?\s*([A-Z0-9]{6,})/i.exec(body)?.[1] ?? null;
  const last4 = /(?:\*{2,}|[xX]{2,})\s*(\d{4})\b/.exec(body)?.[1] ?? null;

  return ok({
    bank, template: "generik", type, amount,
    occurredAt: when ?? receivedAt,
    merchant: clean(mm?.[1] ?? null),
    note: null, ref, last4,
    // Sengaja di bawah ambang 0,9: teks bebas selalu ditinjau manusia.
    confidence: when ? 0.6 : 0.5,
  });
}

// ───────────────────────── Util ─────────────────────────

function ok(txn: ParsedTxn): ParseOutcome {
  return { kind: "ok", txn };
}

function clean(s: string | null | undefined): string | null {
  const v = s?.replace(/\s+/g, " ").replace(/^[-:\s]+|[-:\s]+$/g, "").trim();
  return v ? v.slice(0, 120) : null;
}

function cleanRef(s: string | null | undefined): string | null {
  const v = s?.replace(/[^A-Za-z0-9]/g, "");
  return v && v.length >= 4 ? v : null;
}

function score(o: {
  merchant: string | null; ref: string | null; last4: string | null;
  statusKnown: boolean; expectRef: boolean; expectLast4: boolean;
}): number {
  let c = 0.96;
  if (!o.merchant) c -= 0.1;
  if (o.expectRef && !o.ref) c -= 0.07;
  if (o.expectLast4 && !o.last4) c -= 0.05;
  if (!o.statusKnown) c -= 0.15;
  return Math.max(0, Math.round(c * 100) / 100);
}
