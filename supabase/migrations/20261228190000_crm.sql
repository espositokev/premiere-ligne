-- Étape 20 — CRM de Première Ligne (DECISIONS.md, 28 décembre 2026).
-- Une entreprise (ou une personne) est notée une seule fois ; elle a un dossier par activité
-- (« portefeuille »), avec ses propres étapes, relances et informations.
-- Outil interne du fondateur : tout est réservé au super admin.

create table public.crm_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  contact_name text check (contact_name is null or length(contact_name) <= 120),
  contact_role text check (contact_role is null or length(contact_role) <= 120),
  phone text check (phone is null or length(phone) <= 30),
  email text check (email is null or length(email) <= 254),
  city text check (city is null or length(city) <= 120),
  address text check (address is null or length(address) <= 300),
  sector text check (sector is null or length(sector) <= 120),
  headcount text check (headcount is null or length(headcount) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index crm_companies_name on public.crm_companies (lower(name));

create table public.crm_deals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.crm_companies (id) on delete cascade,
  portfolio text not null
    check (portfolio in ('formation', 'ia', 'sites', 'caleido', 'ouvre_moi')),
  stage text not null check (length(stage) between 1 and 40),
  status text not null default 'en_cours' check (status in ('en_cours', 'client', 'perdu')),
  -- Prochaine action : ce qu'il y a à faire, quel jour, et l'heure si elle est convenue.
  next_label text check (next_label is null or length(next_label) <= 160),
  next_on date,
  next_at time,
  -- Nombre de relances déjà faites depuis le dernier échange.
  followups smallint not null default 0 check (followups between 0 and 50),
  -- Informations propres à l'activité (champs décrits dans lib/domain/crm.ts).
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  source text check (source is null or length(source) <= 60),
  -- Entreprise créée sur la plateforme pour ce client (offre formation).
  organization_id uuid references public.organizations (id) on delete set null,
  closed_at timestamptz,
  last_contact_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, portfolio)
);
create index crm_deals_next on public.crm_deals (next_on) where next_on is not null;
create index crm_deals_portfolio on public.crm_deals (portfolio, status);

create table public.crm_events (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.crm_deals (id) on delete cascade,
  kind text not null check (kind in ('note', 'appel', 'etape', 'devis', 'creation')),
  content text not null check (length(trim(content)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index crm_events_deal on public.crm_events (deal_id, created_at desc);

create table public.crm_tasks (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.crm_deals (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  due_on date not null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index crm_tasks_deal on public.crm_tasks (deal_id);
create index crm_tasks_due on public.crm_tasks (due_on) where done_at is null;

-- Pistes d'amélioration proposées après un audit (offre solutions IA).
create table public.crm_options (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.crm_deals (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  days numeric(5, 1) check (days is null or days >= 0),
  price numeric(10, 2) not null check (price >= 0),
  gain text check (gain is null or length(gain) <= 200),
  chosen boolean not null default false,
  created_at timestamptz not null default now()
);
create index crm_options_deal on public.crm_options (deal_id, created_at);

-- Suivi des devis : le devis lui-même est établi dans Indy.
create table public.crm_quotes (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.crm_deals (id) on delete cascade,
  label text not null check (length(trim(label)) between 1 and 160),
  amount numeric(10, 2) not null check (amount >= 0),
  sent_on date not null,
  status text not null default 'envoye' check (status in ('envoye', 'accepte', 'refuse')),
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index crm_quotes_deal on public.crm_quotes (deal_id, created_at desc);

-- Un audit terrain se rattache à la fiche du client ; il survit à la suppression de la fiche.
alter table public.field_audits
  add column deal_id uuid references public.crm_deals (id) on delete set null;
create index field_audits_deal on public.field_audits (deal_id);

-- Un contact du guide qui accepte d'être rappelé a sa fiche dans le portefeuille Formation.
alter table public.guide_contacts
  add column deal_id uuid references public.crm_deals (id) on delete set null;

create or replace function public.touch_crm_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.touch_crm_row() from public, anon, authenticated;
create trigger crm_companies_touch before update on public.crm_companies
  for each row execute function public.touch_crm_row();
create trigger crm_deals_touch before update on public.crm_deals
  for each row execute function public.touch_crm_row();

-- Droits : le super admin seul, sur toutes les tables.
do $$
declare
  t text;
begin
  foreach t in array array['crm_companies', 'crm_deals', 'crm_events', 'crm_tasks', 'crm_options', 'crm_quotes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_super_admin())', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_super_admin())', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin())', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_super_admin())', t || '_delete', t);
  end loop;
end;
$$;
