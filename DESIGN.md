# Règles de design — Première Ligne

Règles issues des choix du fondateur (Kevin). À lire avant de créer ou de modifier un écran.
Elles complètent `CLAUDE.md` (jetons de couleur, textes dans `lib/i18n/fr.ts`) et `docs/DECISIONS.md`.

## Hiérarchie

- **Sur chaque écran, ce qu'il y a à faire passe en premier, dans une seule liste, de la plus urgente à la moins urgente. Chaque ligne commence par le nom de la personne et finit par l'action (« Retard 3 j », « Répondre », « Planifier »).**
  Pourquoi : l'appli s'ouvre entre deux rendez-vous ; le manager doit voir en deux secondes quoi faire et pour qui, sans lire des compteurs.
  <!-- 2026-11-30 : avant/après de l'accueil du manager validé (« allez vas y feu »), puis règle approuvée (« oui vas y »). -->

## Couleur

- **Le rouge (`danger`) est réservé à ce qui est en retard ou en erreur : jamais pour décorer, jamais en fond de carte, jamais deux fois pour la même information (titre de section, pastille et date).**
  Pourquoi : si tout est rouge, plus rien n'est urgent. Une date en rouge suffit à signaler un retard.
  <!-- 2026-11-30 : cases rouges de l'accueil et cartes rouges du plan de progrès retirées, règle approuvée. -->
- **Partout, les couleurs et le logo de la charte Première Ligne : vert forêt `#0B3D2E`, fluo `#D4FF3A`, fond `#FAFBF9` (jeton `page`), aplats `#F1F4F0` (jeton `bone`), bordures `#E5E8E3`, polices Sora (titres) et Inter (texte). Dans le code, uniquement via les jetons de `app/globals.css`.**
  Pourquoi : la marque doit se reconnaître sur l'appli, le site, les supports et LinkedIn.
  <!-- 2026-11-30 : règle approuvée ; charte fixée par le fondateur dès le départ. -->

## Téléphone

- **Sur téléphone, on montre d'abord l'essentiel (moyenne, nombre « à travailler », statut) et le détail s'ouvre d'un geste. Sur ordinateur, tout peut rester ouvert.**
  Pourquoi : un écran de 13 pages à faire défiler n'est pas lu ; l'utilisateur ouvre ce dont il a besoin.
  <!-- 2026-11-30 : matrice repliable sur téléphone validée, règle approuvée. -->
