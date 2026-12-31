-- CRM : réservé au super admin, et rien d'orphelin après une suppression.
begin;
create extension if not exists pgtap with schema extensions;

select plan(35);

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

insert into public.crm_companies (id, name) values ('91000000-0000-0000-0000-000000000001', 'Garage Test');
insert into public.crm_scripts (portfolio, content) values ('sites', '### Appel');
insert into public.crm_deals (id, company_id, portfolio, stage) values
  ('92000000-0000-0000-0000-000000000001', '91000000-0000-0000-0000-000000000001', 'ia', 'audit');
insert into public.crm_events (deal_id, kind, content) values ('92000000-0000-0000-0000-000000000001', 'note', 'Note');
insert into public.crm_tasks (deal_id, title, due_on) values ('92000000-0000-0000-0000-000000000001', 'Tâche', '2027-02-01');
insert into public.crm_options (deal_id, title, price) values ('92000000-0000-0000-0000-000000000001', 'Piste', 100);
insert into public.crm_quotes (deal_id, label, amount, sent_on) values ('92000000-0000-0000-0000-000000000001', 'Devis', 100, '2027-02-01');
insert into public.field_audits (id, client_name, deal_id) values
  ('93000000-0000-0000-0000-000000000001', 'Garage Test', '92000000-0000-0000-0000-000000000001');

-- RLS active partout.
select is((select count(*)::int from pg_tables where schemaname = 'public' and tablename like 'crm\_%' and rowsecurity), 7,
  'la RLS est active sur les sept tables du CRM');

-- Un visiteur n'a aucun accès.
set local role anon;
select throws_ok('select * from public.' || t, '42501', null, 'visiteur : ' || t)
from unnest(array['crm_companies','crm_deals','crm_events','crm_tasks','crm_options','crm_quotes']) as t;
reset role;

-- Un responsable d'entreprise cliente ne voit ni ne modifie rien.
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is_empty('select 1 from public.' || t, 'responsable : ne voit pas ' || t)
from unnest(array['crm_companies','crm_deals','crm_events','crm_tasks','crm_options','crm_quotes']) as t;
select is_empty('update public.' || t || ' set created_at = now() returning 1', 'responsable : ne modifie pas ' || t)
from unnest(array['crm_companies','crm_deals','crm_events','crm_tasks','crm_options','crm_quotes']) as t;
select is_empty('delete from public.' || t || ' returning 1', 'responsable : ne supprime pas ' || t)
from unnest(array['crm_companies','crm_deals','crm_events','crm_tasks','crm_options','crm_quotes']) as t;
select is_empty('select 1 from public.crm_scripts', 'responsable : ne voit pas le script de vente');
select is_empty('update public.crm_scripts set content = ''x'' returning 1', 'responsable : ne modifie pas le script');
select throws_ok($$ insert into public.crm_scripts (portfolio, content) values ('ia', 'x') $$, '42501', null, 'responsable : n''ajoute pas de script');
select throws_ok($$ insert into public.crm_companies (name) values ('X') $$, '42501', null, 'responsable : n''ajoute pas d''entreprise');
select pg_temp.logout();

-- Le super admin travaille normalement.
select pg_temp.login('00000000-0000-0000-0000-000000000001');
select is((select content from public.crm_scripts where portfolio = 'sites'), '### Appel', 'le super admin lit le script');
select is((select count(*)::int from public.crm_deals), 1, 'le super admin voit les dossiers');
select lives_ok(
  $$ insert into public.crm_deals (company_id, portfolio, stage) values ('91000000-0000-0000-0000-000000000001', 'formation', 'a_appeler') $$,
  'une entreprise peut être suivie dans deux activités');
select throws_ok(
  $$ insert into public.crm_deals (company_id, portfolio, stage) values ('91000000-0000-0000-0000-000000000001', 'ia', 'a_appeler') $$,
  '23505', null, 'mais une seule fois par activité');
delete from public.crm_companies where id = '91000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.crm_deals) + (select count(*)::int from public.crm_events)
    + (select count(*)::int from public.crm_tasks) + (select count(*)::int from public.crm_quotes),
  0, 'supprimer l''entreprise efface tout son suivi');
select is(
  (select count(*)::int from public.field_audits where id = '93000000-0000-0000-0000-000000000001' and deal_id is null),
  1, 'l''audit terrain est conservé, sans fiche');
select pg_temp.logout();

select * from finish();
rollback;
