# Avancement

| Étape                                               | Statut                                                                           |
| --------------------------------------------------- | -------------------------------------------------------------------------------- |
| 0 — Socle                                           | ✅ Validée par le fondateur le 22/11/2026                                        |
| 1 — Comptes, entreprises, rôles                     | 🔨 Construite et testée, en attente d'une base Supabase en ligne pour la recette |
| 2 — Référentiels et Dojos                           | 🔨 Construite et testée, en attente d'une base Supabase en ligne pour la recette |
| 3 — Évaluations et fiche commercial                 | 🔨 Construite et testée, en attente d'une base Supabase en ligne pour la recette |
| 4 — Coachings                                       | 🔨 Construite et testée, en attente d'une base Supabase en ligne pour la recette |
| 5 — Plan de progrès et vue commercial               | 🔨 Construite et testée, en attente d'une base Supabase en ligne pour la recette |
| 6 — Tableaux de bord, « voir en tant que », journal | 🔨 Construite et testée, en attente d'une base Supabase en ligne pour la recette |
| 7 — RGPD et mise en production                      | 🔨 Code prêt ; mise en production le 8 décembre (actions du fondateur)           |

## Étape 19 — Guide à télécharger

Construite et testée sur la branche `etape-19-guide`, pas encore en ligne. Attend : accord du fondateur (migration `contacts_guide`), mentions légales complétées, Vercel Pro.

## Étapes 6 et 7 — Pilotage, RGPD, démonstration

### Fait

- Tableaux de bord manager, responsable et super admin, exports CSV.
- « Voir en tant que » en lecture seule, journalisé ; journal d'activité consultable.
- Paramètres d'entreprise appliqués par la base ; export, anonymisation, archivage puis purge d'une entreprise.
- Données de démonstration et visite guidée photographiée automatiquement (27 écrans × 2 appareils).

### Vérifié

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (85 tests), `pnpm build`.
- Tests SQL de RLS (11 vérifications pour ces étapes) et tests de bout en bout ordinateur + mobile : CI verte.

### Reste à faire par le fondateur (mise en ligne, 8 décembre)

- Mettre « petit-coeur » en pause, puis créer le projet Supabase (je prépare tout, il valide).
- Renseigner dans Vercel : clés Supabase, `SUPABASE_JWT_SECRET`, `PREVIEW_COOKIE_SECRET`, `CRON_SECRET`.
- Plus tard : compte Resend et domaine premiereligne-app.fr, passage à Vercel Pro avant le premier client.

## Étape 5 — Plan de progrès et espace commercial

### Fait

- Plan de progrès : actions (titre, détails, compétence, échéance), statuts à faire / en cours / faite / abandonnée changés en un tap, retard en rouge en tête de liste, actions issues des coachings reliées au CR.
- Commercial : onglet « Mon plan » ; ajout, modification, suppression de ses propres actions.
- Manager : onglet « Plan de progrès » sur la fiche, page « Actions de l'équipe » filtrable (commercial, compétence, en retard, terminées) ; indicateur « actions en retard » sur la fiche.
- « Ma progression » : encart « À faire pour toi » (CR à lire, actions en retard, prochain coaching, auto-évaluation commencée).
- Matrice : niveaux détaillés de chaque sous-compétence, niveau actuel et prochaine marche.

### Vérifié

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (74 tests), `pnpm build`.
- Tests SQL de RLS (12 vérifications pour l'étape 5) et tests de bout en bout ordinateur + mobile : CI verte.
- Écrans vérifiés en capture sur téléphone (données d'exemple).

## Étape 4 — Coachings, demandes, séances de Dojo

### Fait

- Planifier un coaching (commercial, date, durée, terrain ou distance, lieu, 1 à 3 compétences, objectif), le modifier ou l'annuler avec motif ; email au commercial avec invitation agenda (.ics).
- Page « Coachings » : à traiter (CR à rédiger avec ancienneté, demandes en attente, à venir sur 14 jours), vue semaine, clôturés, demandes.
- Compte rendu enregistré automatiquement : contexte, observation par compétence (note « observée en coaching »), points forts, axes de progrès, plan d'action.
- Clôture : CR figé, email au commercial, actions ajoutées à son plan de progrès ; commentaire du commercial ; réouverture par le responsable avec motif (journal).
- Demandes de coaching par le commercial (email aux managers de son équipe), acceptation (formulaire prérempli) ou refus avec message.
- Séances de Dojo : notées depuis un Dojo, une ou plusieurs personnes, visibles sur la fiche et dans « Mes coachings ».
- Rappel quotidien par email des CR non rédigés 48 h après le coaching (Vercel Cron).
- Fiche commercial : onglet Coachings, dernier et prochain coaching ; matrice avec les notes observées en coaching.

### Vérifié

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (66 tests), `pnpm build`.
- Tests SQL de RLS (33 + 8 vérifications pour l'étape 4) et tests de bout en bout ordinateur + mobile : CI verte.
- Écrans vérifiés en capture sur téléphone (données d'exemple).

### Reste à faire par le fondateur (mise en ligne)

- Renseigner `CRON_SECRET` dans Vercel pour activer le rappel quotidien.

## Étape 3 — Évaluations et fiche commercial

### Fait

- Évaluation par le manager : notes 0 à 4 en gros boutons, description du niveau, note précédente rappelée, commentaire par sous-compétence et commentaire général, enregistrement automatique du brouillon, validation en deux temps.
- Auto-évaluation du commercial (tutoiement), affichée à côté de l'évaluation du manager sans la remplacer.
- Correction d'une évaluation validée réservée au responsable, tracée dans le journal.
- Fiche commercial : % de maîtrise, date de la dernière évaluation, radar (un axe par compétence, avec précédente et auto-évaluation), matrice avec pastilles, évolution ↑ ↓ = et historique.
- Notes privées du manager, jamais visibles par le commercial.
- « Ma progression » côté commercial, et « Dojos » ajouté au menu.
- Une sous-compétence déjà notée ne peut plus être supprimée (on la désactive).

### Vérifié

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (55 tests), `pnpm build`.
- Tests SQL de RLS (31 vérifications pour l'étape 3) et tests de bout en bout ordinateur + mobile : CI verte.
- Écrans de saisie et de fiche vérifiés en capture sur téléphone et ordinateur (données d'exemple).

### À tester par le fondateur (dès que la base en ligne existe)

- Évaluer un commercial sur téléphone, quitter, reprendre, valider.
- Se connecter en commercial : voir sa progression, faire son auto-évaluation.

## Étape 2 — Référentiels et Dojos

### Fait

- Matrices : 2 blocs (Tunnel de vente / Compétences transversales) → compétences → sous-compétences notées de 0 à 4 (« Expert »).
- Deux modèles fournis : « Vente automobile » (matrice du fondateur, 40 sous-compétences) et « Vente — socle général » (39 sous-compétences, à relire).
- Espace super admin « Modèles » : créer, dupliquer, modifier, publier un modèle.
- À la création d'un client, le modèle est copié chez lui puis adaptable sur le terrain (ajout, renommage, désactivation ; une sous-compétence déjà utilisée ne peut pas être supprimée).
- Dojos : bibliothèque Première Ligne (42 Dojos tirés des PowerPoint, copiés chez chaque client), création manuelle par les managers, statuts brouillon / à tester / validé / archivé, résumé lisible sur téléphone. Les commerciaux ne voient que les Dojos validés.
- Génération de Dojo par IA selon la méthode Première Ligne, prête mais inactive tant que la clé Anthropic n'est pas renseignée.

### Vérifié

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (43 tests), `pnpm build`.
- Tests SQL de RLS (73 assertions) et tests de bout en bout ordinateur + mobile : CI verte.

### À tester par le fondateur (dès que la base en ligne existe)

- Créer un client avec la matrice automobile, ajouter une sous-compétence.
- Ouvrir un Dojo de la bibliothèque sur téléphone, en créer un, le passer en « validé ».
- Relire le modèle « Vente — socle général ».

### Reste à faire par le fondateur

- Créer une clé API Anthropic (plus tard) pour activer la génération de Dojos.
- 7 Dojos de la bibliothèque contiennent des zones « à compléter » : les relire.

## Étape 1 — Comptes, entreprises, rôles

### Fait

- Base : profils, entreprises, équipes, appartenances, managers d'équipe, invitations, journal d'activité, journal des emails. RLS sur toutes les tables, fonctions d'aide (§8.2), garde-fous (statut d'entreprise, drapeau super admin, rôle des managers d'équipe), clés composites qui empêchent tout mélange entre entreprises.
- Connexion par code reçu par email, déconnexion, redirection vers la connexion des pages protégées, acceptation des CGU à la première connexion.
- Invitations : création (responsable et super admin pour tous les rôles, manager pour les commerciaux de ses équipes), renvoi avec nouveau lien, annulation, lien valable 7 jours, jeton stocké haché, acceptation avec connexion immédiate.
- Espace super admin : tableau de bord, liste des entreprises (utilisateurs actifs par rôle), création, fiche (statut actif/suspendu/archivé, invitations, entrée dans l'espace).
- Espace entreprise : navigation par rôle (barre latérale sur ordinateur, onglets en bas sur mobile), accueil avec premiers pas, page Équipe (commerciaux regroupés par équipe, invitation), Utilisateurs (filtres, recherche, invitations, fiche avec rôle/équipe/poste, désactivation), Équipes (création, managers, désactivation).
- Profil (prénom, nom, téléphone), page de choix d'espace, script `pnpm create-super-admin`.
- Tests : 38 vérifications SQL de sécurité (isolation entre entreprises, droits par rôle, comptes désactivés, entreprise suspendue), 34 tests unitaires, parcours de bout en bout (connexion par code, création d'entreprise, invitation, acceptation, équipe) exécutés en CI sur un vrai Supabase local.

### Vérifié

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm db:test:local` et les tests de bout en bout des pages publiques passent en local.
- Parcours connectés : vérifiés par la CI GitHub (Supabase local). Pas encore vérifiés à l'œil sur ordinateur et mobile : il faut une base Supabase en ligne.

### À tester par le fondateur (dès que la base en ligne existe)

- [ ] Se connecter avec son email : recevoir le code, le saisir, arriver sur l'administration.
- [ ] Créer une entreprise de test, s'inviter soi-même comme responsable avec une autre adresse, accepter l'invitation depuis le téléphone.
- [ ] Créer une équipe, inviter un commercial, vérifier qu'il n'accède qu'à son espace.

### Reste à faire par le fondateur

- Choisir la solution Supabase (voir la conversation) pour créer la base en ligne.
- Créer un compte Resend et vérifier le domaine d'envoi (avant la mise en service ; en attendant les emails d'invitation sont simulés).

## Étape 0 — Socle

### Fait

- Projet Next.js 16, TypeScript strict, Tailwind CSS 4, composants de base façon shadcn/ui, ESLint, Prettier.
- Charte Première Ligne en jetons CSS (`app/globals.css`), polices Sora et Inter, logo en composant (`components/brand/logo.tsx`), icône d'onglet.
- Composants : bouton (5 variantes, 44 px minimum), carte, champ texte, zone de texte, libellé, pastille de note, notifications.
- Pages publiques : accueil, connexion (provisoire), mentions légales, confidentialité, CGU (modèles avec zones `[À COMPLÉTER]` surlignées).
- Clients Supabase navigateur, serveur et service (`lib/supabase`), validation des variables d'environnement par Zod, configuration Supabase (`supabase/config.toml`, inscription publique coupée).
- Tests : 12 tests unitaires (Vitest), 10 tests de bout en bout (Playwright, ordinateur et mobile), 1 test SQL de RLS.
- CI GitHub Actions : lint, format, types, tests unitaires, build, bout en bout, RLS.

### Vérifié

- `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` et `pnpm build` passent en local.
- Pages parcourues en captures d'écran sur ordinateur (1280 px) et mobile (iPhone 13).
- Pas encore vérifié : le test RLS (exécuté seulement en CI, faute de Docker en local).

### À tester par le fondateur (5 minutes, sur le lien de prévisualisation Vercel)

- [ ] Sur ton téléphone, l'accueil s'affiche sans défiler sur le côté.
- [ ] Les couleurs et le logo correspondent à la charte.
- [ ] « Se connecter » mène à la page provisoire de connexion.
- [ ] Les trois liens du bas de page ouvrent les pages légales, avec les zones à compléter surlignées en fluo.

### Reste à faire par le fondateur

- ~~Installer l'app GitHub de Claude~~ : fait.
- ~~Créer le compte Vercel et importer le dépôt~~ : fait le 22/11/2026 (plan Hobby, passage en Pro avant le premier client).
- Remplir les zones `[À COMPLÉTER]` des pages légales (étape 7 au plus tard).

## Options IA payantes (en cours, branche etape-8-options-ia)

- ✅ Partie 1 : activation des options par le super admin, compteurs du mois, génération de Dojos réservée aux entreprises avec une option.
- ✅ Dojos d'actualité (sans sous-compétence) et page Consignes IA pour le super admin.
- ✅ Partie 2 : analyse d'appels (audio, case « client informé », transcription, bilan 3 forces / 3 axes, notes proposées validées par le manager, un Dojo par axe). Clés Mistral et Anthropic à créer à la mise en ligne.
- ✅ Analyse d'appels à deux : le commercial envoie ses appels et voit le bilan tout de suite, donne son regard sur chaque note, débrief en 3 colonnes (IA, commercial, manager), axe prioritaire ajouté au plan de progrès, email à l'autre personne quand le bilan est prêt.
- ⏳ Plus tard, si besoin : contester une note d'une évaluation classique.
- ⏳ Plus tard : paiement en ligne des options.

## Finition apple-design (branche etape-9-essai-apple-design)

- ✅ Accueil du manager, fiche commercial (matrice repliable sur téléphone, onglets), coachings (liste, semaine), espace commercial (plan de progrès, à faire).

## Étape 10 — Audits terrain (branche etape-10-audits)

- ✅ Page « Audits » du super admin : liste, « Nouvel audit », archives.
- ✅ Fiche d'audit en 6 onglets : contexte, observations (8 points par étape, ordre modifiable, photos), outils et données, irritants classés, idées, dossier.
- ✅ Enregistrement automatique de chaque champ, photos prises depuis le téléphone et fichiers joints (espace privé).
- ✅ Dossier Markdown pour Claude : copier ou télécharger.
- ✅ Tests : 12 tests unitaires (priorité, dossier), 12 tests SQL de RLS, parcours de bout en bout.
- ✅ Mise en production (migration appliquée le 15 décembre 2026) : appliquer la migration sur le projet Supabase V1 (nouvelle clé d'accès à créer, l'ancienne a expiré).
- ⏳ Temps 2 : restitution au dirigeant.

## Étape 11 — Fluidité sur téléphone

- ✅ Squelettes de chargement sur toutes les pages de l'espace connecté
- ✅ Fondu d'entrée des pages, retour visuel au toucher des liens
- ✅ Barre d'onglets flottante arrondie avec pastille qui glisse
- ✅ Application plein écran depuis l'écran d'accueil (manifeste, icônes)

## Étape 12 — Audits terrain : prise de notes en flux

- ✅ Mode terrain plein écran : frise horodatée, étiquettes, photo, note vocale transcrite
- ✅ Pré-remplissage des 8 points par l'IA, sans jamais écraser ce qui est écrit
- ✅ Validation étape par étape, avec avancement
- ⏳ Restitution au dirigeant (temps 2)

## Étape 13 — Audits terrain : parcours, relevés, leviers

- ✅ Vue parcours : volumes, pertes, délais, source, étape qui bloque, zoom terrain
- ✅ Relevés de journée en plein écran, avec signal et répartition
- ✅ Irritants rangés par levier (temps, volume, transformation), repris dans le dossier

## Étape 14 — Audits terrain : un audit, plusieurs flux

- ✅ Flux avec méthode choisie à la création (panneau sur téléphone, fenêtre sur ordinateur)
- ✅ Page par flux (parcours, observation en direct, journée), zoom terrain rattaché au parcours
- ✅ Synthèse : propositions venues des flux à ajouter ou écarter, ajout manuel conservé
- ✅ Dossier pour Claude organisé par flux ; reprise des données existantes

## Étape 20 — CRM du fondateur (branche etape-20-crm)

- ✅ Aujourd'hui, portefeuilles (étapes et liste), fiche, appel, tâches, notes, pistes, devis, fichier clients
- ✅ Audits et contacts du guide reliés aux fiches ; espace client créé depuis une fiche signée
- ✅ Mise en production le 28 décembre 2026 (migrations des étapes 19 et 20 appliquées ; page du guide fermée jusqu'au Kbis)
- ⏳ Script de vente sur les fiches Sites internet : prêt, à mettre en ligne après accord (migration `20261231120000_crm_scripts`)
- ⏳ Clients Ouvre-Moi (liaison avec l'autre application)
