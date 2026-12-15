// Fixture di bawah dibuat dari NAMA FIELD yang tercantum di PRD, bukan dari email bank asli.
// Saat email asli sudah tersedia, tambahkan sebagai fixture baru di sini.
import { describe, expect, it } from "vitest";
import { parseMessage } from "./index";
import { parseAmount, parseIndoDateTime, htmlToText, toLines, getField } from "./text";

const BCA_FROM = "BCA <bca@bca.co.id>";
const MANDIRI_FROM = "Livin' by Mandiri <noreply.livin@bankmandiri.co.id>";

const row = (k: string, v: string) => `<tr><td>${k}</td><td>:</td><td>${v}</td></tr>`;
const table = (rows: [string, string][]) =>
  `<html><body><p>Kepada Yth. Budi,</p><table>${rows.map(([k, v]) => row(k, v)).join("")}</table></body></html>`;

const QRIS = table([
  ["Status", "Berhasil"],
  ["Tanggal Transaksi", "13 Des 2026 07:01:19"],
  ["Pembayaran Ke", "Axis"],
  ["Total Bayar", "IDR 11,360.00"],
  ["Sumber Dana", "BCA ****4821"],
  ["Nomor Referensi/RRN", "634712908341"],
]);

const BCA_TRANSFER = table([
  ["Status", "Berhasil"],
  ["Tanggal Transaksi", "07 Des 2026 18:45:02"],
  ["Dari Rekening", "1234564821"],
  ["Rekening Tujuan", "7654321098"],
  ["Nama Penerima", "SITI AMINAH"],
  ["Nominal Tujuan", "IDR 1,500,000.00"],
  ["Berita", "Uang kos"],
  ["Nomor Referensi", "20261207ABC123"],
]);

const MANDIRI = `<html><body>
  <h2>Transfer Berhasil</h2>
  <table>
    <tr><td>Penerima</td></tr>
    <tr><td>BUDI SANTOSO</td></tr>
    <tr><td>Bank Mandiri</td></tr>
    <tr><td>1230009876543</td></tr>
    <tr><td>Tanggal</td><td>7 Des 2026</td></tr>
    <tr><td>Jam</td><td>11:25:37 WIB</td></tr>
    <tr><td>Jumlah Transfer</td><td>Rp 1.010.523,00</td></tr>
  </table></body></html>`;

describe("parseAmount", () => {
  it("format BCA (koma ribuan, titik desimal)", () => {
    expect(parseAmount("IDR 11,360.00")).toBe(11360);
    expect(parseAmount("IDR 1,500,000.00")).toBe(1500000);
  });
  it("format Mandiri (titik ribuan, koma desimal)", () => {
    expect(parseAmount("Rp 1.010.523,00")).toBe(1010523);
    expect(parseAmount("Rp. 50.000")).toBe(50000);
  });
  it("angka polos dan tidak valid", () => {
    expect(parseAmount("25000")).toBe(25000);
    expect(parseAmount("tidak ada angka")).toBeNull();
    expect(parseAmount(null)).toBeNull();
  });
});

describe("parseIndoDateTime", () => {
  it("tanggal + jam dalam satu string, WIB → UTC", () => {
    expect(parseIndoDateTime("13 Des 2026 07:01:19")?.toISOString()).toBe("2026-12-13T00:01:19.000Z");
  });
  it("jam terpisah dengan WIB", () => {
    expect(parseIndoDateTime("7 Des 2026", "11:25:37 WIB")?.toISOString()).toBe("2026-12-07T04:25:37.000Z");
  });
  it("zona WITA", () => {
    expect(parseIndoDateTime("7 Des 2026 11:00:00 WITA")?.toISOString()).toBe("2026-12-07T03:00:00.000Z");
  });
  it("bulan penuh, Agt, dan numerik", () => {
    expect(parseIndoDateTime("1 Agustus 2026 00:00")?.toISOString()).toBe("2026-07-31T17:00:00.000Z");
    expect(parseIndoDateTime("2 Agt 2026")?.toISOString()).toBe("2026-08-01T17:00:00.000Z");
    expect(parseIndoDateTime("13/12/2026 07:01")?.toISOString()).toBe("2026-12-13T00:01:00.000Z");
  });
  it("menolak tanggal mustahil", () => {
    expect(parseIndoDateTime("31 Feb 2026")).toBeNull();
    expect(parseIndoDateTime("hari ini")).toBeNull();
  });
});

describe("helper teks", () => {
  it("tabel HTML menjadi 'Label : nilai'", () => {
    const lines = toLines(htmlToText(QRIS));
    expect(getField(lines, ["Status"])).toBe("Berhasil");
    expect(getField(lines, ["Pembayaran Ke"])).toBe("Axis");
  });
  it("nilai di baris berikutnya, tidak menelan label berikutnya", () => {
    const lines = toLines("Status\nBerhasil\nPembayaran Ke :\nTanggal Transaksi : 1 Jan 2026");
    expect(getField(lines, ["Status"])).toBe("Berhasil");
    expect(getField(lines, ["Pembayaran Ke"])).toBeNull();
  });
});

describe("BCA QRIS", () => {
  const r = parseMessage({ from: BCA_FROM, subject: "Internet Transaction Journal", html: QRIS, channel: "forward" });
  it("terbaca lengkap dengan keyakinan tinggi", () => {
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.txn).toMatchObject({
      bank: "bca", template: "bca-qris", type: "keluar", amount: 11360,
      merchant: "Axis", last4: "4821", ref: "634712908341",
    });
    expect(r.txn.occurredAt.toISOString()).toBe("2026-12-13T00:01:19.000Z");
    expect(r.txn.confidence).toBeGreaterThanOrEqual(0.9);
  });
});

describe("BCA transfer", () => {
  it("terbaca dengan penerima, berita, dan 4 digit rekening sumber", () => {
    const r = parseMessage({ from: BCA_FROM, subject: "Internet Transaction Journal", html: BCA_TRANSFER, channel: "forward" });
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.txn).toMatchObject({
      template: "bca-transfer", amount: 1500000, merchant: "SITI AMINAH", note: "Uang kos",
      last4: "4821", ref: "20261207ABC123",
    });
  });
});

describe("Mandiri transfer", () => {
  it("terbaca; nama penerima diambil, rekening sumber tidak ada", () => {
    const r = parseMessage({ from: MANDIRI_FROM, subject: "Transfer Berhasil", html: MANDIRI, channel: "forward" });
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.txn).toMatchObject({
      bank: "mandiri", template: "mandiri-transfer", type: "keluar", amount: 1010523,
      merchant: "BUDI SANTOSO", last4: null, ref: null,
    });
    expect(r.txn.occurredAt.toISOString()).toBe("2026-12-07T04:25:37.000Z");
    expect(r.txn.confidence).toBeGreaterThanOrEqual(0.9);
  });
});

describe("kasus tepi", () => {
  it("status bukan Berhasil diabaikan", () => {
    const html = QRIS.replace("Berhasil", "Gagal");
    expect(parseMessage({ from: BCA_FROM, html, channel: "forward" })).toMatchObject({ kind: "ignored" });
  });
  it("email bank tanpa template → tidak terbaca (bukan ditebak)", () => {
    const r = parseMessage({ from: BCA_FROM, text: "Promo KPR spesial bulan ini!", channel: "forward" });
    expect(r.kind).toBe("unread");
  });
  it("kolom tabel wajib tidak ada → tidak terbaca", () => {
    const html = QRIS.replace("Total Bayar", "Biaya Lain");
    expect(parseMessage({ from: BCA_FROM, html, channel: "forward" }).kind).toBe("unread");
  });
  it("tanpa status dan tanpa referensi → keyakinan turun di bawah 0,9", () => {
    const html = table([
      ["Tanggal Transaksi", "13 Des 2026 07:01:19"],
      ["Pembayaran Ke", "Axis"],
      ["Total Bayar", "IDR 11,360.00"],
    ]);
    const r = parseMessage({ from: BCA_FROM, html, channel: "forward" });
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.txn.confidence).toBeLessThan(0.9);
  });
  it("versi teks polos (tanpa HTML) juga terbaca", () => {
    const text = [
      "Status : Berhasil", "Tanggal Transaksi : 13 Des 2026 07:01:19", "Pembayaran Ke : Axis",
      "Total Bayar : IDR 11,360.00", "Sumber Dana : 4821", "Nomor Referensi : 634712908341",
    ].join("\n");
    const r = parseMessage({ from: BCA_FROM, text, channel: "forward" });
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.txn.amount).toBe(11360);
  });
  it("pesan kosong", () => {
    expect(parseMessage({ text: "  ", channel: "share" }).kind).toBe("unread");
  });
});

describe("parser generik (teks notifikasi / share)", () => {
  it("uang keluar terbaca dengan keyakinan rendah (selalu ditinjau)", () => {
    const r = parseMessage({
      text: "Pembayaran QRIS ke Kopi Kenangan sebesar Rp 28.000 berhasil pada 13 Des 2026 08:15 WIB. Ref: 9988776655",
      channel: "share",
    });
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.txn).toMatchObject({ type: "keluar", amount: 28000, template: "generik", ref: "9988776655" });
    expect(r.txn.confidence).toBeLessThan(0.9);
  });
  it("uang masuk dikenali", () => {
    const r = parseMessage({ text: "Anda menerima transfer Rp 5.000.000 dari PT MAJU JAYA", channel: "webhook" });
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.txn).toMatchObject({ type: "masuk", amount: 5000000 });
  });
  it("tanpa angka rupiah → tidak terbaca", () => {
    expect(parseMessage({ text: "Selamat datang di layanan kami", channel: "share" }).kind).toBe("unread");
  });
  it("jenis tidak jelas → tidak terbaca", () => {
    expect(parseMessage({ text: "Saldo Anda Rp 1.000.000", channel: "share" }).kind).toBe("unread");
  });
});
