-- Audits terrain : plusieurs flux par audit (16 décembre 2026).
-- Un audit = un client. Dedans, des flux, chacun analysé avec une méthode :
-- parcours sur plusieurs jours, observation en direct (frise) ou journée entière (relevés).
-- Les irritants et les idées repérés dans les flux remontent dans la synthèse ; on peut les
-- ajouter ou les écarter (« ignorés »), et toujours en ajouter à la main.

create table public.field_audit_flows (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.field_audits (id) on delete cascade,
  kind text not null check (kind in ('parcours', 'direct', 'journee')),
  name text not null check (length(name) between 1 and 120),
  position integer not null default 0,
  -- Observation en direct qui sert de « zoom » sur une étape d'un parcours.
  stage_id uuid references public.field_audit_stages (id) on delete set null,
  volume_period text not null default 'mois' check (volume_period in ('jour', 'semaine', 'mois')),
  sample_interval_minutes integer not null default 15
    check (sample_interval_minutes between 5 and 60),
  created_at timestamptz not null default now()
);
create index field_audit_flows_audit_idx on public.field_audit_flows (audit_id, position);
create unique index field_audit_flows_stage_idx on public.field_audit_flows (stage_id)
  where stage_id is not null;

alter table public.field_audit_steps
  add column flow_id uuid references public.field_audit_flows (id) on delete cascade;
alter table public.field_audit_stages
  add column flow_id uuid references public.field_audit_flows (id) on delete cascade;
alter table public.field_audit_samples
  add column flow_id uuid references public.field_audit_flows (id) on delete cascade;

-- Reprise de l'existant : un flux par méthode déjà utilisée dans chaque audit.
insert into public.field_audit_flows (audit_id, kind, name, position, volume_period)
select a.id, 'parcours', 'Parcours', 1, a.volume_period
from public.field_audits a
where exists (select 1 from public.field_audit_stages s where s.audit_id = a.id);

update public.field_audit_stages s
set flow_id = f.id
from public.field_audit_flows f
where f.audit_id = s.audit_id and f.kind = 'parcours' and s.flow_id is null;

insert into public.field_audit_flows (audit_id, kind, name, position, stage_id)
select st.audit_id, 'direct', st.name, 10 + st.position, st.id
from public.field_audit_stages st
where exists (select 1 from public.field_audit_steps x where x.stage_id = st.id);

update public.field_audit_steps x
set flow_id = f.id
from public.field_audit_flows f
where f.stage_id = x.stage_id and x.flow_id is null;

insert into public.field_audit_flows (audit_id, kind, name, position)
select a.id, 'direct', coalesce(nullif(trim(a.flow_studied), ''), 'Observation'), 2
from public.field_audits a
where exists (
  select 1 from public.field_audit_steps x where x.audit_id = a.id and x.flow_id is null
);

update public.field_audit_steps x
set flow_id = f.id
from public.field_audit_flows f
where f.audit_id = x.audit_id and f.kind = 'direct' and f.stage_id is null and x.flow_id is null;

insert into public.field_audit_flows (audit_id, kind, name, position, sample_interval_minutes)
select a.id, 'journee', 'Journée', 3, a.sample_interval_minutes
from public.field_audits a
where exists (select 1 from public.field_audit_samples s where s.audit_id = a.id);

update public.field_audit_samples s
set flow_id = f.id
from public.field_audit_flows f
where f.audit_id = s.audit_id and f.kind = 'journee' and s.flow_id is null;

alter table public.field_audit_steps alter column flow_id set not null;
alter table public.field_audit_stages alter column flow_id set not null;
alter table public.field_audit_samples alter column flow_id set not null;
create index field_audit_steps_flow_idx on public.field_audit_steps (flow_id, position);
create index field_audit_stages_flow_idx on public.field_audit_stages (flow_id, position);
create index field_audit_samples_flow_idx on public.field_audit_samples (flow_id, sampled_at);

-- Irritants et idées : d'où ils viennent, et ceux qu'on a écartés.
alter table public.field_audit_pain_points
  add column origin_ref text check (origin_ref is null or length(origin_ref) <= 200),
  add column dismissed boolean not null default false;
alter table public.field_audit_ideas
  add column origin_ref text check (origin_ref is null or length(origin_ref) <= 200),
  add column dismissed boolean not null default false;
create unique index field_audit_pain_points_origin_idx
  on public.field_audit_pain_points (audit_id, origin_ref) where origin_ref is not null;
create unique index field_audit_ideas_origin_idx
  on public.field_audit_ideas (audit_id, origin_ref) where origin_ref is not null;

create trigger field_audit_flows_touch after insert or update or delete on public.field_audit_flows
  for each row execute function public.touch_field_audit();

alter table public.field_audit_flows enable row level security;
revoke all on public.field_audit_flows from anon;
grant select, insert, update, delete on public.field_audit_flows to authenticated;
grant all on public.field_audit_flows to service_role;
create policy field_audit_flows_all on public.field_audit_flows for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
