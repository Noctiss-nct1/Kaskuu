-- Kaskuu · skema database (Supabase / Postgres)
-- Jalankan sekali di Supabase → SQL Editor. Aman dijalankan ulang untuk tabel yang belum ada.

-- ───────────────────────── Tabel ─────────────────────────

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  -- token rahasia untuk alamat penerima email forward / webhook ponsel
  ingest_token text not null unique
    default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  created_at timestamptz not null default now()
);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('bank', 'ewallet', 'tunai')),
  bank_key text check (bank_key in ('bca', 'mandiri')),   -- untuk pencocokan otomatis (A5)
  last4 text check (last4 ~ '^[0-9]{4}$'),                -- 4 digit akhir rekening
  opening_balance bigint not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  icon text not null default '🏷️',
  type text not null check (type in ('masuk', 'keluar')),
  unique (user_id, name, type)
);

create table if not exists public.raw_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel text not null check (channel in ('forward', 'share', 'webhook')),
  sender text,
  subject text,
  received_at timestamptz not null default now(),
  body_enc text,                       -- teks asli, sudah disamarkan dan dienkripsi aplikasi (AES-256-GCM)
  parse_status text not null check (parse_status in ('parsed', 'review', 'unread', 'duplicate', 'ignored')),
  parse_result jsonb,
  confidence numeric,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('masuk', 'keluar')),
  amount bigint not null check (amount > 0),
  occurred_at timestamptz not null default now(),
  merchant text,
  note text,
  status text not null default 'tercatat' check (status in ('tercatat', 'perlu_ditinjau', 'diabaikan')),
  source text not null default 'manual' check (source in ('manual', 'email', 'teks', 'webhook')),
  bank_key text,
  source_last4 text,
  ref_bank text,
  dedup_key text,
  confidence numeric,
  raw_message_id uuid references public.raw_messages(id) on delete set null,
  created_at timestamptz not null default now(),
  check (status <> 'tercatat' or account_id is not null)
);
create index if not exists transactions_user_time_idx on public.transactions (user_id, occurred_at desc);
create index if not exists transactions_user_status_idx on public.transactions (user_id, status);
create unique index if not exists transactions_dedup_idx on public.transactions (user_id, dedup_key) where dedup_key is not null;

create table if not exists public.rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pattern text not null,
  category_id uuid not null references public.categories(id) on delete cascade,
  unique (user_id, pattern)
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  monthly_limit bigint not null check (monthly_limit > 0),
  unique (user_id, category_id)
);

-- Nomor rekening lengkap (opsional), disimpan terenkripsi oleh aplikasi (AES-256-GCM). Tidak pernah dibaca kembali untuk ditampilkan.
alter table public.accounts add column if not exists number_enc text;
-- Jenis e-wallet (hanya untuk akun berjenis ewallet; null = e-wallet lain).
alter table public.accounts add column if not exists wallet_key text check (wallet_key in ('ovo', 'gopay', 'shopeepay', 'dana'));

-- ───────────────────────── Dana cicilan & transfer (Tahap 2) ─────────────────────────

-- Dompet "dana cicilan": uangnya dipisah dari Total saldo dan tidak ikut tren saldo.
alter table public.accounts add column if not exists is_fund boolean not null default false;

-- Jenis transaksi: 'biasa' = pemasukan/pengeluaran sungguhan; 'transfer' = pindah uang antar dompet;
-- 'setoran' = uang masuk ke dompet dana cicilan (bukan pemasukan). Hanya 'biasa' yang masuk laporan.
alter table public.transactions add column if not exists kind text not null default 'biasa'
  check (kind in ('biasa', 'transfer', 'setoran'));
-- Dua baris transfer (keluar dari dompet asal, masuk ke dompet tujuan) memakai transfer_id yang sama.
alter table public.transactions add column if not exists transfer_id uuid;
create index if not exists transactions_transfer_idx on public.transactions (transfer_id) where transfer_id is not null;

-- Jenis dihitung otomatis dari tipe dan dompetnya, jadi semua jalur input (manual, email, teks) ikut benar.
create or replace function public.set_txn_kind() returns trigger language plpgsql as $$
begin
  if new.kind = 'transfer' then
    return new;
  end if;
  if new.type = 'masuk' and new.account_id is not null
     and exists (select 1 from public.accounts a where a.id = new.account_id and a.is_fund) then
    new.kind := 'setoran';
  else
    new.kind := 'biasa';
  end if;
  return new;
end $$;

drop trigger if exists txn_kind on public.transactions;
create trigger txn_kind before insert or update on public.transactions
  for each row execute function public.set_txn_kind();

-- Saat sebuah dompet dijadikan / dilepas dari dana cicilan, hitung ulang jenis transaksinya.
create or replace function public.refresh_txn_kind() returns trigger language plpgsql as $$
begin
  if new.is_fund is distinct from old.is_fund then
    update public.transactions set kind = kind where account_id = new.id and kind <> 'transfer';
  end if;
  return new;
end $$;

drop trigger if exists account_fund_changed on public.accounts;
create trigger account_fund_changed after update of is_fund on public.accounts
  for each row execute function public.refresh_txn_kind();

-- Dompet bernama "Cicilan" yang sudah ada dijadikan dana cicilan (setoran lamanya ikut dihitung ulang).
update public.accounts set is_fund = true where lower(trim(name)) = 'cicilan' and not is_fund;

-- ───────────────────────── Cicilan (Tahap 3) ─────────────────────────

-- Penyedia buatan pengguna ("Lainnya"): nama, warna, dan logo kecil opsional (data URL gambar, dikecilkan oleh aplikasi).
create table if not exists public.installment_providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  color text not null default '#193877' check (color ~ '^#[0-9a-fA-F]{6}$'),
  logo_data text,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.installments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  provider_key text,                                                    -- penyedia bawaan (lib/providers.ts)
  provider_id uuid references public.installment_providers(id) on delete set null,  -- atau penyedia buatan sendiri
  type text not null check (type in ('bulanan', 'fleksibel')),
  -- bulanan
  monthly_amount bigint check (monthly_amount > 0),
  due_day smallint check (due_day between 1 and 31),
  start_date date,
  tenor smallint check (tenor between 1 and 360),
  late_fee bigint not null default 0 check (late_fee >= 0),
  -- fleksibel
  total_debt bigint check (total_debt > 0),
  borrowed_on date,
  due_on date,
  -- dompet yang dipakai membayar (biasanya dompet dana cicilan)
  account_id uuid references public.accounts(id) on delete set null,
  note text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  check (
    (type = 'bulanan' and monthly_amount is not null and due_day is not null and start_date is not null and tenor is not null)
    or (type = 'fleksibel' and total_debt is not null)
  )
);

create table if not exists public.installment_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  installment_id uuid not null references public.installments(id) on delete cascade,
  amount bigint not null check (amount > 0),
  paid_at timestamptz not null default now(),
  transaction_id uuid references public.transactions(id) on delete set null,
  txn_created boolean not null default false,   -- true bila transaksinya dibuat oleh pembayaran ini (ikut dihapus bersamanya)
  note text,
  created_at timestamptz not null default now()
);
create index if not exists installment_payments_inst_idx on public.installment_payments (installment_id, paid_at);

-- Alokasi & simulasi pelunasan (Tahap 5): alokasi per cicilan, dan pengaturan dana yang disisihkan.
alter table public.installments add column if not exists allocation bigint not null default 0 check (allocation >= 0);
alter table public.profiles add column if not exists alloc_period text not null default 'hari' check (alloc_period in ('hari', 'minggu', 'bulan'));
alter table public.profiles add column if not exists alloc_total bigint not null default 0 check (alloc_total >= 0);
alter table public.profiles add column if not exists alloc_redistribute text not null default 'off' check (alloc_redistribute in ('off', 'kecil', 'besar'));
alter table public.profiles add column if not exists alloc_pool bigint not null default 0 check (alloc_pool >= 0);
alter table public.profiles add column if not exists alloc_start date;
alter table public.profiles add column if not exists alloc_end date;

-- Langganan notifikasi push (satu baris per perangkat/browser yang mengaktifkannya).
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Profil pengguna (Pengaturan → Profil): nama tampilan dan nomor HP (opsional, hanya angka).
alter table public.profiles add column if not exists full_name text check (full_name is null or char_length(full_name) between 1 and 60);
alter table public.profiles add column if not exists phone text check (phone is null or phone ~ '^[0-9]{9,15}$');

-- ───────────────────────── Tabungan (Tahap 6) ─────────────────────────
-- Target tabungan, dan setoran/penarikan lewat dompet. Setoran dicatat sebagai transaksi berjenis 'tabungan'
-- (mengurangi saldo dompet, tetapi bukan pengeluaran di laporan). Aman dijalankan berulang.

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  target_amount bigint not null check (target_amount > 0),
  target_date date not null,
  start_amount bigint not null default 0 check (start_amount >= 0),
  start_date date not null default ((now() at time zone 'Asia/Makassar')::date),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists savings_goals_user_idx on public.savings_goals (user_id, created_at);

alter table public.transactions add column if not exists savings_goal_id uuid references public.savings_goals(id) on delete cascade;
create index if not exists transactions_savings_idx on public.transactions (savings_goal_id) where savings_goal_id is not null;

alter table public.transactions drop constraint if exists transactions_kind_check;
alter table public.transactions add constraint transactions_kind_check check (kind in ('biasa', 'transfer', 'setoran', 'tabungan'));

create or replace function public.set_txn_kind() returns trigger language plpgsql as $$
begin
  if new.kind in ('transfer', 'tabungan') then
    return new;
  end if;
  if new.type = 'masuk' and new.account_id is not null
     and exists (select 1 from public.accounts a where a.id = new.account_id and a.is_fund) then
    new.kind := 'setoran';
  else
    new.kind := 'biasa';
  end if;
  return new;
end $$;

alter table public.savings_goals enable row level security;
drop policy if exists "milik sendiri" on public.savings_goals;
create policy "milik sendiri" on public.savings_goals for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.savings_goals to authenticated, service_role;

-- ───────────────────────── View ─────────────────────────

-- Saldo berjalan per akun = saldo awal + masuk − keluar (hanya transaksi berstatus tercatat)
create or replace view public.account_balances with (security_invoker = true) as
select
  a.id as account_id,
  a.user_id,
  a.opening_balance + coalesce(sum(
    case when t.status = 'tercatat' then (case t.type when 'masuk' then t.amount else -t.amount end) end
  ), 0)::bigint as balance
from public.accounts a
left join public.transactions t on t.account_id = a.id
group by a.id;

-- Ringkasan bulanan (zona waktu WITA). Transfer dan setoran dana cicilan tidak dihitung.
create or replace view public.monthly_summary with (security_invoker = true) as
select
  user_id,
  to_char(occurred_at at time zone 'Asia/Makassar', 'YYYY-MM') as month,
  type,
  sum(amount)::bigint as total
from public.transactions
where status = 'tercatat' and kind = 'biasa'
group by 1, 2, 3;

-- ───────────────────────── Keamanan (RLS) ─────────────────────────

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.raw_messages enable row level security;
alter table public.transactions enable row level security;
alter table public.rules enable row level security;
alter table public.budgets enable row level security;
alter table public.installment_providers enable row level security;
alter table public.installments enable row level security;
alter table public.installment_payments enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "profil sendiri (baca)" on public.profiles;
drop policy if exists "profil sendiri (ubah)" on public.profiles;
create policy "profil sendiri (baca)" on public.profiles for select using (id = auth.uid());
create policy "profil sendiri (ubah)" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['accounts', 'categories', 'raw_messages', 'transactions', 'rules', 'budgets',
                       'installment_providers', 'installments', 'installment_payments', 'push_subscriptions'] loop
    execute format('drop policy if exists "milik sendiri" on public.%I', t);
    execute format(
      'create policy "milik sendiri" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ───────────────────────── Pengguna baru ─────────────────────────
-- Saat sebuah akun terverifikasi (Google, atau email yang sudah dikonfirmasi): buat profil + kategori bawaan.
-- Akun email yang belum dikonfirmasi diabaikan, jadi pendaftaran sembarangan tidak meninggalkan data sampah.
-- Aman dijalankan ulang; akun lama tidak berubah.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is null then
    return new;
  end if;

  insert into public.profiles (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;

  -- found = false bila profil sudah ada → jangan menggandakan kategori
  if not found then
    return new;
  end if;

  insert into public.categories (user_id, name, icon, type) values
    (new.id, 'Makanan & Minuman', '🍜', 'keluar'),
    (new.id, 'Transportasi',      '🚗', 'keluar'),
    (new.id, 'Belanja',           '🛍️', 'keluar'),
    (new.id, 'Tagihan',           '🧾', 'keluar'),
    (new.id, 'Hiburan',           '🎬', 'keluar'),
    (new.id, 'Kesehatan',         '💊', 'keluar'),
    (new.id, 'Pendidikan',        '📚', 'keluar'),
    (new.id, 'Transfer',          '🔁', 'keluar'),
    (new.id, 'Lainnya',           '📦', 'keluar'),
    (new.id, 'Gaji',              '💼', 'masuk'),
    (new.id, 'Bonus',             '🎁', 'masuk'),
    (new.id, 'Transfer Masuk',    '📥', 'masuk'),
    (new.id, 'Lainnya',           '📦', 'masuk')
  on conflict do nothing;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update of email_confirmed_at on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Izin akses tabel. Proyek Supabase baru tidak lagi memberi izin otomatis untuk
-- tabel yang dibuat lewat SQL, sehingga tanpa ini muncul "permission denied".
-- Peran "anon" (pengunjung tanpa login) sengaja tidak diberi akses ke tabel;
-- pengguna login dibatasi lagi oleh RLS ke barisnya sendiri.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
