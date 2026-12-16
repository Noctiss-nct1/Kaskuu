/** Membersihkan nomor rekening yang diketik pengguna (spasi/strip dibuang) dan menurunkan 4 digit akhirnya. */
export type AccountNumberResult = { ok: true; digits: string; last4: string } | { ok: false; error: string };

export function parseAccountNumber(raw: string): AccountNumberResult {
  const digits = raw.replace(/[\s.\-]/g, "");
  if (!/^\d+$/.test(digits)) return { ok: false, error: "Nomor rekening hanya boleh berisi angka." };
  if (digits.length < 8 || digits.length > 20) return { ok: false, error: "Nomor rekening harus 8–20 angka." };
  return { ok: true, digits, last4: digits.slice(-4) };
}

/** Nomor HP e-wallet: spasi, strip, tanda kurung, dan awalan + dibuang; 9–15 angka. */
export function parsePhoneNumber(raw: string): AccountNumberResult {
  const digits = raw.replace(/[\s.\-()+]/g, "");
  if (!/^\d+$/.test(digits)) return { ok: false, error: "Nomor HP hanya boleh berisi angka." };
  if (digits.length < 9 || digits.length > 15) return { ok: false, error: "Nomor HP harus 9–15 angka." };
  return { ok: true, digits, last4: digits.slice(-4) };
}
