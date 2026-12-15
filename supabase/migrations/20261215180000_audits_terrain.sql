-- Étape 10 — Audits terrain (DECISIONS.md, 15 décembre 2026).
-- Outil de travail du super admin pour l'offre « Solutions IA sur mesure » : il suit la trame
-- d'observation pendant la journée d'audit chez un client, puis génère un dossier pour Claude.
-- Ces données ne concernent aucune entreprise de l'application : seul le super admin y accède.

create table public.field_audits (
  id uuid primary key default gen_random_uuid(),
  client_name text not null check (length(trim(client_name)) between 1 and 120),
  sector text check (sector is null or length(sector) <= 120),
  headcount text check (headcount is null or length(headcount) <= 60),
  flow_studied text check (flow_studied is null or length(flow_studied) <= 300),
  contacts text check (contacts is null or length(contacts) <= 2000),
  context_notes text check (context_notes is null or length(context_notes) <= 4000),
  audit_date date,
  status text not null default 'en_cours' check (status in ('en_cours', 'termine', 'archive')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index field_audits_status_date on public.field_audits (status, audit_date desc nulls last);

-- Une ligne par étape observée du flux, dans l'ordre (les 8 points de la trame).
create table public.field_audit_steps (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.field_audits (id) on delete cascade,
  position integer not null default 0,
  actor text check (actor is null or length(actor) <= 120),
  gesture text check (gesture is null or length(gesture) <= 2000),
  tool text check (tool is null or length(tool) <= 200),
  data_in_out text check (data_in_out is null or length(data_in_out) <= 2000),
  duration text check (duration is null or length(duration) <= 60),
  frequency text check (frequency is null or length(frequency) <= 60),
  pain_points text check (pain_points is null or length(pain_points) <= 2000),
  workarounds text check (workarounds is null or length(workarounds) <= 2000),
  created_at timestamptz not null default now()
);
create index field_audit_steps_audit on public.field_audit_steps (audit_id, position);

-- Inventaire des outils et des données : c'est ce qui rend une solution faisable ou non.
create table public.field_audit_tools (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.field_audits (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  used_by text check (used_by is null or length(used_by) <= 200),
  data_held text check (data_held is null or length(data_held) <= 1000),
  export_possible text not null default 'a_verifier'
    check (export_possible in ('oui', 'non', 'a_verifier')),
  connection_possible text not null default 'a_verifier'
    check (connection_possible in ('oui', 'non', 'a_verifier')),
  notes text check (notes is null or length(notes) <= 1000),
  created_at timestamptz not null default now()
);
create index field_audit_tools_audit on public.field_audit_tools (audit_id, created_at);

-- Irritants notés de 1 à 5 : temps perdu, fréquence, facilité à résoudre.
create table public.field_audit_pain_points (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.field_audits (id) on delete cascade,
  description text not null check (length(trim(description)) between 1 and 1000),
  time_lost smallint not null default 3 check (time_lost between 1 and 5),
  frequency smallint not null default 3 check (frequency between 1 and 5),
  ease smallint not null default 3 check (ease between 1 and 5),
  created_at timestamptz not null default now()
);
create index field_audit_pain_points_audit on public.field_audit_pain_points (audit_id, created_at);

-- Idées de solutions, tenues à part des observations.
create table public.field_audit_ideas (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.field_audits (id) on delete cascade,
  content text not null check (length(trim(content)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index field_audit_ideas_audit on public.field_audit_ideas (audit_id, created_at);

-- Photos et fichiers, rangés dans l'espace privé « audits ». Une pièce peut être liée à une étape.
create table public.field_audit_files (
  id uuid primary key default gen_random_uuid(),
  audit_id uuid not null references public.field_audits (id) on delete cascade,
  step_id uuid references public.field_audit_steps (id) on delete set null,
  storage_path text not null unique check (length(storage_path) <= 300),
  file_name text not null check (length(file_name) between 1 and 200),
  mime_type text not null check (length(mime_type) <= 120),
  size_bytes integer not null check (size_bytes between 1 and 26214400),
  caption text check (caption is null or length(caption) <= 300),
  uploaded boolean not null default false,
  created_at timestamptz not null default now()
);
create index field_audit_files_audit on public.field_audit_files (audit_id, created_at);

-- Date de dernière modification de l'audit, mise à jour par toute écriture sur ses éléments.
create or replace function public.touch_field_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.field_audits set updated_at = now()
  where id = coalesce(new.audit_id, old.audit_id);
  return coalesce(new, old);
end;
$$;
revoke execute on function public.touch_field_audit() from public, anon, authenticated;

create or replace function public.touch_field_audit_self()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.touch_field_audit_self() from public, anon, authenticated;

create trigger field_audits_touch before update on public.field_audits
  for each row execute function public.touch_field_audit_self();
create trigger field_audit_steps_touch after insert or update or delete on public.field_audit_steps
  for each row execute function public.touch_field_audit();
create trigger field_audit_tools_touch after insert or update or delete on public.field_audit_tools
  for each row execute function public.touch_field_audit();
create trigger field_audit_pain_points_touch after insert or update or delete on public.field_audit_pain_points
  for each row execute function public.touch_field_audit();
create trigger field_audit_ideas_touch after insert or update or delete on public.field_audit_ideas
  for each row execute function public.touch_field_audit();
create trigger field_audit_files_touch after insert or update or delete on public.field_audit_files
  for each row execute function public.touch_field_audit();

-- Droits : le super admin seul, sur toutes les tables. Un audit ne se supprime pas (on l'archive) ;
-- ses éléments (étapes, outils, irritants, idées, pièces) se suppriment librement.
alter table public.field_audits enable row level security;
alter table public.field_audit_steps enable row level security;
alter table public.field_audit_tools enable row level security;
alter table public.field_audit_pain_points enable row level security;
alter table public.field_audit_ideas enable row level security;
alter table public.field_audit_files enable row level security;

-- Les droits par défaut du projet accordent tout : on retire explicitement la suppression.
revoke delete, truncate on public.field_audits from authenticated, anon;
revoke all on public.field_audits, public.field_audit_steps, public.field_audit_tools,
  public.field_audit_pain_points, public.field_audit_ideas, public.field_audit_files from anon;
grant select, insert, update on public.field_audits to authenticated;
grant select, insert, update, delete on public.field_audit_steps, public.field_audit_tools,
  public.field_audit_pain_points, public.field_audit_ideas, public.field_audit_files to authenticated;
grant all on public.field_audits, public.field_audit_steps, public.field_audit_tools,
  public.field_audit_pain_points, public.field_audit_ideas, public.field_audit_files to service_role;

create policy field_audits_select on public.field_audits
  for select to authenticated using (public.is_super_admin());
create policy field_audits_insert on public.field_audits
  for insert to authenticated with check (public.is_super_admin());
create policy field_audits_update on public.field_audits
  for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

do $$
declare
  t text;
begin
  foreach t in array array['field_audit_steps', 'field_audit_tools', 'field_audit_pain_points',
                           'field_audit_ideas', 'field_audit_files'] loop
    execute format(
      'create policy %1$s_all on public.%1$s for all to authenticated
         using (public.is_super_admin()) with check (public.is_super_admin())', t);
  end loop;
end;
$$;

-- Espace de stockage privé des photos et fichiers d'audit : aucun accès direct depuis le
-- navigateur, seulement des liens signés créés par le serveur après contrôle des droits.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'audits', 'audits', false, 26214400,
      array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf',
            'text/plain', 'text/csv',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'application/msword', 'application/vnd.ms-excel']
    )
    on conflict (id) do nothing;
  end if;
end;
$$;
