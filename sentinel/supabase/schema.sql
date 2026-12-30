create table device_tokens (id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users, token_hash text unique not null, last_seen timestamptz);
create table scans (id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users, source text, prompt_masked text, level text,
  status text not null, confidence real, affected_apis text[], is_read boolean default false,
  corrected_level text, created_at timestamptz default now());
alter table device_tokens enable row level security;
alter table scans enable row level security;
create policy own on device_tokens for select using (auth.uid() = user_id);
create policy own on scans for select using (auth.uid() = user_id);
