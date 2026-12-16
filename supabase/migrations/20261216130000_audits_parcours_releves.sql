-- Audits terrain : vue parcours (flux longs) et relevés de journée (16 décembre 2026).
-- Parcours : les grandes étapes d'un flux sur la durée, avec volumes, pertes, délais et source.
-- Relevés : toutes les N minutes, ce que fait la personne observée, pour la répartition d'une journée.
-- Irritants : rangés dans un des trois leviers (temps, volume, transformation).

alter table public.field_audits
  add column volume_period text not null default 'mois'
    check (volume_period in ('jour', 'semaine', 'mois')),
  add column sample_interval_minutes integer not null default 15
    check (sample_interval_minutes between 5 and 60);

create table public.field_audit_stages (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.field_audits (id) on delete cascade,
  position integer not null,
  name text not null check (length(name) between 1 and 120),
  volume numeric(12, 2) check (volume is null or volume >= 0),
  lost numeric(12, 2) check (lost is null or lost >= 0),
  delay_days numeric(8, 2) check (delay_days is null or delay_days >= 0),
  source text check (source is null or source in ('observe', 'entretien', 'donnees')),
  notes text check (notes is null or length(notes) <= 2000),
  is_bottleneck boolean not null default false,
  created_at timestamptz not null default now()
);
create index field_audit_stages_audit_idx on public.field_audit_stages (audit_id, position);

create table public.field_audit_samples (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.field_audits (id) on delete cascade,
  sampled_at timestamptz not null default now(),
  activity text not null
    check (activity in ('appel_utile', 'ressaisie', 'recherche', 'attente', 'admin', 'pause')),
  note text check (note is null or length(note) <= 300),
  created_at timestamptz not null default now()
);
create index field_audit_samples_audit_idx on public.field_audit_samples (audit_id, sampled_at);

-- Une observation en direct peut être un « zoom » sur une étape du parcours.
alter table public.field_audit_steps
  add column stage_id uuid references public.field_audit_stages (id) on delete set null;
create index field_audit_steps_stage_idx on public.field_audit_steps (stage_id);

alter table public.field_audit_pain_points
  add column lever text check (lever is null or lever in ('temps', 'volume', 'transformation'));

create trigger field_audit_stages_touch after insert or update or delete on public.field_audit_stages
  for each row execute function public.touch_field_audit();
create trigger field_audit_samples_touch after insert or update or delete on public.field_audit_samples
  for each row execute function public.touch_field_audit();

-- Droits : le super admin seul, comme le reste des audits.
alter table public.field_audit_stages enable row level security;
alter table public.field_audit_samples enable row level security;
revoke all on public.field_audit_stages, public.field_audit_samples from anon;
grant select, insert, update, delete on public.field_audit_stages, public.field_audit_samples
  to authenticated;
grant all on public.field_audit_stages, public.field_audit_samples to service_role;
create policy field_audit_stages_all on public.field_audit_stages for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
create policy field_audit_samples_all on public.field_audit_samples for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
