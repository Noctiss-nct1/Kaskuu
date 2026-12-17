import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Simpan hasil halaman di browser 5 menit: menu yang sudah dibuka muncul langsung saat dibuka lagi.
  // Perubahan data dari dalam aplikasi tetap langsung segar (revalidatePath membersihkan cache ini).
  experimental: { staleTimes: { dynamic: 300, static: 300 } },
  // Buka dev server dari ponsel lewat IP Wi-Fi (mis. http://192.168.x.x:3000). Tanpa ini, Next memblokir
  // file JS (403) sehingga halaman tidak "hidup" dan tombol Masuk hanya memuat ulang halaman login.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  // Service worker notifikasi push: jangan di-cache browser supaya pembaruannya langsung dipakai.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
