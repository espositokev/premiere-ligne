-- Analyse d'appels : qui envoie, qui voit, qui valide.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin.a@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'manager.a@test.local'),
  ('00000000-0000-0000-0000-0000000000a3', 'rep.a@test.local'),
  ('00000000-0000-0000-0000-0000000000a4', 'rep2.a@test.local'),
  ('00000000-0000-0000-0000-0000000000a5', 'manager2.a@test.local');
insert into public.profiles (id, email, first_name, last_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin.a@test.local', 'Claire', 'Martin'),
  ('00000000-0000-0000-0000-0000000000a2', 'manager.a@test.local', 'Julien', 'Petit'),
  ('00000000-0000-0000-0000-0000000000a3', 'rep.a@test.local', 'Léo', 'Bernard'),
  ('00000000-0000-0000-0000-0000000000a4', 'rep2.a@test.local', 'Inès', 'Roux'),
  ('00000000-0000-0000-0000-0000000000a5', 'manager2.a@test.local', 'Sarah', 'Leroy');
insert into public.organizations (id, name, slug, ai_plan) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Entreprise A', 'entreprise-a', 'pack_ia');
insert into public.memberships (id, organization_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a1', 'org_admin'),
  ('10000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a2', 'manager'),
  ('10000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a3', 'sales_rep'),
  ('10000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a4', 'sales_rep'),
  ('10000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a5', 'manager');
insert into public.teams (id, organization_id, name) values
  ('20000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'VO');
insert into public.team_managers (team_id, membership_id, organization_id) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000');
update public.memberships set team_id = '20000000-0000-0000-0000-000000000001'
  where id in ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004');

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

-- Le manager du commercial envoie un appel, avec la case « client informé ».
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select throws_ok(
  $$ insert into public.call_analyses (organization_id, subject_membership_id, call_date, consent_confirmed, author_user_id)
     values ('aaaaaaaa-0000-0000-0000-000000000000', '10000000-0000-0000-0000-000000000003', '2026-11-28', false,
             '00000000-0000-0000-0000-0000000000a2') $$,
  '23514', null, 'pas d''envoi sans la case « client informé »');
select lives_ok(
  $$ insert into public.call_analyses (id, organization_id, subject_membership_id, call_date, consent_confirmed, author_user_id)
     values ('30000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
             '10000000-0000-0000-0000-000000000003', '2026-11-28', true, '00000000-0000-0000-0000-0000000000a2') $$,
  'le manager envoie un appel de son commercial');
select throws_ok(
  $$ update public.call_analyses set status = 'validee' where id = '30000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'un bilan pas encore analysé ne se valide pas');
select pg_temp.logout();

-- Un autre manager, sans ce commercial dans son équipe, n'envoie rien et ne voit rien.
select pg_temp.login('00000000-0000-0000-0000-0000000000a5');
select throws_ok(
  $$ insert into public.call_analyses (organization_id, subject_membership_id, call_date, consent_confirmed, author_user_id)
     values ('aaaaaaaa-0000-0000-0000-000000000000', '10000000-0000-0000-0000-000000000003', '2026-11-28', true,
             '00000000-0000-0000-0000-0000000000a5') $$,
  '42501', null, 'un manager d''une autre équipe n''envoie pas d''appel');
select is((select count(*)::int from public.call_analyses), 0, 'un manager d''une autre équipe ne voit rien');
select pg_temp.logout();

-- Le serveur écrit le résultat de l'analyse (clé serveur, sans utilisateur).
update public.call_analyses
  set status = 'a_valider', summary = 'Appel de découverte', analyzed_at = now()
  where id = '30000000-0000-0000-0000-000000000001';
insert into public.call_analysis_transcripts (analysis_id, organization_id, transcript)
  values ('30000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Bonjour, je cherche…');

-- Le commercial ne voit ni le bilan non validé ni le texte de l'appel.
select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
select is((select count(*)::int from public.call_analyses), 0, 'le commercial ne voit pas un bilan à valider');
select throws_ok(
  $$ insert into public.call_analyses (organization_id, subject_membership_id, call_date, consent_confirmed, author_user_id)
     values ('aaaaaaaa-0000-0000-0000-000000000000', '10000000-0000-0000-0000-000000000003', '2026-11-28', true,
             '00000000-0000-0000-0000-0000000000a3') $$,
  '42501', null, 'le commercial n''envoie pas d''appel lui-même');
select pg_temp.logout();

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.call_analysis_transcripts), 1, 'le manager lit le texte de l''appel');
select throws_ok(
  $$ update public.call_analyses set summary = 'Réécrit' where id = '30000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'le manager ne réécrit pas le bilan de l''IA');
update public.call_analyses set status = 'validee' where id = '30000000-0000-0000-0000-000000000001';
select isnt((select validated_at from public.call_analyses where id = '30000000-0000-0000-0000-000000000001'),
  null, 'le manager valide le bilan');
delete from public.call_analyses where id = '30000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.call_analyses), 1, 'un bilan validé ne se supprime pas');
select pg_temp.logout();

select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
select is((select count(*)::int from public.call_analyses), 1, 'le commercial voit son bilan validé');
select is((select count(*)::int from public.call_analysis_transcripts), 0, 'le commercial ne voit pas le texte de l''appel');
select pg_temp.logout();

select pg_temp.login('00000000-0000-0000-0000-0000000000a4');
select is((select count(*)::int from public.call_analyses), 0, 'un autre commercial ne voit pas ce bilan');
select pg_temp.logout();

select * from finish();
rollback;
