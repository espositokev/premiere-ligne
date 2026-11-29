-- Analyse d'appels à deux : le commercial envoie et donne son regard, le manager décide.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a2', 'manager.a@test.local'),
  ('00000000-0000-0000-0000-0000000000a3', 'rep.a@test.local'),
  ('00000000-0000-0000-0000-0000000000a4', 'rep2.a@test.local');
insert into public.profiles (id, email, first_name, last_name) values
  ('00000000-0000-0000-0000-0000000000a2', 'manager.a@test.local', 'Julien', 'Petit'),
  ('00000000-0000-0000-0000-0000000000a3', 'rep.a@test.local', 'Léo', 'Bernard'),
  ('00000000-0000-0000-0000-0000000000a4', 'rep2.a@test.local', 'Inès', 'Roux');
insert into public.organizations (id, name, slug, ai_plan) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Entreprise A', 'entreprise-a', 'pack_ia');
insert into public.teams (id, organization_id, name) values
  ('20000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'VO');
insert into public.memberships (id, organization_id, user_id, role, team_id) values
  ('10000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a2', 'manager', null),
  ('10000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a3', 'sales_rep', '20000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a4', 'sales_rep', '20000000-0000-0000-0000-000000000001');
insert into public.team_managers (team_id, membership_id, organization_id) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000');
insert into public.frameworks (id, organization_id, name) values
  ('40000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Matrice');
insert into public.blocks (id, organization_id, framework_id, name, position) values
  ('41000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '40000000-0000-0000-0000-000000000001', 'Vente', 1);
insert into public.competencies (id, organization_id, block_id, name, position) values
  ('42000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '41000000-0000-0000-0000-000000000001', 'Découverte', 1);
insert into public.skills (id, organization_id, competency_id, name, position) values
  ('43000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '42000000-0000-0000-0000-000000000001', 'Questionner', 1);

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

-- Le commercial envoie son propre appel, pas celui d'un collègue.
select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
select lives_ok(
  $$ insert into public.call_analyses (id, organization_id, subject_membership_id, call_date, consent_confirmed, author_user_id)
     values ('30000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
             '10000000-0000-0000-0000-000000000003', '2026-11-28', true, '00000000-0000-0000-0000-0000000000a3') $$,
  'le commercial envoie son propre appel');
select throws_ok(
  $$ insert into public.call_analyses (organization_id, subject_membership_id, call_date, consent_confirmed, author_user_id)
     values ('aaaaaaaa-0000-0000-0000-000000000000', '10000000-0000-0000-0000-000000000004', '2026-11-28', true,
             '00000000-0000-0000-0000-0000000000a3') $$,
  '42501', null, 'le commercial n''envoie pas l''appel d''un collègue');
select pg_temp.logout();

-- Bilan prêt (écrit par le serveur).
update public.call_analyses set status = 'a_valider', analyzed_at = now() where id = '30000000-0000-0000-0000-000000000001';
insert into public.call_analysis_scores (analysis_id, organization_id, skill_id, proposed_score)
  values ('30000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '43000000-0000-0000-0000-000000000001', 2);

select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
select lives_ok(
  $$ update public.call_analysis_scores set rep_score = 3, rep_comment = 'J''ai posé 4 questions'
     where analysis_id = '30000000-0000-0000-0000-000000000001' $$,
  'le commercial donne sa note');
select lives_ok(
  $$ update public.call_analyses set rep_comment = 'Je bloque sur le financement'
     where id = '30000000-0000-0000-0000-000000000001' $$,
  'le commercial donne son regard sur l''appel');
select throws_ok(
  $$ update public.call_analysis_scores set decision = 'acceptee', final_score = 4
     where analysis_id = '30000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'le commercial ne décide pas de sa note');
select pg_temp.logout();

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select throws_ok(
  $$ update public.call_analysis_scores set rep_score = 0 where analysis_id = '30000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'le manager ne réécrit pas le regard du commercial');
select lives_ok(
  $$ update public.call_analysis_scores set decision = 'acceptee', final_score = 3
     where analysis_id = '30000000-0000-0000-0000-000000000001' $$,
  'le manager décide de la note');
update public.call_analyses set status = 'validee' where id = '30000000-0000-0000-0000-000000000001';
select pg_temp.logout();

select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
select throws_ok(
  $$ update public.call_analyses set rep_comment = 'Après coup' where id = '30000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'plus de modification après la validation');
select pg_temp.logout();

select * from finish();
rollback;
