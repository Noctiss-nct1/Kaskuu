-- Tanggal selesai menyisihkan untuk cicilan (halaman Alokasi & simulasi lunas). Aman dijalankan berulang kali.
alter table public.profiles add column if not exists alloc_end date;
