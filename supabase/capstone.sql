create table public.capstone_latest (
  key text primary key,
  probe jsonb not null,
  answer jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.capstone_latest enable row level security;

create policy "anyone can read" on public.capstone_latest
  for select using (true);
create policy "anyone can insert" on public.capstone_latest
  for insert with check (true);
create policy "anyone can update" on public.capstone_latest
  for update using (true);

grant select, insert, update on public.capstone_latest to anon;