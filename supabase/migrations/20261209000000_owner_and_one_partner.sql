-- Only the owner and one partner may ever use the app.
-- (Sign-up was already blocked for everyone not invited; this narrows who can invite.)

-- Only the owner manages invites; the partner cannot invite anyone.
drop policy invites_all on public.invites;
create policy invites_all on public.invites for all to authenticated
  using (public.is_owner(household_id)) with check (public.is_owner(household_id));

-- At most one partner: joined parents plus pending invites never exceed one.
create function public.limit_partners() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.invites where household_id = new.household_id)
   + (select count(*) from public.household_members where household_id = new.household_id and role = 'parent') >= 1 then
    raise exception 'Only one partner can be invited';
  end if;
  return new;
end;
$$;

create trigger limit_partners before insert on public.invites
  for each row execute function public.limit_partners();
