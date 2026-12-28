-- Étape 19 — Contacts du guide téléchargeable (DECISIONS.md, 28 décembre 2026).
-- Un visiteur du site laisse ses coordonnées pour recevoir le guide. Ces contacts commerciaux
-- n'appartiennent à aucune entreprise de l'application : seul le super admin les lit.
-- L'écriture se fait uniquement par le serveur, après validation du formulaire.

create table public.guide_contacts (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (length(trim(first_name)) between 1 and 80),
  company text not null check (length(trim(company)) between 1 and 120),
  email text not null unique check (email = lower(email) and length(email) between 3 and 254),
  phone text check (phone is null or length(phone) <= 30),
  -- Date de l'accord pour être recontacté ; vide = la personne n'a pas donné son accord.
  consent_at timestamptz,
  download_token uuid not null unique default gen_random_uuid(),
  downloaded_at timestamptz,
  contacted_at timestamptz,
  last_requested_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index guide_contacts_created on public.guide_contacts (created_at desc);

alter table public.guide_contacts enable row level security;

-- Les droits par défaut du projet accordent tout : on repart de zéro.
revoke all on public.guide_contacts from anon, authenticated;
grant select, delete on public.guide_contacts to authenticated;
-- Le super admin ne modifie que le suivi, jamais les coordonnées ni l'accord donné.
grant update (contacted_at) on public.guide_contacts to authenticated;
grant all on public.guide_contacts to service_role;

create policy guide_contacts_select on public.guide_contacts
  for select to authenticated using (public.is_super_admin());
create policy guide_contacts_update on public.guide_contacts
  for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
-- Droit à l'effacement (RGPD) : un contact peut être supprimé définitivement.
create policy guide_contacts_delete on public.guide_contacts
  for delete to authenticated using (public.is_super_admin());
