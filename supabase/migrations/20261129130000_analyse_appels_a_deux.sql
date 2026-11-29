-- Analyse d'appels « à deux » (DECISIONS.md, 29 novembre 2026) : le bilan de l'IA est un point
-- de départ de discussion entre le manager et le commercial.
-- - Le commercial peut envoyer ses propres appels (son manager est prévenu).
-- - Il voit tout le bilan dès qu'il est prêt (y compris les notes proposées et le texte de son appel).
-- - Il donne son regard sur chaque note et sur l'appel ; le manager décide et valide au débrief.

alter table public.call_analyses
  add column rep_comment text check (rep_comment is null or length(rep_comment) <= 2000),
  -- L'action du plan de progrès créée au débrief sur l'axe prioritaire.
  add column action_id uuid references public.actions (id) on delete set null;

alter table public.actions drop constraint actions_source_check;
alter table public.actions add constraint actions_source_check
  check (source in ('coaching', 'evaluation', 'manuelle', 'analyse_appel'));

alter table public.call_analysis_scores
  add column rep_score smallint check (rep_score between 0 and 4),
  add column rep_comment text check (rep_comment is null or length(rep_comment) <= 500);

grant update (rep_comment, action_id) on public.call_analyses to authenticated;
grant update (rep_score, rep_comment) on public.call_analysis_scores to authenticated;

-- Le commercial voit ses analyses dès l'envoi.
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
      and (public.can_manage_member(a.subject_membership_id) or public.is_my_membership(a.subject_membership_id))
  );
$$;

drop policy call_analyses_select on public.call_analyses;
create policy call_analyses_select on public.call_analyses for select to authenticated
  using (
    public.can_manage_member(subject_membership_id) or public.is_my_membership(subject_membership_id)
  );

drop policy call_analyses_insert on public.call_analyses;
create policy call_analyses_insert on public.call_analyses for insert to authenticated
  with check (
    author_user_id = (select auth.uid())
    and status = 'envoi'
    and (public.can_manage_member(subject_membership_id) or public.is_my_membership(subject_membership_id))
    and exists (
      select 1 from public.organizations o where o.id = organization_id and o.ai_plan = 'pack_ia'
    )
  );

drop policy call_analyses_update on public.call_analyses;
create policy call_analyses_update on public.call_analyses for update to authenticated
  using (public.can_manage_member(subject_membership_id) or public.is_my_membership(subject_membership_id))
  with check (public.can_manage_member(subject_membership_id) or public.is_my_membership(subject_membership_id));

-- Le commercial supprime un envoi raté qu'il a fait lui-même ; le manager, toute analyse non validée.
drop policy call_analyses_delete on public.call_analyses;
create policy call_analyses_delete on public.call_analyses for delete to authenticated
  using (
    status <> 'validee'
    and (
      public.can_manage_member(subject_membership_id)
      or (public.is_my_membership(subject_membership_id) and author_user_id = (select auth.uid()))
    )
  );

drop policy call_analysis_transcripts_select on public.call_analysis_transcripts;
create policy call_analysis_transcripts_select on public.call_analysis_transcripts
  for select to authenticated using (public.can_view_call_analysis(analysis_id));

drop policy call_analysis_scores_update on public.call_analysis_scores;
create policy call_analysis_scores_update on public.call_analysis_scores
  for update to authenticated
  using (public.can_view_call_analysis(analysis_id))
  with check (public.can_view_call_analysis(analysis_id));

-- Qui change quoi : le commercial son regard, le manager la décision et la validation.
create or replace function public.guard_call_analysis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  coach boolean;
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  coach := public.can_manage_member(old.subject_membership_id);

  if old.status = 'validee' and new.status is distinct from old.status then
    raise exception 'Un bilan validé ne change plus de statut' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if not (
      (old.status = 'envoi' and new.status = 'en_cours')
      or (old.status = 'echec' and new.status = 'en_cours')
      or (old.status = 'a_valider' and new.status = 'validee' and coach)
    ) then
      raise exception 'Changement de statut non autorisé' using errcode = '42501';
    end if;
    if new.status = 'validee' then
      new.validated_at := now();
    end if;
  end if;

  if new.rep_comment is distinct from old.rep_comment then
    if not public.is_my_membership(old.subject_membership_id) or old.status not in ('a_valider') then
      raise exception 'Seul le commercial donne son regard, avant la validation' using errcode = '42501';
    end if;
  end if;
  if (new.action_id is distinct from old.action_id or new.evaluation_id is distinct from old.evaluation_id)
     and not coach then
    raise exception 'Réservé au manager' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.guard_call_analysis_score()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  analysis public.call_analyses;
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  select * into analysis from public.call_analyses a where a.id = new.analysis_id;
  if analysis.status <> 'a_valider' then
    raise exception 'Les notes se décident tant que le bilan est à débriefer' using errcode = '42501';
  end if;
  if (new.decision is distinct from old.decision or new.final_score is distinct from old.final_score)
     and not public.can_manage_member(analysis.subject_membership_id) then
    raise exception 'La décision revient au manager' using errcode = '42501';
  end if;
  if (new.rep_score is distinct from old.rep_score or new.rep_comment is distinct from old.rep_comment)
     and not public.is_my_membership(analysis.subject_membership_id) then
    raise exception 'Seul le commercial donne son regard' using errcode = '42501';
  end if;
  return new;
end;
$$;
