// Penyamaran sebelum teks email asli disimpan (PRD bagian 7):
// OTP dan tautan dibuang, nomor panjang hanya menyisakan 4 digit terakhir.

export function sanitizeForStorage(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, "[tautan dihapus]")
    .replace(/\b(otp|kode(?:\s+(?:verifikasi|rahasia|keamanan))?|pin|password|kata sandi)(\s*(?:anda|kamu)?\s*[:=]?\s*)\d{4,8}\b/gi, "$1$2••••")
    .replace(/\b\d{10,}\b/g, (m) => `••••${m.slice(-4)}`);
}
