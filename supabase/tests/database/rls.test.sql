begin;
select plan(13);

-- Helpers that run a query as a given role/user and report counts.
create function pg_temp.count_as(r text, uid uuid, q text) returns bigint language plpgsql as $$
declare n bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', r)::text, true);
  execute format('set local role %I', r);
  execute q into n;
  reset role;
  return n;
end $$;

create function pg_temp.rows_as(r text, uid uuid, q text) returns bigint language plpgsql as $$
declare n bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', r)::text, true);
  execute format('set local role %I', r);
  execute q;
  get diagnostics n = row_count;
  reset role;
  return n;
end $$;

-- Fixtures (triggers off so the sign-up gate does not interfere).
set local session_replication_role = replica;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@test.dev', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a2', 'a2@test.dev', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 'tv@test.dev', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', 'b1@test.dev', 'authenticated', 'authenticated');
insert into public.households (id) values
  ('aaaaaaaa-0000-0000-0000-000000000001'), ('bbbbbbbb-0000-0000-0000-000000000001');
insert into public.household_members (household_id, user_id, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'owner'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a2', 'parent'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a3', 'tv'),
  ('bbbbbbbb-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'owner');
insert into public.items (id, household_id, type, youtube_id, title) values
  ('11111111-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'video', 'vidA', 'A video'),
  ('11111111-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000001', 'video', 'vidB', 'B video');
insert into public.videos (household_id, item_id, youtube_video_id, title) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-0000-0000-0000-00000000000a', 'vidA', 'A video');
set local session_replication_role = origin;

-- Reads
select is(pg_temp.count_as('anon', null, 'select count(*) from public.items'), 0::bigint, 'anon sees no items');
select is(pg_temp.count_as('authenticated', '00000000-0000-0000-0000-0000000000a1', 'select count(*) from public.items'), 1::bigint, 'owner sees only own household items');
select is(pg_temp.count_as('authenticated', '00000000-0000-0000-0000-0000000000b1', $$select count(*) from public.items where household_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$), 0::bigint, 'other household cannot see items');
select is(pg_temp.count_as('authenticated', '00000000-0000-0000-0000-0000000000a3', 'select count(*) from public.items'), 1::bigint, 'TV user reads household items');
select is(pg_temp.count_as('authenticated', '00000000-0000-0000-0000-0000000000a3', 'select count(*) from public.videos'), 1::bigint, 'TV user reads household videos');

-- Writes
select throws_ok(
  $$select pg_temp.rows_as('authenticated', '00000000-0000-0000-0000-0000000000a3', $q$insert into public.items (household_id, type, youtube_id, title) values ('aaaaaaaa-0000-0000-0000-000000000001', 'video', 'x', 'x')$q$)$$,
  '42501', null, 'TV user cannot insert items');
select is(pg_temp.rows_as('authenticated', '00000000-0000-0000-0000-0000000000a2', $q$insert into public.items (household_id, type, youtube_id, title) values ('aaaaaaaa-0000-0000-0000-000000000001', 'video', 'y', 'y')$q$), 1::bigint, 'second parent can insert items');
select is(pg_temp.rows_as('authenticated', '00000000-0000-0000-0000-0000000000a2', $q$delete from public.household_members where user_id = '00000000-0000-0000-0000-0000000000a1'$q$), 0::bigint, 'second parent cannot remove the owner');
select is(pg_temp.rows_as('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$delete from public.household_members where user_id = '00000000-0000-0000-0000-0000000000a2'$q$), 1::bigint, 'owner can remove the second parent');

-- Sign-up gate
select throws_ok(
  $$insert into auth.users (id, email, aud, role) values (gen_random_uuid(), 'stranger@test.dev', 'authenticated', 'authenticated')$$,
  'P0001', 'Sign-up is by invitation only', 'uninvited sign-up is rejected');
insert into public.invites (household_id, email) values ('aaaaaaaa-0000-0000-0000-000000000001', 'new@test.dev');
insert into auth.users (id, email, aud, role) values ('00000000-0000-0000-0000-0000000000c1', 'new@test.dev', 'authenticated', 'authenticated');
select is((select role::text from public.household_members where user_id = '00000000-0000-0000-0000-0000000000c1'), 'parent', 'invited user joins as parent');

-- Only the owner and one partner
select throws_ok(
  $$insert into public.invites (household_id, email) values ('aaaaaaaa-0000-0000-0000-000000000001', 'third@test.dev')$$,
  'P0001', 'Only one partner can be invited', 'a second partner cannot be invited');
select throws_ok(
  $$select pg_temp.rows_as('authenticated', '00000000-0000-0000-0000-0000000000c1', $q$insert into public.invites (household_id, email) values ('aaaaaaaa-0000-0000-0000-000000000001', 'x@test.dev')$q$)$$,
  null, null, 'the partner cannot invite anyone');

select * from finish();
rollback;
