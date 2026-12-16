import { describe, expect, it } from "vitest";
import { parseAccountNumber, parsePhoneNumber } from "./account-number";

describe("parseAccountNumber", () => {
  it("membuang spasi dan strip lalu mengambil 4 digit akhir", () => {
    expect(parseAccountNumber("123 456-7890")).toEqual({ ok: true, digits: "1234567890", last4: "7890" });
  });
  it("menolak huruf", () => {
    expect(parseAccountNumber("12345abc90").ok).toBe(false);
  });
  it("menolak terlalu pendek atau terlalu panjang", () => {
    expect(parseAccountNumber("1234567").ok).toBe(false);
    expect(parseAccountNumber("1".repeat(21)).ok).toBe(false);
  });
  it("menerima 8 sampai 20 angka", () => {
    expect(parseAccountNumber("12345678").ok).toBe(true);
    expect(parseAccountNumber("1".repeat(20)).ok).toBe(true);
  });
});

describe("parsePhoneNumber", () => {
  it("membuang +, spasi, dan strip", () => {
    expect(parsePhoneNumber("+62 812-3456-7890")).toEqual({ ok: true, digits: "6281234567890", last4: "7890" });
  });
  it("menolak huruf dan panjang tak wajar", () => {
    expect(parsePhoneNumber("0812abc").ok).toBe(false);
    expect(parsePhoneNumber("08123").ok).toBe(false);
    expect(parsePhoneNumber("1".repeat(16)).ok).toBe(false);
  });
});
