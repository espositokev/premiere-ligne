-- 1) Dojos « sujet d'actualité » : un Dojo peut porter sur une nouveauté ou une consigne
--    de l'entreprise, sans sous-compétence de la matrice (DECISIONS.md, 24 novembre 2026).
--    Le manager écrit « ce qu'il faut savoir » : c'est la seule source pour l'IA.

alter table public.dojos alter column skill_id drop not null;
alter table public.dojos
  add column kind text not null default 'competence' check (kind in ('competence', 'actualite')),
  add column brief text check (brief is null or length(brief) <= 4000),
  add constraint dojos_kind_skill check (kind = 'actualite' or skill_id is not null);

grant update (brief) on public.dojos to authenticated;

-- 2) Consignes IA : la méthode et le Dojo modèle suivis par la génération, modifiables par
--    le super admin. Chaque enregistrement crée une version ; la plus récente s'applique.

create table public.ai_instruction_versions (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'dojo' check (kind in ('dojo')),
  method text not null check (length(trim(method)) between 50 and 20000),
  example_library_dojo_id uuid references public.library_dojos (id) on delete set null,
  note text check (note is null or length(note) <= 200),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index ai_instruction_versions_kind_created on public.ai_instruction_versions (kind, created_at desc);

alter table public.ai_instruction_versions enable row level security;
grant select, insert on public.ai_instruction_versions to authenticated;
grant all on public.ai_instruction_versions to service_role;

create policy ai_instruction_versions_select on public.ai_instruction_versions
  for select to authenticated using (public.is_super_admin());
create policy ai_instruction_versions_insert on public.ai_instruction_versions
  for insert to authenticated
  with check (public.is_super_admin() and created_by = (select auth.uid()));
-- Pas de modification ni de suppression : l'historique permet de revenir en arrière.
