-- Dana yang dimiliki untuk cicilan, dan tanggal mulai menyisihkannya (kartu "Dana yang sudah disisihkan").
-- Aman dijalankan berulang kali.
alter table public.profiles add column if not exists alloc_pool bigint not null default 0 check (alloc_pool >= 0);
alter table public.profiles add column if not exists alloc_start date;
