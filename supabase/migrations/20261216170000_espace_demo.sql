-- Espace de démonstration (16 décembre 2026) : une entreprise fictive, marquée comme telle,
-- pour montrer l'application aux prospects. Elle est signalée dans l'administration et ne
-- compte pas dans les indicateurs de la plateforme.
alter table public.organizations
  add column is_demo boolean not null default false;
