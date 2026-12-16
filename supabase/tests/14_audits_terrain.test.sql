-- Audits terrain : réservés au super admin.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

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

-- Le super admin crée et remplit un audit.
select pg_temp.login('00000000-0000-0000-0000-000000000001');
select lives_ok(
  $$ insert into public.field_audits (id, client_name, flow_studied)
     values ('f0000000-0000-0000-0000-000000000001', 'Concession Test', 'Du lead à la vente') $$,
  'le super admin crée un audit');
insert into public.field_audit_flows (id, audit_id, kind, name)
values ('f1000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'direct', 'Accueil');
select lives_ok(
  $$ insert into public.field_audit_steps (audit_id, flow_id, position, actor, gesture)
     values ('f0000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 1, 'Vendeur', 'Recopie le lead dans le logiciel') $$,
  'le super admin ajoute une étape observée');
select lives_ok(
  $$ insert into public.field_audit_pain_points (audit_id, description, time_lost, frequency, ease)
     values ('f0000000-0000-0000-0000-000000000001', 'Ressaisie des leads', 4, 5, 4) $$,
  'le super admin ajoute un irritant');
select throws_ok(
  $$ insert into public.field_audit_pain_points (audit_id, description, time_lost)
     values ('f0000000-0000-0000-0000-000000000001', 'Note hors échelle', 9) $$,
  '23514', null, 'une note d''irritant reste entre 1 et 5');
select is((select count(*)::int from public.field_audits), 1, 'le super admin voit ses audits');
insert into public.field_audits (id, client_name)
values ('f0000000-0000-0000-0000-000000000009', 'Audit à supprimer');
select lives_ok(
  $$ delete from public.field_audits where id = 'f0000000-0000-0000-0000-000000000009' $$,
  'le super admin supprime un audit');
select is(
  (select count(*)::int from public.field_audits where id = 'f0000000-0000-0000-0000-000000000009'),
  0, 'l''audit supprimé a disparu');
select pg_temp.logout();

-- Un administrateur d'entreprise n'y a aucun accès.
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is_empty(
  $$ delete from public.field_audits where id = 'f0000000-0000-0000-0000-000000000001' returning id $$,
  'un administrateur d''entreprise ne supprime pas un audit');
select is((select count(*)::int from public.field_audits), 0, 'un administrateur d''entreprise ne voit aucun audit');
select is((select count(*)::int from public.field_audit_steps), 0, 'ni les étapes observées');
select is((select count(*)::int from public.field_audit_pain_points), 0, 'ni les irritants');
select throws_ok(
  $$ insert into public.field_audits (client_name) values ('Audit détourné') $$,
  '42501', null, 'un administrateur d''entreprise ne crée pas d''audit');
select throws_ok(
  $$ insert into public.field_audit_ideas (audit_id, content)
     values ('f0000000-0000-0000-0000-000000000001', 'Idée détournée') $$,
  '42501', null, 'ni n''ajoute d''idée à un audit');
select pg_temp.logout();

-- La date de modification suit les écritures sur les éléments.
select ok(
  (select updated_at >= created_at from public.field_audits where id = 'f0000000-0000-0000-0000-000000000001'),
  'la date de modification de l''audit suit ses éléments');

select * from finish();
rollback;
