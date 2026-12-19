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
