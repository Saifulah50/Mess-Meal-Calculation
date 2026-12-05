-- Mess Meal: run this whole file once in Supabase > SQL Editor.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, name text,
  role text not null default 'pending' check (role in ('pending','viewer','editor','manager'))
);
create table public.members (id uuid primary key default gen_random_uuid(), name text not null check (length(trim(name)) > 0), sort int not null default 0);
create table public.months (month text primary key check (month ~ '^\d{4}-(0[1-9]|1[0-2])$' and month >= '2026-12'), closed boolean not null default false);
create table public.month_members (month text references public.months(month), member_id uuid references public.members(id), primary key (month, member_id));
create table public.expenses (id uuid primary key default gen_random_uuid(), month text not null references public.months(month), title text not null, amount numeric(12,2) not null check (amount >= 0));
create table public.bazar (
  id uuid primary key default gen_random_uuid(), month text not null, member_id uuid not null,
  date date not null, amount numeric(12,2) not null check (amount > 0), note text,
  foreign key (month, member_id) references public.month_members(month, member_id),
  check (to_char(date::timestamp, 'YYYY-MM') = month)
);
create table public.meals (
  month text not null, date date not null, member_id uuid not null,
  count numeric(5,1) not null check (count >= 0 and count <= 50),
  primary key (date, member_id),
  foreign key (month, member_id) references public.month_members(month, member_id),
  check (to_char(date::timestamp, 'YYYY-MM') = month)
);

-- helper functions
create function public.my_role() returns text language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = auth.uid() $$;
create function public.is_open(m text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.months where month = m and not closed) $$;

-- every new signup starts with no access
create function public.new_user() returns trigger language plpgsql security definer set search_path = '' as
$$ begin
  insert into public.profiles (id, email, name) values (new.id, new.email, new.raw_user_meta_data->>'name');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.new_user();

-- Row Level Security: permissions are enforced by the database itself
alter table public.profiles enable row level security;
alter table public.members enable row level security;
alter table public.months enable row level security;
alter table public.month_members enable row level security;
alter table public.expenses enable row level security;
alter table public.bazar enable row level security;
alter table public.meals enable row level security;

create policy read_profiles on public.profiles for select to authenticated using (id = auth.uid() or public.my_role() = 'manager');
create policy manage_profiles on public.profiles for update to authenticated
  using (public.my_role() = 'manager' and id <> auth.uid()) with check (public.my_role() = 'manager');

do $$ declare t text; begin
  foreach t in array array['members','months','month_members','expenses','bazar','meals'] loop
    execute format('create policy read_all on public.%I for select to authenticated using (public.my_role() in (''viewer'',''editor'',''manager''))', t);
  end loop;
end $$;

create policy manager_write on public.members for all to authenticated using (public.my_role() = 'manager') with check (public.my_role() = 'manager');
create policy manager_write on public.months for all to authenticated using (public.my_role() = 'manager') with check (public.my_role() = 'manager');
create policy manager_write on public.month_members for all to authenticated
  using (public.my_role() = 'manager' and public.is_open(month)) with check (public.my_role() = 'manager' and public.is_open(month));
create policy manager_write on public.expenses for all to authenticated
  using (public.my_role() = 'manager' and public.is_open(month)) with check (public.my_role() = 'manager' and public.is_open(month));
create policy entry_write on public.bazar for all to authenticated
  using (public.my_role() in ('editor','manager') and public.is_open(month)) with check (public.my_role() in ('editor','manager') and public.is_open(month));
create policy entry_write on public.meals for all to authenticated
  using (public.my_role() in ('editor','manager') and public.is_open(month)) with check (public.my_role() in ('editor','manager') and public.is_open(month));

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on public.members, public.months, public.month_members, public.expenses, public.bazar, public.meals to authenticated;
revoke insert, update, delete on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant update (role) on public.profiles to authenticated;
