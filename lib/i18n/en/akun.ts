/** Terjemahan Inggris tahap 4: Masuk/Daftar, Sumber, Bagikan, dan pesan umum. Kunci = teks Indonesia di kode. */
export const akun: Record<string, string> = {
  // Masuk / Daftar
  "Masuk": "Sign in",
  "Daftar": "Sign up",
  "Masuk…": "Signing in…",
  "Mendaftar…": "Signing up…",
  "Masuk atau daftar": "Sign in or sign up",
  "Masuk atau daftar dengan Google": "Sign in or sign up with Google",
  "atau": "or",
  "PIN": "PIN",
  "Buat PIN (minimal 6 karakter)": "Create a PIN (at least 6 characters)",
  "Sembunyikan PIN": "Hide PIN",
  "Tampilkan PIN": "Show PIN",
  "Cek email Anda": "Check your email",
  "Kami mengirim tautan konfirmasi ke": "We sent a confirmation link to",
  "Buka email itu lalu klik tautannya untuk mengaktifkan akun.": "Open that email and click the link to activate your account.",
  "Belum masuk setelah beberapa menit? Periksa folder spam. Kalau Anda sudah punya akun, kembali dan pilih “Masuk”.":
    "Nothing after a few minutes? Check your spam folder. If you already have an account, go back and choose “Sign in”.",
  "Kembali ke Masuk": "Back to Sign in",
  "Kami akan mengirim tautan konfirmasi ke email Anda.": "We will send a confirmation link to your email.",
  "Catatan keuangan yang mengisi dirinya sendiri.": "A finance journal that fills itself in.",
  "Data setiap akun terpisah dan hanya bisa dilihat pemiliknya.": "Each account’s data is kept separate and can only be seen by its owner.",
  "Dilindungi Cloudflare Turnstile.": "Protected by Cloudflare Turnstile.",
  "Kebijakan Privasi": "Privacy Policy",
  "Login Google belum diaktifkan di Supabase.": "Google sign-in has not been enabled in Supabase.",
  "Verifikasi keamanan tidak bisa dimuat.": "The security check could not be loaded.",
  "Tunggu sebentar, verifikasi keamanan sedang berjalan.": "Please wait, the security check is running.",
  "Verifikasi keamanan tidak bisa dimuat. Matikan pemblokir iklan atau ganti jaringan, lalu muat ulang halaman.":
    "The security check could not be loaded. Turn off your ad blocker or switch networks, then reload the page.",

  // Pesan galat Masuk/Daftar (lib/login-validation.ts)
  "Masuk gagal. Coba lagi.": "Sign-in failed. Please try again.",
  "Email Anda sudah terkonfirmasi. Silakan masuk dengan email dan PIN yang tadi dibuat.":
    "Your email is confirmed. Please sign in with the email and PIN you just created.",
  "Tautan konfirmasi sudah kedaluwarsa. Daftar lagi untuk mendapat tautan baru.":
    "The confirmation link has expired. Sign up again to get a new one.",
  "Isi email Anda.": "Enter your email.",
  "Format email belum benar, contoh: nama@gmail.com.": "The email format is not right, e.g. name@gmail.com.",
  "Isi PIN Anda.": "Enter your PIN.",
  "Verifikasi keamanan gagal. Coba lagi.": "The security check failed. Please try again.",
  "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.": "Too many attempts. Wait a few minutes and try again.",
  "Email belum dikonfirmasi. Cek kotak masuk Anda.": "Email not confirmed yet. Check your inbox.",
  "Email atau PIN salah.": "Wrong email or PIN.",
  "Tidak bisa terhubung ke server. Periksa koneksi internet.": "Cannot reach the server. Check your internet connection.",
  "Masuk gagal. Coba lagi sebentar lagi.": "Sign-in failed. Please try again in a moment.",
  "Isi nama Anda.": "Enter your name.",
  "Ulangi PIN Anda.": "Repeat your PIN.",
  "PIN tidak sama.": "The PINs do not match.",
  "Alamat email tidak valid.": "The email address is not valid.",
  "Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.": "Too many requests. Wait a few minutes and try again.",
  "Pendaftaran sedang ditutup.": "Sign-ups are currently closed.",
  "Pendaftaran gagal. Coba lagi sebentar lagi.": "Sign-up failed. Please try again in a moment.",

  // Bagikan
  "Bagikan teks": "Share text",
  "Bagikan ke Kaskuu": "Share to Kaskuu",
  "Periksa teksnya, lalu proses. Transaksi akan masuk antrean tinjauan bila belum pasti.":
    "Check the text, then process it. The transaction goes to the review queue if it is not certain.",

  // Sumber
  "Sumber otomatis": "Automatic sources",
  "← Pengaturan": "← Settings",
  "Semua jalur masuk ke parser yang sama. Hanya pesan yang yakin yang langsung tercatat.":
    "Every channel goes through the same parser. Only messages it is sure about are recorded right away.",
  "Status sumber": "Source status",
  "Email forward": "Forwarded email",
  "Bank → Gmail/Outlook → alamat penerima Kaskuu": "Bank → Gmail/Outlook → Kaskuu inbound address",
  "Tempel / bagikan teks": "Paste / share text",
  "Dari form di bawah atau menu Bagikan di Android": "From the form below or the Share menu on Android",
  "Webhook ponsel": "Phone webhook",
  "Shortcuts iOS / Tasker mengirim teks notifikasi": "iOS Shortcuts / Tasker sends the notification text",
  "Aktif": "Active",
  "Terakhir {when}": "Last {when}",
  "Belum ada pesan masuk": "No messages yet",
  "{n} tidak terbaca": "{n} unread",
  "Tempel teks": "Paste text",
  "Tempel teks notifikasi": "Paste notification text",
  "Alamat penerima pribadi": "Your private inbound address",
  "Alamat ini rahasia: siapa pun yang memilikinya bisa mengirim data ke akunmu. Bila bocor, putuskan dan buat yang baru.":
    "This address is secret: anyone who has it can send data to your account. If it leaks, disconnect it and create a new one.",
  "Alamat penerima (HTTPS POST)": "Inbound address (HTTPS POST)",
  "Putuskan & buat alamat baru": "Disconnect & create a new address",

  // Umum
  "Salin": "Copy",
  "Tersalin ✓": "Copied ✓",
  "Memuat halaman": "Loading page",
  "Memuat…": "Loading…",
  "Memuat… hampir selesai": "Loading… almost done",
  "Pencatat keuangan pribadi yang mengisi transaksinya sendiri dari email dan notifikasi bank.":
    "A personal finance tracker that fills in its own transactions from bank emails and notifications.",
};
