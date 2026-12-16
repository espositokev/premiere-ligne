-- Audits terrain, prise de notes en flux (16 décembre 2026).
-- Sur le terrain : une étape = une note rapide horodatée, des étiquettes, des photos et des
-- notes vocales. Le soir : les 8 points de la trame sont pré-remplis puis validés étape par étape.

alter table public.field_audit_steps
  add column captured_at timestamptz,
  add column quick_note text check (quick_note is null or length(quick_note) <= 1000),
  add column tags text[] not null default '{}'
    check (tags <@ array['attente', 'ressaisie', 'irritant', 'idee']::text[]),
  add column voice_transcript text
    check (voice_transcript is null or length(voice_transcript) <= 20000),
  add column prefilled_at timestamptz,
  add column validated_at timestamptz;

-- Les étapes déjà remplies à la main avant cette version sont considérées comme validées.
update public.field_audit_steps
set validated_at = created_at
where validated_at is null;

-- Notes vocales : formats audio enregistrés par les navigateurs (iPhone : audio/mp4).
do $$
begin
  if to_regclass('storage.buckets') is not null then
    update storage.buckets
    set allowed_mime_types = array(
      select distinct unnest(
        coalesce(allowed_mime_types, '{}')
        || array['audio/mp4', 'audio/webm', 'audio/mpeg', 'audio/x-m4a', 'audio/aac', 'audio/ogg']
      )
    )
    where id = 'audits';
  end if;
end;
$$;
