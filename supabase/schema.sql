-- Alpha Garage Register: database setup for Supabase.
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run. Safe to run again.

-- Who may use the app. Add the owner and the manager here (README step 4).
create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name    text not null default '',
  role    text not null default 'manager' check (role in ('owner', 'manager')),
  created_at timestamptz not null default now()
);

-- All shop records. col = work orders, invoices, entries, etc.; data = the record itself.
create table if not exists public.docs (
  col  text not null,
  id   text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (col, id)
);
create index if not exists docs_col_idx on public.docs (col);

-- Full history of every change, so nothing can quietly disappear. Only the owner can read it.
create table if not exists public.docs_history (
  hid bigint generated always as identity primary key,
  col text not null,
  id text not null,
  op text not null,
  old_data jsonb,
  new_data jsonb,
  changed_by uuid,
  changed_at timestamptz not null default now()
);

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and role = 'owner');
$$;

create or replace function public.docs_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    new.updated_at := now();
    new.updated_by := auth.uid();
  end if;
  insert into public.docs_history (col, id, op, old_data, new_data, changed_by)
  values (coalesce(new.col, old.col), coalesce(new.id, old.id), tg_op,
          case when tg_op <> 'INSERT' then old.data end,
          case when tg_op <> 'DELETE' then new.data end,
          auth.uid());
  return case when tg_op = 'DELETE' then old else new end;
end $$;

drop trigger if exists docs_touch_ins on public.docs;
drop trigger if exists docs_touch_upd on public.docs;
drop trigger if exists docs_log_del on public.docs;
create trigger docs_touch_ins before insert on public.docs for each row execute function public.docs_touch();
create trigger docs_touch_upd before update on public.docs for each row execute function public.docs_touch();
create trigger docs_log_del  after delete on public.docs for each row execute function public.docs_touch();

-- Row level security: only people on the staff list can see or change anything.
alter table public.staff enable row level security;
alter table public.docs enable row level security;
alter table public.docs_history enable row level security;

drop policy if exists staff_read on public.staff;
create policy staff_read on public.staff for select to authenticated using (public.is_staff());
drop policy if exists staff_owner_write on public.staff;
create policy staff_owner_write on public.staff for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (public.is_staff());
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (public.is_staff());
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (public.is_staff() and col in ('fleets', 'vehicles', 'suppliers', 'workorders'));

drop policy if exists history_owner_read on public.docs_history;
create policy history_owner_read on public.docs_history for select to authenticated using (public.is_owner());

-- Live updates between phone and computer.
alter table public.docs replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- Private storage for parts-invoice pictures.
insert into storage.buckets (id, name, public) values ('attachments', 'attachments', false)
on conflict (id) do nothing;
drop policy if exists attachments_read on storage.objects;
create policy attachments_read on storage.objects for select to authenticated using (bucket_id = 'attachments' and public.is_staff());
drop policy if exists attachments_write on storage.objects;
create policy attachments_write on storage.objects for insert to authenticated with check (bucket_id = 'attachments' and public.is_staff());

-- Only the database itself runs these helpers; nobody can call them directly from outside.
revoke execute on function public.docs_touch() from public, anon, authenticated;
revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.is_owner() from public, anon;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_owner() to authenticated;
