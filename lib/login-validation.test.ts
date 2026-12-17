import { describe, expect, it } from "vitest";
import { describeAuthError, describeSignUpError, validateLogin, validateSignup } from "./login-validation";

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

describe("validateSignup", () => {
  it("menerima data yang benar", () => {
    expect(validateSignup("a@b.co", "123456", "123456", "Budi")).toEqual({});
  });
  it("PIN yang diulang harus sama", () => {
    expect(validateSignup("a@b.co", "123456", "123457").pin2).toBe("PIN tidak sama.");
    expect(validateSignup("a@b.co", "123456", "").pin2).toMatch(/Ulangi/);
  });
  it("PIN pendek ditandai di kolom pertama, bukan kolom ulang", () => {
    const r = validateSignup("a@b.co", "123", "123");
    expect(r.pin).toMatch(/minimal 6/);
    expect(r.pin2).toBeUndefined();
  });
});

describe("describeSignUpError", () => {
  it("email sudah terdaftar tidak membuka informasi ke pengguna", () => {
    const r = describeSignUpError({ code: "user_already_exists", message: "User already registered", status: 422 });
    expect(r.alreadyRegistered).toBe(true);
    expect(r.message).toBe("");
  });
  it("PIN lemah menandai kolom PIN", () => {
    expect(describeSignUpError({ code: "weak_password", status: 422, message: "x" }).fields).toEqual(["pin"]);
  });
  it("batas pengiriman email", () => {
    expect(describeSignUpError({ code: "over_email_send_rate_limit", status: 429 }).message).toMatch(/Terlalu banyak/);
  });
  it("galat tak dikenal memakai kata 'Pendaftaran', bukan 'Masuk'", () => {
    expect(describeSignUpError({ status: 500, message: "boom" }).message).toMatch(/^Pendaftaran gagal/);
  });
});

describe("validateSignup: nama", () => {
  it("nama wajib diisi dan minimal 2 huruf", () => {
    expect(validateSignup("a@b.co", "123456", "123456", "").name).toMatch(/Isi nama/);
    expect(validateSignup("a@b.co", "123456", "123456", " A ").name).toMatch(/minimal 2/);
  });
  it("nama terlalu panjang ditolak", () => {
    expect(validateSignup("a@b.co", "123456", "123456", "x".repeat(61)).name).toMatch(/maksimal 60/);
  });
  it("nama yang wajar lolos", () => {
    expect(validateSignup("a@b.co", "123456", "123456", " Zacky Ahmad ")).toEqual({});
  });
});
