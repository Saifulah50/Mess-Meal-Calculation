-- Mess Meal v3: run ONCE in Supabase > SQL Editor (after update-v2.sql).
-- Adds: wallet, settle-up, meal off, bazar duty, shopping list, notices, bills, activity log, storage monitor.

-- ---------- helpers ----------
alter table public.profiles add column if not exists wallet boolean not null default false;
create or replace function public.is_approved() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select role in ('viewer','editor','manager') from public.profiles where id = auth.uid()), false) $$;
create or replace function public.is_writer() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select role in ('editor','manager') from public.profiles where id = auth.uid()), false) $$;
create or replace function public.my_member() returns uuid language sql stable security definer set search_path = '' as
$$ select member_id from public.profiles where id = auth.uid() $$;
create or replace function public.has_wallet() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select (wallet or role = 'manager') and role <> 'pending' from public.profiles where id = auth.uid()), false) $$;
create or replace function public.not_closed(m text) returns boolean language sql stable security definer set search_path = '' as
$$ select not exists (select 1 from public.months where month = m and closed) $$;

-- profile guard: also protect the wallet permission
create or replace function public.guard_profile() returns trigger language plpgsql security definer set search_path = '' as
$$ begin
  if auth.uid() is null then return new; end if;
  if new.id <> old.id or new.email is distinct from old.email then raise exception 'Not allowed'; end if;
  if new.role is distinct from old.role and (public.my_role() is distinct from 'manager' or old.id = auth.uid()) then
    raise exception 'Only the manager can change access'; end if;
  if (new.member_id is distinct from old.member_id or new.wallet is distinct from old.wallet) and public.my_role() is distinct from 'manager' then
    raise exception 'Only the manager can change this'; end if;
  if (new.name is distinct from old.name or new.avatar is distinct from old.avatar) and old.id <> auth.uid() then
    raise exception 'You can only edit your own profile'; end if;
  return new;
end $$;
grant update (role, name, avatar, member_id, wallet) on public.profiles to authenticated;

-- ---------- tables ----------
create table if not exists public.settlements (month text not null references public.months(month), member_id uuid not null references public.members(id),
  amount numeric(12,2) not null, done_at timestamptz not null default now(), primary key (month, member_id));
create table if not exists public.meal_off (date date not null, member_id uuid not null references public.members(id) on delete cascade,
  month text not null check (to_char(date::timestamp, 'YYYY-MM') = month), primary key (date, member_id));
create table if not exists public.bazar_duty (date date primary key, month text not null check (to_char(date::timestamp, 'YYYY-MM') = month),
  member_id uuid not null references public.members(id) on delete cascade);
create table if not exists public.shop_items (id uuid primary key default gen_random_uuid(), title text not null check (length(title) between 1 and 80),
  qty text check (length(qty) <= 30), done boolean not null default false, done_by text, done_at timestamptz,
  created_by uuid default auth.uid(), created_at timestamptz not null default now());
create table if not exists public.notices (id uuid primary key default gen_random_uuid(), text text not null check (length(text) between 1 and 500),
  until date, created_at timestamptz not null default now());
create table if not exists public.bills (id uuid primary key default gen_random_uuid(), title text not null check (length(title) between 1 and 60),
  amount numeric(12,2) check (amount >= 0), due_day int not null check (due_day between 1 and 31), active boolean not null default true);
create table if not exists public.bill_paid (bill_id uuid not null references public.bills(id) on delete cascade, month text not null,
  paid_at timestamptz not null default now(), primary key (bill_id, month));
create table if not exists public.wallet_entries (id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  month text not null check (to_char(date::timestamp, 'YYYY-MM') = month), date date not null, kind text not null check (kind in ('income','expense')),
  category text not null check (length(category) between 1 and 40), amount numeric(12,2) not null check (amount > 0), note text check (length(note) <= 100));
create index if not exists wallet_owner on public.wallet_entries(owner, month);
create table if not exists public.wallet_budgets (owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  category text not null check (length(category) between 1 and 40), amount numeric(12,2) not null check (amount > 0), primary key (owner, category));
create table if not exists public.activity (id bigint generated always as identity primary key, at timestamptz not null default now(),
  actor uuid, actor_name text, tbl text not null, action text not null, month text, info jsonb);
create index if not exists activity_at on public.activity(at);

-- ---------- security ----------
do $$ declare t text; begin
  foreach t in array array['settlements','meal_off','bazar_duty','shop_items','notices','bills','bill_paid','wallet_entries','wallet_budgets','activity'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists p_read on public.%I', t);
    execute format('drop policy if exists p_write on public.%I', t);
  end loop;
  foreach t in array array['settlements','meal_off','bazar_duty','shop_items','notices','bills','bill_paid','activity'] loop
    execute format('create policy p_read on public.%I for select to authenticated using (public.is_approved())', t);
  end loop;
end $$;
create policy p_write on public.settlements for all to authenticated using (public.my_role() = 'manager') with check (public.my_role() = 'manager');
create policy p_write on public.meal_off for all to authenticated
  using (public.not_closed(month) and (public.is_writer() or (public.is_approved() and member_id = public.my_member())))
  with check (public.not_closed(month) and (public.is_writer() or (public.is_approved() and member_id = public.my_member())));
create policy p_write on public.bazar_duty for all to authenticated using (public.is_writer() and public.not_closed(month)) with check (public.is_writer() and public.not_closed(month));
drop policy if exists p_add on public.shop_items; drop policy if exists p_tick on public.shop_items; drop policy if exists p_del on public.shop_items;
create policy p_add on public.shop_items for insert to authenticated with check (public.is_approved() and created_by = auth.uid());
create policy p_tick on public.shop_items for update to authenticated using (public.is_approved()) with check (public.is_approved());
create policy p_del on public.shop_items for delete to authenticated using (public.is_writer() or created_by = auth.uid());
create policy p_write on public.notices for all to authenticated using (public.my_role() = 'manager') with check (public.my_role() = 'manager');
create policy p_write on public.bills for all to authenticated using (public.my_role() = 'manager') with check (public.my_role() = 'manager');
create policy p_write on public.bill_paid for all to authenticated using (public.my_role() = 'manager') with check (public.my_role() = 'manager');
create policy p_read on public.wallet_entries for select to authenticated using ((owner = auth.uid() and public.has_wallet()) or public.my_role() = 'manager');
create policy p_write on public.wallet_entries for all to authenticated using (owner = auth.uid() and public.has_wallet()) with check (owner = auth.uid() and public.has_wallet());
create policy p_read on public.wallet_budgets for select to authenticated using ((owner = auth.uid() and public.has_wallet()) or public.my_role() = 'manager');
create policy p_write on public.wallet_budgets for all to authenticated using (owner = auth.uid() and public.has_wallet()) with check (owner = auth.uid() and public.has_wallet());

grant select, insert, update, delete on public.settlements, public.meal_off, public.bazar_duty, public.shop_items, public.notices,
  public.bills, public.bill_paid, public.wallet_entries, public.wallet_budgets to authenticated;
grant select on public.activity to authenticated;
revoke all on public.settlements, public.meal_off, public.bazar_duty, public.shop_items, public.notices, public.bills, public.bill_paid,
  public.wallet_entries, public.wallet_budgets, public.activity from anon;

-- ---------- activity log (written by the database itself; nobody can edit it) ----------
create or replace function public.log_change() returns trigger language plpgsql security definer set search_path = '' as
$$ declare r jsonb; n text; begin
  if TG_OP = 'UPDATE' and to_jsonb(new) = to_jsonb(old) then return null; end if;
  r := case when TG_OP = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  select coalesce(nullif(name, ''), email) into n from public.profiles where id = auth.uid();
  insert into public.activity (actor, actor_name, tbl, action, month, info)
  values (auth.uid(), coalesce(n, 'System'), TG_TABLE_NAME, lower(TG_OP), r ->> 'month',
    jsonb_build_object('new', case when TG_OP <> 'DELETE' then to_jsonb(new) end, 'old', case when TG_OP <> 'INSERT' then to_jsonb(old) end));
  if random() < 0.02 then delete from public.activity where at < now() - interval '365 days'; end if;
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['bazar','meals','expenses','months','month_members','members','settlements','meal_off','bazar_duty','notices','bills','bill_paid'] loop
    execute format('drop trigger if exists log_change on public.%I', t);
    execute format('create trigger log_change after insert or update or delete on public.%I for each row execute function public.log_change()', t);
  end loop;
end $$;

-- ---------- storage monitor (manager only) ----------
create or replace function public.db_usage() returns table (item text, bytes bigint, row_count bigint)
language plpgsql stable security definer set search_path = '' as
$$ begin
  if public.my_role() is distinct from 'manager' then raise exception 'Only the manager can see storage'; end if;
  return query
    select '__database__'::text, pg_database_size(current_database()), null::bigint
    union all
    select c.relname::text, pg_total_relation_size(c.oid), c.reltuples::bigint
    from pg_class c join pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relkind = 'r';
end $$;
revoke all on function public.db_usage() from public, anon;
grant execute on function public.db_usage() to authenticated;
revoke all on function public.is_approved(), public.is_writer(), public.my_member(), public.has_wallet(), public.not_closed(text) from anon;
