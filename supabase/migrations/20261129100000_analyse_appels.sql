-- Analyse d'appels (Pack IA, DECISIONS.md du 24 novembre 2026).
-- Le manager envoie l'audio d'un appel d'un commercial, après avoir confirmé que le client
-- a été informé de l'enregistrement. Le serveur transcrit, analyse selon la matrice et propose
-- un bilan : 3 points forts, 3 axes de travail, des notes que le manager valide.
-- L'IA ne fait que proposer ; rien n'entre dans la matrice sans validation humaine.

create table public.call_analyses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  subject_membership_id uuid not null,
  author_user_id uuid default auth.uid() references public.profiles (id) on delete set null,
  title text check (title is null or length(title) <= 140),
  call_date date not null,
  consent_confirmed boolean not null check (consent_confirmed),
  -- envoi : en attente du fichier ; en_cours : transcription et analyse ;
  -- a_valider : bilan prêt ; validee : notes validées ; echec : à recommencer.
  status text not null default 'envoi'
    check (status in ('envoi', 'en_cours', 'a_valider', 'validee', 'echec')),
  error text check (error is null or length(error) <= 500),
  audio_path text,
  audio_deleted_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds between 0 and 7200),
  summary text check (summary is null or length(summary) <= 2000),
  -- [{ skill_id, title, evidence }] et [{ skill_id, title, why, advice, dojo_id }]
  strengths jsonb not null default '[]'::jsonb,
  improvements jsonb not null default '[]'::jsonb,
  evaluation_id uuid,
  analyzed_at timestamptz,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (subject_membership_id, organization_id) references public.memberships (id, organization_id),
  foreign key (evaluation_id, organization_id) references public.evaluations (id, organization_id),
  constraint call_analyses_validated check ((status = 'validee') = (validated_at is not null))
);
create index call_analyses_subject_idx on public.call_analyses (subject_membership_id, created_at desc);
create index call_analyses_org_idx on public.call_analyses (organization_id);

-- Le texte complet de l'appel : réservé au manager et au responsable, jamais au commercial.
create table public.call_analysis_transcripts (
  analysis_id uuid primary key,
  organization_id uuid not null,
  transcript text not null check (length(transcript) <= 200000),
  foreign key (analysis_id, organization_id) references public.call_analyses (id, organization_id) on delete cascade
);

-- Notes proposées par l'IA, puis acceptées, corrigées ou écartées par le manager.
create table public.call_analysis_scores (
  analysis_id uuid not null,
  skill_id uuid not null,
  organization_id uuid not null,
  proposed_score smallint not null check (proposed_score between 0 and 4),
  justification text check (justification is null or length(justification) <= 1000),
  decision text not null default 'proposee' check (decision in ('proposee', 'acceptee', 'ecartee')),
  final_score smallint check (final_score between 0 and 4),
  primary key (analysis_id, skill_id),
  foreign key (analysis_id, organization_id) references public.call_analyses (id, organization_id) on delete cascade,
  foreign key (skill_id, organization_id) references public.skills (id, organization_id),
  constraint call_analysis_scores_final check ((decision = 'acceptee') = (final_score is not null))
);

-- Lecture : le manager du commercial et le responsable ; le commercial voit son bilan validé.
create or replace function public.can_view_call_analysis(analysis uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.call_analyses a
    where a.id = analysis
      and (
        public.can_manage_member(a.subject_membership_id)
        or (a.status = 'validee' and public.is_my_membership(a.subject_membership_id))
      )
  );
$$;

create or replace function public.can_edit_call_analysis(analysis uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.call_analyses a
    where a.id = analysis and public.can_manage_member(a.subject_membership_id)
  );
$$;

alter table public.call_analyses enable row level security;
alter table public.call_analysis_transcripts enable row level security;
alter table public.call_analysis_scores enable row level security;

revoke all on public.call_analyses, public.call_analysis_transcripts, public.call_analysis_scores
  from anon, authenticated;
grant select, insert, delete on public.call_analyses to authenticated;
grant update (status, improvements, evaluation_id) on public.call_analyses to authenticated;
grant select on public.call_analysis_transcripts to authenticated;
grant select on public.call_analysis_scores to authenticated;
grant update (decision, final_score) on public.call_analysis_scores to authenticated;
grant all on public.call_analyses, public.call_analysis_transcripts, public.call_analysis_scores
  to service_role;

-- Ligne lue par sa propre valeur (INSERT … RETURNING, voir DECISIONS.md).
create policy call_analyses_select on public.call_analyses for select to authenticated
  using (
    public.can_manage_member(subject_membership_id)
    or (status = 'validee' and public.is_my_membership(subject_membership_id))
  );
create policy call_analyses_insert on public.call_analyses for insert to authenticated
  with check (
    author_user_id = (select auth.uid())
    and status = 'envoi'
    and public.can_manage_member(subject_membership_id)
    and exists (
      select 1 from public.organizations o where o.id = organization_id and o.ai_plan = 'pack_ia'
    )
  );
create policy call_analyses_update on public.call_analyses for update to authenticated
  using (public.can_manage_member(subject_membership_id))
  with check (public.can_manage_member(subject_membership_id));
create policy call_analyses_delete on public.call_analyses for delete to authenticated
  using (public.can_manage_member(subject_membership_id) and status <> 'validee');

create policy call_analysis_transcripts_select on public.call_analysis_transcripts
  for select to authenticated using (public.can_edit_call_analysis(analysis_id));

create policy call_analysis_scores_select on public.call_analysis_scores
  for select to authenticated using (public.can_view_call_analysis(analysis_id));
create policy call_analysis_scores_update on public.call_analysis_scores
  for update to authenticated
  using (public.can_edit_call_analysis(analysis_id))
  with check (public.can_edit_call_analysis(analysis_id));

-- Règles d'évolution, côté utilisateur (le serveur, avec sa clé, écrit le résultat de l'analyse).
create or replace function public.guard_call_analysis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if old.status = 'validee' and new.status is distinct from old.status then
    raise exception 'Un bilan validé ne change plus de statut' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if not (
      (old.status = 'envoi' and new.status = 'en_cours')
      or (old.status = 'a_valider' and new.status = 'validee')
      or (old.status = 'echec' and new.status = 'en_cours')
    ) then
      raise exception 'Changement de statut non autorisé' using errcode = '42501';
    end if;
    if new.status = 'validee' then
      new.validated_at := now();
    end if;
  end if;
  return new;
end;
$$;
create trigger guard_call_analysis before update on public.call_analyses
  for each row execute function public.guard_call_analysis();

create or replace function public.guard_call_analysis_score()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if exists (
    select 1 from public.call_analyses a where a.id = new.analysis_id and a.status <> 'a_valider'
  ) then
    raise exception 'Les notes se décident tant que le bilan est à valider' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger guard_call_analysis_score before update on public.call_analysis_scores
  for each row execute function public.guard_call_analysis_score();

-- Une sous-compétence citée par une analyse ne se supprime pas (on la désactive).
create or replace function public.is_skill_used(skill uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.evaluation_scores where skill_id = skill)
      or exists (select 1 from public.coaching_skills where skill_id = skill)
      or exists (select 1 from public.coaching_request_skills where skill_id = skill)
      or exists (select 1 from public.coaching_observations where skill_id = skill)
      or exists (select 1 from public.actions where skill_id = skill)
      or exists (select 1 from public.call_analysis_scores where skill_id = skill);
$$;

-- Espace de stockage privé des fichiers audio : aucun accès direct depuis le navigateur,
-- seulement des liens d'envoi signés créés par le serveur après contrôle des droits.
do $$
begin
  -- Sans le service de stockage (certains tests locaux), l'application crée l'espace à la demande.
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'appels', 'appels', false, 104857600,
      array['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/wav', 'audio/x-wav',
            'audio/webm', 'audio/ogg', 'audio/aac', 'audio/3gpp', 'video/mp4']
    )
    on conflict (id) do nothing;
  end if;
end;
$$;
