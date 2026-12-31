-- Script de vente d'un portefeuille : un seul texte, affiché sur toutes ses fiches.
create table public.crm_scripts (
  portfolio text primary key
    check (portfolio in ('formation', 'ia', 'sites', 'caleido', 'ouvre_moi')),
  content text not null check (length(trim(content)) between 1 and 60000),
  updated_at timestamptz not null default now()
);
create trigger crm_scripts_touch before update on public.crm_scripts
  for each row execute function public.touch_crm_row();

alter table public.crm_scripts enable row level security;
revoke all on public.crm_scripts from anon, authenticated;
grant select, insert, update, delete on public.crm_scripts to authenticated;
grant all on public.crm_scripts to service_role;
create policy crm_scripts_select on public.crm_scripts
  for select to authenticated using (public.is_super_admin());
create policy crm_scripts_insert on public.crm_scripts
  for insert to authenticated with check (public.is_super_admin());
create policy crm_scripts_update on public.crm_scripts
  for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy crm_scripts_delete on public.crm_scripts
  for delete to authenticated using (public.is_super_admin());
