-- Dojos d'actualité et consignes IA.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'super@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'manager.a@test.local');
insert into public.profiles (id, email, first_name, last_name, is_super_admin) values
  ('00000000-0000-0000-0000-000000000001', 'super@test.local', 'Super', 'Admin', true),
  ('00000000-0000-0000-0000-0000000000a2', 'manager.a@test.local', 'Julien', 'Petit', false);
insert into public.organizations (id, name, slug) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Entreprise A', 'entreprise-a');
insert into public.memberships (organization_id, user_id, role) values
  ('aaaaaaaa-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a2', 'manager');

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

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select lives_ok(
  $$ insert into public.dojos (organization_id, kind, title, brief, content, created_by)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'actualite', 'Frais de formalités',
             'Les frais ne sont plus obligatoires.', '{}'::jsonb, '00000000-0000-0000-0000-0000000000a2') $$,
  'un manager crée un Dojo d''actualité sans sous-compétence');
select throws_ok(
  $$ insert into public.dojos (organization_id, kind, title, content, created_by)
     values ('aaaaaaaa-0000-0000-0000-000000000000', 'competence', 'Sans compétence', '{}'::jsonb,
             '00000000-0000-0000-0000-0000000000a2') $$,
  '23514', null, 'un Dojo de compétence garde sa sous-compétence obligatoire');
select is((select count(*)::int from public.ai_instruction_versions), 0, 'un manager ne lit pas les consignes IA');
select throws_ok(
  $$ insert into public.ai_instruction_versions (method) values (repeat('Consigne détournée. ', 5)) $$,
  '42501', null, 'un manager ne modifie pas les consignes IA');
select pg_temp.logout();

select pg_temp.login('00000000-0000-0000-0000-000000000001');
select lives_ok(
  $$ insert into public.ai_instruction_versions (method, note) values (repeat('Méthode Première Ligne. ', 5), 'Premier essai') $$,
  'le super admin enregistre une version des consignes');
select is((select count(*)::int from public.ai_instruction_versions), 1, 'le super admin voit l''historique');
delete from public.ai_instruction_versions;
select is((select count(*)::int from public.ai_instruction_versions), 1, 'l''historique des consignes ne s''efface pas');
select pg_temp.logout();

select * from finish();
rollback;
