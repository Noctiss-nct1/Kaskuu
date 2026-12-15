import type { MetadataRoute } from "next";

// PWA: bisa dipasang ke layar utama, dan menerima teks yang dibagikan dari aplikasi lain (Android/Chrome).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kaskuu",
    short_name: "Kaskuu",
    description: "Pencatat keuangan otomatis dari email dan notifikasi bank",
    lang: "id",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#EFF6FF",
    theme_color: "#2563EB",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: {
      action: "/share",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  } as MetadataRoute.Manifest;
}
