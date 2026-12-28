-- Contacts du guide : écrits par le serveur, lus par le super admin seulement.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'super@test.local'),
  ('00000000-0000-0000-0000-0000000000a1', 'admin.a@test.local');
insert into public.profiles (id, email, first_name, last_name, is_super_admin) values
  ('00000000-0000-0000-0000-000000000001', 'super@test.local', 'Super', 'Admin', true),
  ('00000000-0000-0000-0000-0000000000a1', 'admin.a@test.local', 'Claire', 'Martin', false);
insert into public.organizations (id, name, slug) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Entreprise A', 'entreprise-a');
insert into public.memberships (organization_id, user_id, role) values
  ('aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a1', 'org_admin');

create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
create function pg_temp.logout() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Le serveur enregistre un contact.
set local role service_role;
select lives_ok(
  $$ insert into public.guide_contacts (id, first_name, company, email)
     values ('90000000-0000-0000-0000-000000000001', 'Paul', 'Garage Test', 'paul@garage.test') $$,
  'le serveur enregistre un contact');
select throws_ok(
  $$ insert into public.guide_contacts (first_name, company, email)
     values ('Paul', 'Garage Test', 'paul@garage.test') $$,
  '23505', null, 'une adresse n''est enregistrée qu''une fois');
reset role;

-- Un visiteur ne lit ni n'écrit rien directement.
set local role anon;
select throws_ok($$ select * from public.guide_contacts $$, '42501', null, 'un visiteur ne lit aucun contact');
select throws_ok(
  $$ insert into public.guide_contacts (first_name, company, email) values ('X', 'Y', 'x@y.test') $$,
  '42501', null, 'un visiteur n''écrit pas directement dans la base');
reset role;

-- Un responsable d'entreprise n'y a aucun accès.
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.guide_contacts), 0, 'un responsable ne voit aucun contact');
select is_empty(
  $$ update public.guide_contacts set contacted_at = now() returning id $$,
  'un responsable ne modifie aucun contact');
select is_empty(
  $$ delete from public.guide_contacts returning id $$, 'un responsable ne supprime aucun contact');
select pg_temp.logout();

-- Le super admin suit ses contacts, sans pouvoir changer les coordonnées ni l'accord.
select pg_temp.login('00000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.guide_contacts), 1, 'le super admin voit les contacts');
select isnt_empty(
  $$ update public.guide_contacts set contacted_at = now() returning id $$,
  'le super admin note qu''il a rappelé');
select throws_ok(
  $$ update public.guide_contacts set consent_at = now() $$,
  '42501', null, 'le super admin ne modifie pas l''accord donné');
select throws_ok(
  $$ insert into public.guide_contacts (first_name, company, email) values ('X', 'Y', 'x@y.test') $$,
  '42501', null, 'le super admin n''ajoute pas de contact à la main');
select isnt_empty(
  $$ delete from public.guide_contacts returning id $$, 'le super admin supprime un contact');
select pg_temp.logout();

select * from finish();
rollback;
