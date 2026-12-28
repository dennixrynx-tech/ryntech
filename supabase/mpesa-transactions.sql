-- Persistent M-Pesa STK Push transactions table for Vercel serverless & Node.js server.
-- Run this script once in your Supabase SQL Editor (Project -> SQL Editor -> New query).
-- Only the server (using SUPABASE_SERVICE_ROLE_KEY) can read or write this table.

create table if not exists public.mpesa_transactions (
  checkout_request_id text primary key,
  merchant_request_id text,
  status text not null default 'PENDING' check (status in ('PENDING', 'SUCCESS', 'FAILED')),
  product_type text not null default 'network' check (product_type in ('network', 'wifi')),
  offer_id text,
  bundle text not null default 'RynCorp Internet Bundle',
  amount integer check (amount is null or (amount > 0 and amount <= 70000)),
  paying_phone text,
  receiving_phone text,
  receipt text,
  result_code integer,
  result_description text,
  transaction_date text,
  fulfilled boolean not null default false,
  fulfilled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mpesa_transactions_status_created_idx
  on public.mpesa_transactions (status, created_at desc);

create index if not exists mpesa_transactions_receiving_phone_idx
  on public.mpesa_transactions (receiving_phone, created_at desc);

alter table public.mpesa_transactions enable row level security;

-- Lock down direct browser/client access; only the server service_role key may access rows.
revoke all on table public.mpesa_transactions from anon, authenticated;

create or replace function public.set_mpesa_transactions_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_mpesa_transactions_updated on public.mpesa_transactions;
create trigger on_mpesa_transactions_updated
  before update on public.mpesa_transactions
  for each row execute function public.set_mpesa_transactions_updated_at();
