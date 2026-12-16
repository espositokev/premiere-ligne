-- Audits terrain : le super admin peut supprimer un audit (16 décembre 2026).
-- Un audit ne contient que des notes internes de Première Ligne, rattachées à lui seul :
-- sa suppression emporte ses flux, étapes, relevés, irritants, idées et fichiers.
grant delete on public.field_audits to authenticated;
create policy field_audits_delete on public.field_audits for delete to authenticated
  using (public.is_super_admin());
