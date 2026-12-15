import { describe, expect, it } from "vitest";
import { describeAuthError, validateLogin } from "./login-validation";

describe("validateLogin", () => {
  it("menerima email dan PIN yang benar", () => {
    expect(validateLogin(" nama@gmail.com ", "123456")).toEqual({});
  });
  it("menandai email kosong dan format salah", () => {
    expect(validateLogin("", "123456").email).toMatch(/Isi email/);
    expect(validateLogin("nama@gmail", "123456").email).toMatch(/Format email/);
    expect(validateLogin("nama gmail.com", "123456").email).toMatch(/Format email/);
  });
  it("menandai PIN kosong dan terlalu pendek", () => {
    expect(validateLogin("a@b.co", "").pin).toMatch(/Isi PIN/);
    expect(validateLogin("a@b.co", "12345").pin).toMatch(/minimal 6/);
  });
  it("melaporkan dua kolom sekaligus", () => {
    expect(Object.keys(validateLogin("", ""))).toEqual(["email", "pin"]);
  });
});

describe("describeAuthError", () => {
  it("email/PIN salah menandai kedua kolom", () => {
    const r = describeAuthError({ code: "invalid_credentials", message: "Invalid login credentials", status: 400 });
    expect(r.fields).toEqual(["email", "pin"]);
    expect(r.message).toBe("Email atau PIN salah.");
  });
  it("captcha gagal tidak menandai kolom dan mengulang captcha", () => {
    const r = describeAuthError({ code: "captcha_failed", message: "captcha verification process failed", status: 400 });
    expect(r.fields).toEqual([]);
    expect(r.resetCaptcha).toBe(true);
  });
  it("terlalu banyak percobaan", () => {
    expect(describeAuthError({ status: 429, message: "x" }).message).toMatch(/Terlalu banyak/);
  });
  it("galat jaringan", () => {
    const r = describeAuthError({ status: 0, message: "Failed to fetch" });
    expect(r.message).toMatch(/terhubung/);
    expect(r.resetCaptcha).toBe(false);
  });
});
