-- Audits terrain, flux (parcours, direct, journée) : valeurs contrôlées, accès réservé au super admin.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'super@test.local'),
  ('00000000-0000-0000-0000-0000000000a1', 'admin.a@test.local');
insert into public.profiles (id, email, first_name, last_name, is_super_admin) values
  ('00000000-0000-0000-0000-000000000001', 'super@test.local', 'Super', 'Admin', true),
  ('00000000-0000-0000-0000-0000000000a1', 'admin.a@test.local', 'Claire', 'Martin', false);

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

select pg_temp.login('00000000-0000-0000-0000-000000000001');
insert into public.field_audits (id, client_name)
values ('f0000000-0000-0000-0000-000000000001', 'Garage Test');
select lives_ok(
  $$ insert into public.field_audit_flows (id, audit_id, kind, name) values
     ('f1000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'direct', 'Accueil'),
     ('f1000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'parcours', 'Commande'),
     ('f1000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000001', 'journee', 'Prospection') $$,
  'le super admin crée trois flux, un par méthode');
select throws_ok(
  $$ insert into public.field_audit_flows (audit_id, kind, name)
     values ('f0000000-0000-0000-0000-000000000001', 'autre', 'X') $$,
  '23514', null, 'une méthode inconnue est refusée');
select lives_ok(
  $$ insert into public.field_audit_steps (id, audit_id, flow_id, position, captured_at, quick_note, tags)
     values ('5e000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
             'f1000000-0000-0000-0000-000000000001', 1,
             now(), 'Recopie la fiche', array['ressaisie', 'irritant']) $$,
  'le super admin note une étape sur le terrain');
select throws_ok(
  $$ update public.field_audit_steps set tags = array['inconnue']
     where id = '5e000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une étiquette inconnue est refusée');
select lives_ok(
  $$ update public.field_audit_steps set validated_at = now(), voice_transcript = 'Il appelle le magasin'
     where id = '5e000000-0000-0000-0000-000000000001' $$,
  'le super admin valide une étape et garde la transcription');
select lives_ok(
  $$ insert into public.field_audit_stages (id, audit_id, flow_id, position, name, volume, lost, delay_days, source)
     values ('57000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
             'f1000000-0000-0000-0000-000000000002', 1,
             'Demande de devis', 120, 18, 1, 'donnees') $$,
  'le super admin ajoute une étape du parcours');
select throws_ok(
  $$ insert into public.field_audit_samples (audit_id, flow_id, activity)
     values ('f0000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000003', 'sieste') $$,
  '23514', null, 'une activité de relevé inconnue est refusée');
select pg_temp.logout();

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is(
  (select count(*)::int from public.field_audit_stages),
  0, 'un autre utilisateur ne voit pas le parcours');
select is(
  (select count(*)::int from public.field_audit_flows),
  0, 'un autre utilisateur ne voit pas les flux');
select throws_ok(
  $$ insert into public.field_audit_samples (audit_id, flow_id, activity)
     values ('f0000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000003', 'pause') $$,
  '42501', null, 'un autre utilisateur ne peut pas ajouter de relevé');
select is(
  (select count(*)::int from public.field_audit_steps),
  0, 'un autre utilisateur ne voit pas les notes de terrain');
select is_empty(
  $$ update public.field_audit_steps set quick_note = 'piraté' returning id $$,
  'un autre utilisateur ne peut pas modifier une note de terrain');
select pg_temp.logout();

select * from finish();
rollback;
