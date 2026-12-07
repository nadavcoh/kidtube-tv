-- kidtube-tv: schema, row-level security and invite-only sign-up gate.

create extension if not exists pgcrypto;

create type public.item_type as enum ('video', 'channel', 'playlist');
create type public.member_role as enum ('owner', 'parent', 'tv');

create table public.households (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role public.member_role not null,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id),
  unique (user_id)
);

create table public.invites (
  household_id uuid not null references public.households on delete cascade,
  email text not null check (email = lower(email)),
  invited_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  primary key (household_id, email),
  unique (email)
);

-- Server-only tables (RLS on, no policies): app_settings holds the bootstrap
-- owner email (set by hand, never committed); pairing_sessions is used by
-- server routes with the service role.
create table public.app_settings (
  key text primary key,
  value text not null
);

create table public.pairing_sessions (
  code text primary key check (code = upper(code)),
  poll_secret_hash text not null,
  household_id uuid references public.households on delete cascade,
  tv_user_id uuid references auth.users on delete cascade,
  expires_at timestamptz not null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  type public.item_type not null,
  youtube_id text not null,
  title text not null,
  channel_title text,
  thumbnail_url text,
  playable boolean not null default true,
  unavailable_reason text,
  approved_by uuid default auth.uid() references auth.users on delete set null,
  approved_at timestamptz not null default now(),
  unique (household_id, type, youtube_id),
  unique (id, household_id)
);
create index items_household_approved_idx on public.items (household_id, approved_at desc);

-- Videos of approved items (a single approved video has one row).
-- added_at is the approval time or the time the refresh first discovered it.
-- show_in_recent is false for the older backlog of a newly approved channel.
create table public.videos (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  item_id uuid not null,
  youtube_video_id text not null,
  title text not null,
  thumbnail_url text,
  duration_seconds integer,
  published_at timestamptz,
  added_at timestamptz not null default now(),
  show_in_recent boolean not null default true,
  playable boolean not null default true,
  unavailable_reason text,
  last_checked_at timestamptz,
  unique (item_id, youtube_video_id),
  foreign key (item_id, household_id) references public.items (id, household_id) on delete cascade
);
create index videos_recent_idx on public.videos (household_id, show_in_recent, added_at desc);

-- Helpers
create function public.is_member(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members m where m.household_id = h and m.user_id = auth.uid());
$$;

create function public.is_parent(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members m where m.household_id = h and m.user_id = auth.uid() and m.role in ('owner', 'parent'));
$$;

create function public.is_owner(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members m where m.household_id = h and m.user_id = auth.uid() and m.role = 'owner');
$$;

-- Row-level security
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.invites enable row level security;
alter table public.app_settings enable row level security;
alter table public.pairing_sessions enable row level security;
alter table public.items enable row level security;
alter table public.videos enable row level security;

revoke all on public.app_settings, public.pairing_sessions from anon, authenticated;

create policy households_select on public.households for select to authenticated
  using (public.is_member(id));

create policy members_select on public.household_members for select to authenticated
  using (public.is_member(household_id));
create policy members_delete on public.household_members for delete to authenticated
  using (public.is_owner(household_id) and role <> 'owner');

create policy invites_all on public.invites for all to authenticated
  using (public.is_parent(household_id)) with check (public.is_parent(household_id));

create policy items_select on public.items for select to authenticated
  using (public.is_member(household_id));
create policy items_insert on public.items for insert to authenticated
  with check (public.is_parent(household_id));
create policy items_update on public.items for update to authenticated
  using (public.is_parent(household_id)) with check (public.is_parent(household_id));
create policy items_delete on public.items for delete to authenticated
  using (public.is_parent(household_id));

-- Videos are written only by server routes (service role); members read.
create policy videos_select on public.videos for select to authenticated
  using (public.is_member(household_id));

-- Sign-up gate: only invited emails, the bootstrap owner (while no household
-- exists), or server-created TV users (app_metadata.kidtube_tv = true).
create function public.guard_new_user() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if coalesce(new.raw_app_meta_data ->> 'kidtube_tv', '') = 'true' then
    return new;
  end if;
  if exists (select 1 from public.invites i where i.email = lower(new.email)) then
    return new;
  end if;
  if lower(new.email) = (select lower(value) from public.app_settings where key = 'bootstrap_owner_email')
     and not exists (select 1 from public.households) then
    return new;
  end if;
  raise exception 'Sign-up is by invitation only';
end;
$$;

create trigger guard_new_user before insert on auth.users
  for each row execute function public.guard_new_user();

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare h uuid;
begin
  if coalesce(new.raw_app_meta_data ->> 'kidtube_tv', '') = 'true' then
    return new; -- the server adds the TV membership itself
  end if;
  select household_id into h from public.invites where email = lower(new.email);
  if h is not null then
    insert into public.household_members (household_id, user_id, role) values (h, new.id, 'parent');
    delete from public.invites where email = lower(new.email);
  else
    insert into public.households default values returning id into h;
    insert into public.household_members (household_id, user_id, role) values (h, new.id, 'owner');
  end if;
  return new;
end;
$$;

create trigger handle_new_user after insert on auth.users
  for each row execute function public.handle_new_user();
