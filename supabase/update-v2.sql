-- Mess Meal v2: run ONCE in Supabase > SQL Editor (setup.sql was already run before).
-- Adds: profile photo, link login -> member, protection so nobody can raise their own access.

alter table public.profiles add column if not exists avatar text;
alter table public.profiles add column if not exists member_id uuid references public.members(id) on delete set null;
do $$ begin
  alter table public.profiles add constraint profiles_avatar_ok
    check (avatar is null or (length(avatar) <= 200000 and avatar ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'));
  alter table public.profiles add constraint profiles_name_ok check (name is null or length(name) <= 60);
exception when duplicate_object then null; end $$;
create unique index if not exists profiles_member_once on public.profiles(member_id) where member_id is not null;

-- nobody can change their own access; only the manager links logins to members
create or replace function public.guard_profile() returns trigger language plpgsql security definer set search_path = '' as
$$ begin
  if auth.uid() is null then return new; end if;              -- SQL Editor / server
  if new.id <> old.id or new.email is distinct from old.email then raise exception 'Not allowed'; end if;
  if new.role is distinct from old.role and (public.my_role() is distinct from 'manager' or old.id = auth.uid()) then
    raise exception 'Only the manager can change access'; end if;
  if new.member_id is distinct from old.member_id and public.my_role() is distinct from 'manager' then
    raise exception 'Only the manager can link members'; end if;
  if (new.name is distinct from old.name or new.avatar is distinct from old.avatar) and old.id <> auth.uid() then
    raise exception 'You can only edit your own profile'; end if;
  return new;
end $$;
drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles for each row execute function public.guard_profile();

drop policy if exists self_update on public.profiles;
create policy self_update on public.profiles for update to authenticated
  using (id = auth.uid() and public.my_role() in ('viewer','editor','manager')) with check (id = auth.uid());
grant update (role, name, avatar, member_id) on public.profiles to authenticated;

-- names + photos of approved users (no emails) for everyone who has access
create or replace function public.directory() returns table (id uuid, name text, avatar text, member_id uuid)
language sql stable security definer set search_path = '' as
$$ select p.id, p.name, p.avatar, p.member_id from public.profiles p
   where public.my_role() in ('viewer','editor','manager') and p.role <> 'pending' $$;
revoke all on function public.directory() from public, anon;
grant execute on function public.directory() to authenticated;
revoke all on function public.my_role() from anon;
revoke all on function public.is_open(text) from anon;
