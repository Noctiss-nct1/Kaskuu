/** Terjemahan Inggris: Tabungan (target menabung) dan setoran per cicilan. Kunci = teks Indonesia di kode. */
export const tabungan: Record<string, string> = {
  // Menu & judul
  "Tabungan": "Savings",
  "Target menabung beserta setoran harian, mingguan, dan bulanan yang dibutuhkan": "Savings goals with the daily, weekly, and monthly deposits you need",
  "Buat target menabung dan lihat berapa yang perlu disetor tiap hari, minggu, atau bulan.": "Create a savings goal and see how much to set aside each day, week, or month.",
  "Fitur Tabungan butuh tabel baru. Jalankan SQL Tahap 6 (berkas supabase/tabungan.sql) di Supabase (SQL Editor), lalu muat ulang halaman ini.":
    "Savings needs new tables. Run the Stage 6 SQL (file supabase/tabungan.sql) in Supabase (SQL Editor), then reload this page.",

  // Daftar
  "Daftar target": "Goals",
  "Total tabungan": "Total savings",
  "{n} target berjalan": "{n} goals in progress",
  "Belum ada target tabungan": "No savings goals yet",
  "Buat target lewat formulir di sebelah kanan (atau di bawah di ponsel), lalu catat setoran tiap kali menabung.":
    "Create a goal using the form on the right (or below on a phone), then record a deposit each time you save.",
  "Target tercapai": "Goal reached",
  "Lewat {n} hari": "{n} days overdue",
  "{n} hari lagi · {date}": "{n} days left · {date}",
  "{n} hari lagi": "{n} days left",
  "Supaya tercapai pada {date}, sisihkan:": "To reach it by {date}, set aside:",
  "Supaya tercapai pada {date}, sisihkan salah satu:": "To reach it by {date}, set aside one of:",
  "Tanggal target sudah tiba; masih kurang {amount}.": "The target date has arrived; {amount} is still missing.",
  "Tambah target": "Add goal",

  // Status
  "Tercapai": "Reached",
  "Sesuai jalur": "On track",
  "Tertinggal": "Behind",
  "Melewati tanggal target": "Past target date",

  // Rincian
  "Terkumpul": "Saved",
  "dari target {amount}": "of the {amount} goal",
  "Sisa yang kurang": "Still needed",
  "Tanggal target": "Target date",
  "Sudah terkumpul sebelumnya": "Already saved before",
  "Seharusnya sudah terkumpul hari ini": "Should be saved by today",
  "Setoran yang dibutuhkan": "Deposits needed",
  "Riwayat setoran": "Deposit history",
  "Belum ada setoran. Catat setoran pertamamu lewat formulir.": "No deposits yet. Record your first deposit using the form.",
  "Catat setoran atau penarikan": "Record a deposit or withdrawal",
  "Ubah target": "Edit goal",
  "Hapus target": "Delete goal",
  "Semua setoran dan penarikan target ini ikut dihapus, jadi saldo dompet kembali seperti sebelum menabung.":
    "All deposits and withdrawals of this goal are deleted too, so wallet balances return to what they were before saving.",

  // Formulir
  "Nama target": "Goal name",
  "mis. Laptop, Liburan, Dana darurat": "e.g. Laptop, Vacation, Emergency fund",
  "Jumlah target (Rp)": "Target amount (Rp)",
  "Tanggal target tercapai": "Date to reach the goal",
  "Sudah terkumpul sebelumnya (opsional)": "Already saved before (optional)",
  "Buat target": "Create goal",
  "Setor": "Deposit",
  "Tarik": "Withdraw",
  "Catat setoran": "Record deposit",
  "Catat penarikan": "Record withdrawal",
  "Waktu (WITA)": "Time (WITA)",
  "Buat dompet dulu untuk mulai menabung.": "Create a wallet first to start saving.",
  "Bisa ditarik sampai {amount} (total setoran lewat dompet).": "You can withdraw up to {amount} (total deposited through wallets).",
  "Melebihi saldo {name} ({balance}); saldonya akan minus.": "Exceeds the balance of {name} ({balance}); it will go negative.",
  "Saldo dompet berkurang. Tidak dihitung sebagai pengeluaran di laporan.": "The wallet balance goes down. Not counted as spending in reports.",
  "Saldo dompet bertambah. Tidak dihitung sebagai pemasukan di laporan.": "The wallet balance goes up. Not counted as income in reports.",

  // Transaksi
  "Setoran tabungan": "Savings deposit",
  "Penarikan tabungan": "Savings withdrawal",
  "Target": "Goal",
  "Hanya memindahkan uang antara dompet dan target tabungan; tidak dihitung sebagai pemasukan atau pengeluaran.":
    "Only moves money between a wallet and a savings goal; not counted as income or spending.",
  "Buka target tabungan": "Open savings goal",

  // Pesan server
  "Fitur Tabungan butuh pembaruan database (SQL Tahap 6) yang belum dijalankan.": "Savings needs a database update (Stage 6 SQL) that has not been run yet.",
  "Setoran tabungan tidak bisa diubah di sini. Ubah lewat halaman Tabungan.": "A savings deposit cannot be edited here. Change it from the Savings page.",
  "Target tidak valid.": "Invalid goal.",
  "Gagal menyimpan target: {detail}": "Failed to save the goal: {detail}",
  "Target diperbarui.": "Goal updated.",
  "Target “{name}” dibuat.": "Goal “{name}” created.",
  "Pilih dompet.": "Choose a wallet.",
  "Target tidak ditemukan.": "Goal not found.",
  "Dompet yang diarsipkan tidak bisa dipakai.": "An archived wallet cannot be used.",
  "Penarikan melebihi setoran lewat dompet ({amount}).": "The withdrawal exceeds the deposits made through wallets ({amount}).",
  "Setoran dicatat.": "Deposit recorded.",
  "Penarikan dicatat.": "Withdrawal recorded.",

  // Pesan validasi (lib/savings.ts)
  "Isi nama target.": "Enter a goal name.",
  "Nama target maksimal 60 karakter.": "The goal name can be at most 60 characters.",
  "Jumlah target harus lebih dari 0.": "The target amount must be more than 0.",
  "Tanggal target tidak valid.": "The target date is not valid.",
  "Tanggal target harus setelah hari ini.": "The target date must be after today.",
  "Tabungan awal tidak valid.": "The starting savings amount is not valid.",
  "Tabungan awal harus lebih kecil dari target.": "The starting savings must be less than the target.",

  // Setoran per cicilan
  "Setoran per cicilan": "Deposits per installment",
  "Berapa yang perlu disetor tiap hari, minggu, atau bulan agar tagihan berikutnya terkumpul tepat waktu. Dihitung untuk tiap cicilan saja, tanpa mengurangi dana cicilan yang sudah ada.":
    "How much to set aside each day, week, or month so the next bill is covered on time. Calculated for each installment on its own, without subtracting the installment fund you already have.",
  "Sisa utang tanpa tanggal jatuh tempo, jadi belum bisa dibagi per periode.": "Remaining debt has no due date, so it cannot be split per period yet.",
  "Sudah jatuh tempo sejak {date}: perlu dibayar sekarang.": "Due since {date}: needs to be paid now.",
  "Tagihan berikutnya jatuh tempo {date}": "Next bill due {date}",
};
