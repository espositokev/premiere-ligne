# Décisions

Choix faits en l'absence d'information dans `docs/SPEC.md`, ou validés avec le fondateur quand ils s'en écartent. Le plus récent en haut.

## 22/11/2026 — Les managers font évoluer la matrice

- Demande du fondateur : après l'audit, Première Ligne crée l'entreprise et sa matrice sur mesure ; ensuite le responsable **et les managers** peuvent la faire évoluer (ajouter, renommer, désactiver, réordonner). Appliqué par la base (`can_edit_framework`). Mettre en place une matrice (choisir le modèle) reste réservé au super admin. Les managers y accèdent par « Matrice » dans leur menu.

## 22/11/2026 — Étapes 6 et 7 (pilotage, RGPD, démonstration)

- **Tableaux de bord** sur la page d'accueil de l'espace : manager (son équipe) et responsable (toute l'entreprise, par équipe, coachings clôturés par mois et par manager, CR sous 48 h, couverture à 90 jours). Radar d'équipe par compétence (comme le radar individuel). Exports CSV au format Excel français (« ; », UTF-8), journalisés.
- **« Voir en tant que »** : cookie signé (PREVIEW_COOKIE_SECRET, 1 h) + jeton d'accès court au nom de la personne regardée, signé avec le secret JWT de Supabase (SUPABASE_JWT_SECRET) : la base applique exactement ses droits. Ce client refuse toute écriture (les formulaires affichent une erreur), les opérations RGPD sont refusées pendant un aperçu, et les droits du vrai connecté sont revérifiés à chaque requête. Désactivé si l'un des deux secrets manque. La déconnexion et la connexion utilisent toujours la vraie session.
- **Journal** : `/admin/journal` (tout) et Paramètres > Journal (son entreprise), filtrable par famille.
- **Paramètres d'entreprise** (Paramètres > Fonctionnement) : délai « sans coaching » (45 j par défaut), auto-évaluation et demandes de coaching activables ; les deux interrupteurs sont appliqués par la base (RLS).
- **RGPD** : export JSON d'une personne (fiche utilisateur) et de toute l'entreprise (super admin) ; anonymisation d'une personne désactivée partout (nom, email, notes privées ; compte de connexion neutralisé) ; archivage puis suppression définitive possible 30 jours après, en retapant l'adresse de l'entreprise. Durée de conservation automatique (24 mois) : reportée.
- **Limitation de débit** : 50 invitations par personne et par heure ; la connexion par code est limitée par Supabase.
- **Données de démonstration** : `scripts/seed-demo.mjs` (et non `seed.sql`, car il faut créer des comptes de connexion), sur la matrice automobile ; refuse de tourner sur une base Supabase distante sans ALLOW_DEMO_SEED=1.
- **Visite guidée** : le workflow « Visite guidée » lance l'application avec ces données et photographie chaque écran (téléphone + ordinateur) sur la branche `visite-guidee`.

## 22/11/2026 — Étape 5 (plan de progrès, espace commercial)

- **Adresses** : plan du commercial sous `/e/[slug]/moi/plan` (onglet « Mon plan » du menu commercial), actions de l'équipe sous `/e/[slug]/equipe/actions` (au lieu de `/e/[slug]/actions`), pour que l'onglet « Mon équipe » reste allumé ; plan d'un commercial = onglet « Plan de progrès » de sa fiche.
- **Statut en un tap** : « Je commence », « C'est fait », « Rouvrir » ; « Abandonner », « Modifier » et « Supprimer » sont rangés derrière « … ».
- **Suppression** : le manager supprime toute action de ses commerciaux ; le commercial seulement celles qu'il a ajoutées (une action décidée en coaching reste, il peut l'abandonner). Journalisé.
- **Origine « évaluation »** : prévue dans la base, pas encore proposée à l'écran (les actions s'ajoutent depuis le plan ou le CR).
- **« À faire pour toi »** en tête de « Ma progression » : CR récents non commentés, actions en retard (ou à faire dans la semaine), prochain coaching, auto-évaluation commencée.
- **Descripteurs de niveaux** : toucher une sous-compétence de la matrice déplie ses 5 niveaux, niveau actuel en avant et « prochaine marche » signalée (descriptif propre à la sous-compétence, sinon libellé général).

## 22/11/2026 — Étape 4 (coachings, demandes, séances de Dojo)

- **Compte rendu séparé du coaching** : `coaching_reports` et `coaching_observations` sont des tables à part, lisibles par le commercial seulement une fois le coaching clôturé (au lieu d'une vue `v_my_coachings`). Les compétences ciblées (`coaching_skills`) restent visibles dès la planification.
- **Plan d'action** préparé dans le CR (JSON validé par Zod), transformé en lignes de `actions` (origine `coaching`) à la clôture ; une réouverture suivie d'une nouvelle clôture ne les recrée pas. La table `actions` est créée maintenant ; son écran complet arrive à l'étape 5.
- **Demandes** : compétences dans une table de liaison (`coaching_request_skills`) plutôt qu'un tableau, pour garder les clés étrangères et le contrôle « compétence utilisée ». Accepter = planifier depuis la demande (formulaire prérempli) ; refuser = message obligatoire. Le commercial peut retirer une demande en attente.
- **Clôture** possible dès que le coaching a commencé (pas seulement après la fin). Un coaching annulé disparaît pour le commercial ; il n'est prévenu que si le coaching était encore à venir.
- **Heure** : saisie et affichage à l'heure de Paris, stockage en UTC.
- **Rappel des CR** : Vercel Cron chaque jour à 7 h (Paris), route `/api/cron/rappels-cr` protégée par `CRON_SECRET`, un email par coach, au plus une fois par semaine par coaching.
- **Invitation agenda** : fichier `.ics` joint aux emails de planification, de modification et d'annulation.
- **Séances de Dojo** : notées depuis un Dojo, avec un ou plusieurs participants (séances de groupe), scénario joué, ce qui a marché, axe prioritaire, engagement. Visibles sur la fiche des participants et dans « Mes coachings ». Un Dojo joué ne se supprime plus (on l'archive).
- **Navigation** : « Coachings » ajouté pour tous ; sur téléphone, la barre garde 4 onglets et les suivants (Profil, Paramètres) passent dans le menu du compte.
- Paramètres entreprise (N jours sans coaching, autoriser les demandes) : reportés à l'étape des paramètres, valeurs par défaut en attendant.

## 22/11/2026 — Étape 3 (évaluations et fiche commercial)

- **Radar : un axe par compétence** (moyenne de ses sous-compétences), pas par bloc : la matrice n'a que 2 blocs, un radar à 2 axes ne dirait rien. Superposition : dernière évaluation (plein), précédente (clair), auto-évaluation (pointillés).
- **Adresses** : la fiche commercial est sous `/e/[slug]/equipe/[memberId]` (au lieu de `/commerciaux/[id]`) pour que l'onglet « Mon équipe / Commerciaux » reste allumé. Saisie : `/equipe/[memberId]/evaluations/[id]` ; côté commercial : `/moi/evaluations/[id]`.
- **Un seul brouillon** par commercial et par type (manager / auto) : « Nouvelle évaluation » reprend le brouillon en cours.
- **Lecture** : le commercial ne voit une évaluation manager qu'une fois validée ; le manager ne voit une auto-évaluation qu'une fois validée.
- **Correction** d'une évaluation validée : réservée au responsable (et au super admin), sur demande explicite (« Corriger »), chaque enregistrement est inscrit au journal (`evaluation.corrected`).
- **Note effacée** = sous-compétence « non évaluée » (la ligne est retirée, donc la sous-compétence peut encore être supprimée si elle n'a jamais été notée ailleurs).
- **Paramètre « auto-évaluation activée »** (§6.8) : reporté à l'étape des paramètres d'entreprise ; l'auto-évaluation est toujours possible en attendant.
- **Navigation** : « Dojos » ajouté au menu des trois rôles ; « Matrice » est accessible depuis Paramètres.

## 22/11/2026 — Étape 2 (matrices et Dojos)

- **Matrice à 3 niveaux**, celle de la méthode Première Ligne : Bloc (« Tunnel de vente », « Compétences transversales ») → Compétence (ex. « Accueil ») → Sous-compétence notée de 0 à 4. Dans le code, la sous-compétence notée garde le nom `skills` de la spec ; le niveau intermédiaire s'appelle `competencies`.
- **Échelle 0 à 4** (validé par le fondateur) : les 4 niveaux de sa matrice plus « 4 — Expert, capable de transmettre ».
- **Deux modèles fournis** (validé) : « Vente automobile » (la matrice du kit, mot pour mot, typo « sourIs » corrigée) et « Vente — socle général » (version tous secteurs rédigée à partir de la première, à relire par le fondateur). Les descriptifs de niveau par sous-compétence sont facultatifs et laissés vides pour l'instant : les libellés généraux des niveaux s'affichent à la place.
- **Un seul référentiel actif par entreprise** en V1, appliqué à tous ses commerciaux (pas de table de rattachement commercial ↔ référentiel pour l'instant).
- **Copie, pas lien** : à la création d'un client, le modèle choisi est copié. Modifier la matrice d'un client ne touche ni le modèle ni les autres clients, et inversement.
- **Suppression** : seulement si l'élément n'a jamais servi (fonction `is_skill_used`, complétée à chaque étape qui ajoute une référence, et déclencheur qui revérifie toute suppression). Pour l'instant, rien ne « sert » encore : tout est supprimable.
- **Dojos (nouvelle fonctionnalité, absente de la spec)** : exercice en 3 phases, toujours rattaché à une sous-compétence. Contenu structuré en JSON suivant le standard « Créer un Dojo » du kit (objectif, standard, critères d'excellence, erreurs, notice manager, 3 scénarios, fiche d'écoute, grille, débriefing, à retenir).
- **Bibliothèque** : les 42 Dojos PowerPoint du kit ont été transcrits automatiquement dans ce format et rattachés aux sous-compétences du modèle automobile (21 d'entre eux aussi au socle général). Les mises en page hors standard (Connaissance produit, Posture, Introduction aux objections) sont conservées en sections libres. 7 Dojos sont des modèles avec des zones à compléter (ex. `[MODÈLE_1]`), signalés dans l'interface. Les fichiers PowerPoint seront déposés dans le stockage Supabase à la mise en ligne.
- **Droits sur les Dojos** : le responsable modifie tout ; un manager crée des Dojos et ne modifie que les siens (il copie un Dojo de la bibliothèque pour l'adapter) ; un commercial ne voit que les Dojos validés. Cycle : brouillon → à tester → validé → archivé.
- **Génération de Dojos** par l'API Anthropic, avec la méthode du fondateur et un Dojo de référence dans la consigne. Désactivée tant que `ANTHROPIC_API_KEY` n'est pas renseignée (le bouton l'indique).
- **Suivi des séances de Dojo** (scénario joué, axe prioritaire, engagement) : reporté à l'étape 4 avec les coachings.
- **Navigation** : responsable = Accueil, Commerciaux, Dojos, Paramètres (Utilisateurs, Équipes, Matrice) ; manager = Accueil, Mon équipe, Dojos, Profil ; commercial = Ma progression, Dojos, Profil.

## 22/11/2026 — Étape 1

- **Cache Components désactivé** (`cacheComponents: false`) : presque toutes les pages dépendent de l'utilisateur connecté ; le rendu dynamique classique est plus simple et évite les pièges de mise en cache de données personnelles.
- **Connexion uniquement par code email** (OTP Supabase à 6 chiffres) : pas de mot de passe, donc pas de pages « mot de passe oublié » ni « réinitialiser ». Le gabarit d'email est dans `supabase/templates/code-connexion.html` et doit être recopié dans Supabase en production (Authentication > Email Templates > Magic Link).
- **Adresse inconnue à la connexion** : même message qu'une adresse connue (« si cette adresse a un compte… »), pour ne pas révéler qui a un compte.
- **Acceptation d'invitation = connexion immédiate** : le serveur crée le compte, puis génère et vérifie aussitôt un lien magique, ce qui pose la session sans attendre de code.
- **Une personne déjà membre d'une autre entreprise** réutilise son compte ; une personne désactivée puis réinvitée retrouve son appartenance (réactivée avec le nouveau rôle).
- **Pas d'import CSV en V1** (décision du fondateur à l'étape 0).
- **Emails** : gabarits HTML en TypeScript (`lib/email/templates.ts`) plutôt que React Email, pour limiter les dépendances ; envoi par l'API HTTP de Resend. Sans `RESEND_API_KEY`, l'email est simulé (journaux serveur) ; avec `DEV_EMAIL_REDIRECT`, tout part vers cette adresse unique.
- **Clés étrangères composites** (`(team_id, organization_id)`, `(membership_id, organization_id)`) : la base interdit de rattacher une personne à l'équipe d'une autre entreprise.
- **Colonnes modifiables restreintes** par des droits par colonne (ex. un utilisateur ne peut modifier que prénom, nom, téléphone de son profil), en plus de la RLS et de déclencheurs de garde (statut d'entreprise, drapeau super admin).
- **Le journal d'activité et le journal des emails** ne sont écrits qu'avec la clé serveur, après l'action de l'utilisateur ; un échec d'écriture du journal ne bloque pas l'action.
- **Actions destructives** : confirmation en deux appuis sur le même bouton plutôt qu'une fenêtre modale (plus rapide au pouce).
- **Tests de la base en local** : sans Docker, `pnpm db:test:local` applique les migrations et les tests pgTAP sur un PostgreSQL ordinaire avec une émulation minimale de Supabase (`tests/db/supabase-shim.sql`). La CI les rejoue sur un vrai Supabase local.
- **Types de la base écrits à la main** (`lib/supabase/types.ts`) en attendant de pouvoir lancer `supabase gen types`.
- **Supabase en ligne** : le compte gratuit a déjà 2 projets actifs (Caleido, à ne jamais mettre en pause, et « petit-coeur », actif jusqu'au 7/12/2026). Décision du fondateur : rester en gratuit ; le projet Première Ligne sera créé (région Paris) après la mise en pause de « petit-coeur », à partir du 8/12/2026. D'ici là, les étapes sont construites et testées en CI sur Supabase local.

## 22/11/2026 — Étape 0

### Validé avec le fondateur

- **Reconstruction complète** plutôt qu'évolution de l'ancienne app (React + Vite en JavaScript, écritures directes du navigateur vers la base). L'ancienne app reste sur la branche `main` jusqu'à la V1 ; la nouvelle vit sur des branches d'étape.
- **Hébergement Vercel** (région Paris) au lieu de Railway. Raison : Next.js natif, et le domaine nu `premiereligne-app.fr` se branche chez OVH avec un simple enregistrement A, ce que Railway ne permet pas.
- **Charte Première Ligne existante** à la place de la palette du §10.2 : forêt `#0B3D2E`, forêt profond `#072820` (texte), fluo `#D4FF3A` (accent), os `#F4F2EE` (fond), ligne `#E8E4DC`. Les couleurs de niveaux (§6.4) restent celles de la spec. Le bouton principal est fluo avec texte forêt : le blanc sur fluo est illisible.
- **Dojos dès la V1**, rattachés aux compétences, avec suggestion automatique quand une compétence est faible. Ils remplacent et avancent le module « Formations » du §5.3. À spécifier avant l'étape 2.
- **Pas de classement entre vendeurs** (l'ancienne app en avait un). Sujet sensible (CSE, RGPD) et démotivant. Badges de progression personnelle envisagés en V2.
- **Connexion par code reçu par email** (OTP Supabase, sans mot de passe), en plus ou à la place du mot de passe du §4.1. À détailler à l'étape 1.
- **Allègements V1** : un seul référentiel par commercial, pas de sélecteur multi-entreprise, pas d'import CSV, liste des coachings sans vue calendrier. Le modèle de données garde la possibilité de les ajouter.
- **Deux modèles de référentiel fournis** : « Vente automobile » (les 12 compétences du kit formation) et « Vente en face à face » (§17).

### Choix techniques

- **Next.js 16** au lieu de 15 : version stable actuelle. Conséquences : `proxy.ts` remplace `middleware.ts`, Cache Components activé (`cacheComponents: true`). La documentation de la version installée est dans `node_modules/next/dist/docs/` (voir `AGENTS.md`).
- **Composants shadcn/ui écrits à la main** dans `components/ui` sur la base Radix (`radix-ui`), car le registre shadcn n'est pas joignable depuis l'environnement de développement. Même structure et mêmes conventions que shadcn ; on pourra ajouter des composants avec la CLI depuis un poste qui y a accès.
- **Polices auto-hébergées** (Sora et Inter via `@fontsource-variable`, chargées par `next/font/local`) : aucune requête vers Google Fonts, compatible RGPD, et le build fonctionne hors ligne.
- **Inscription publique désactivée** dans Supabase (`enable_signup = false`) : les comptes ne sont créés que par invitation (§4.1).
- **Supabase** : nouveau projet en région UE à l'étape 1, plutôt que réinitialiser l'ancien projet (en pause, région eu-north-1) qui contient les données de l'ancienne app. L'ancien pourra être supprimé une fois la V1 en ligne.
- **Supabase local** : Docker n'est pas disponible dans l'environnement de développement de Claude. Les tests RLS tournent dans la CI GitHub Actions (`supabase start` puis `supabase test db`). Un premier test vérifie que toutes les tables du schéma public ont la RLS activée.
- **Tests de bout en bout** : Playwright avec deux projets, « ordinateur » et « mobile » (iPhone 13, moteur Chromium). La variable `PLAYWRIGHT_CHROME_PATH` permet d'utiliser un Chrome déjà installé.
- **Adresse de contact** de la page d'accueil : `contact@premiereligne-app.fr`, à créer ou à remplacer (`lib/i18n/fr.ts`).

## Passe de finition « unslop » (22 novembre 2026)

Le skill unslop (Damir Sokolovsky, CC BY 4.0) est installé dans `.claude/skills/unslop` comme skill du projet. Audit : écran déjà conçu, quelques signes seulement, donc mode « polish » qui garde la charte (forêt, fluo, os, Sora et Inter) :

- graisses limitées à 600 (plus de 700 à 900), sauf le logo ;
- étiquettes en capitales espacées remises en casse normale (en-têtes de tableaux, résumés, Dojos) ;
- plus de titres « Bonjour Kevin » ni « Salut Léo ! » : le titre nomme la page (« Ma progression », « Tableau de bord », nom de l'entreprise) ;
- plus de points d'exclamation dans l'interface et les emails (« Bonjour Léo, ») ;
- plus d'italique d'emphase ;
- le fluo est réservé à l'action principale, à la sélection et aux graphiques : les moyennes de compétence et les icônes de la page d'accueil passent en neutre.

## Page d'accueil refaite avec unslop (22 novembre 2026)

Direction validée par Kevin : direct, terrain, exigeant ; univers de la fiche de coaching et de la grille 0 à 4 ; charte inchangée. Bouton principal « Nous contacter » (la page sert à convaincre des prospects), « Se connecter » devient un lien discret. L'aperçu est une fiche vendeur dont la maîtrise monte en marches, comme le logo. Les trois cartes deviennent « Une méthode en trois temps ». Le fluo ne marque que l'action principale, le dernier mois et le surlignage de « là où ça se joue ».

## Options IA payantes (décidé le 24 novembre 2026, à développer)

La plateforme reste offerte. Deux options payantes, par entreprise :

- **Dojos à la demande** seuls : 19 € HT par mois, 30 Dojos générés par mois (limite de bon usage, aussi comprise dans le Pack IA).
- **Pack IA** : 45 € HT par mois. Il comprend l'analyse d'appels et les Dojos à la demande. Il inclut 20 analyses d'appels par mois (décidé le 24 novembre 2026), puis environ 1,50 € HT par analyse supplémentaire.

Coût estimé : moins d'1 € par appel analysé (transcription de 30 minutes, bilan et 3 Dojos), environ 0,05 € par Dojo.

**Parcours de l'analyse d'appel** : le manager envoie l'audio, l'IA le transcrit et l'analyse selon la matrice de l'entreprise, puis produit un bilan avec 3 points forts et 3 axes de travail. Chaque axe propose de générer un Dojo personnalisé.

**Règles (IA Act et RGPD, à faire valider par un juriste avant la mise en vente)** :

1. Avant l'envoi d'un audio, une case obligatoire : « Le client a été informé de l'enregistrement ».
2. L'IA ne fait que proposer. Le bilan et les notes suggérées sont marqués « Proposition IA » et n'entrent jamais seuls dans la matrice.
3. Le manager valide ou corrige chaque note avant qu'elle compte.
4. Le vendeur peut contester, compétence par compétence : il propose sa note avec une explication, le manager est prévenu et tranche. L'échange reste dans l'historique.
5. L'analyse porte uniquement sur les compétences de la matrice. Pas d'émotion, d'humeur ni de ton déduits de la voix (reconnaissance des émotions interdite au travail par l'IA Act).

### Options IA, partie 1 construite (24 novembre 2026)

- Colonne `organizations.ai_plan` (« aucune », « dojos », « pack_ia ») : seul le super admin la change, depuis la fiche entreprise (règle dans la base). Le paiement en ligne viendra plus tard.
- Table `ai_usage` : une ligne par Dojo généré ou appel analysé, comptée par mois à l'heure de Paris. Réservée au responsable et aux managers, impossible sans option active.
- La génération de Dojos par l'IA vérifie l'option et le compteur avant d'appeler l'IA, puis note l'usage.
- Le responsable voit son option et ses compteurs dans Paramètres › Fonctionnement.

### Dojos d'actualité et consignes IA (24 novembre 2026)

- Un Dojo est soit **de compétence** (sous-compétence obligatoire, règle dans la base), soit **d'actualité** : une nouveauté ou une consigne de l'entreprise, sous-compétence facultative. Le manager écrit « Ce qu'il faut savoir » (4 000 caractères au plus), affiché en tête du Dojo. L'IA s'appuie uniquement sur ce texte pour les règles de l'entreprise et écrit « [à compléter par le manager] » quand une information manque. Les Dojos d'actualité ont leur section en tête de la liste des Dojos.
- **Consignes IA** (super admin, Administration › Consignes IA) : la méthode suivie par l'IA et le Dojo modèle, choisi dans la bibliothèque. Chaque enregistrement crée une version (table `ai_instruction_versions`, sans modification ni suppression) ; la plus récente s'applique. On peut revenir à une version précédente ou aux consignes d'origine. La génération lit les consignes avec la clé serveur, après le contrôle du rôle de l'utilisateur et de l'option IA.

### Analyse d'appels (29 novembre 2026)

- **Parcours** : le manager (ou le responsable) envoie l'audio d'un appel depuis la fiche du commercial, onglet « Appels ». Case « Le client a été informé de l'enregistrement » obligatoire (contrainte dans la base). Transcription Mistral (Voxtral, intervenants séparés), puis analyse Claude selon la matrice active : résumé, 3 points forts avec une phrase citée, 3 axes avec un conseil, notes proposées.
- **Validation humaine (IA Act)** : les notes sont des propositions ; le manager retient (en corrigeant au besoin) ou écarte chacune, puis valide le bilan. Les notes retenues deviennent une évaluation validée du manager. Le bilan écrit par l'IA ne peut pas être modifié par un utilisateur (droits par colonne, écrit avec la clé serveur). L'IA a pour consigne de ne jamais juger émotions, ton, stress ou personnalité.
- **Qui voit quoi** : le commercial voit son bilan seulement une fois validé, sans le texte de l'appel (table séparée réservée au manager et au responsable). Un autre manager ne voit rien.
- **Fichier audio** : envoyé par le navigateur directement au stockage privé `appels` avec un lien signé à usage unique, créé par une server action après contrôle des droits et du Pack IA (un fichier de 100 Mo ne peut pas passer par une server action, limitée à quelques Mo sur Vercel). Supprimé à la validation et au plus tard après 30 jours (tâche quotidienne `/api/cron/rappels-cr`).
- **Traitement** : lancé après la réponse au manager (`after`, durée maximale 300 s), la page se recharge seule. Une nouvelle tentative après un échec ne recompte pas l'usage.
- **Axe de travail → Dojo** : le bouton ouvre « Nouveau Dojo » avec la sous-compétence et le sujet préremplis (le quota de Dojos s'applique).
- **Simulation** : `PL_AI_SIMULATION=1` (développement et tests automatiques) remplace transcription et analyse par un exemple ; jamais actif en production (`VERCEL_ENV`).
- **Mise en ligne** : il faudra une clé `MISTRAL_API_KEY` (compte Mistral) et `ANTHROPIC_API_KEY`.

### Analyse d'appels à deux (29 novembre 2026, remplace en partie la section précédente)

Demande du fondateur : le bilan de l'IA est un point de départ de discussion entre le manager et le commercial.

- **Qui envoie** : le manager (fiche du commercial) ou le commercial lui-même (« Ma progression » › « Mes appels » › « Envoyer un appel »), uniquement ses propres appels. Même case « client informé » obligatoire, même quota du Pack IA. L'usage est compté et lu avec la clé serveur après contrôle des droits, car le commercial ne lit pas le compteur de l'entreprise.
- **Qui est prévenu** : quand le bilan est prêt, la personne qui n'a pas envoyé l'appel reçoit un email (appel envoyé par le commercial → ses managers ; par le manager → le commercial).
- **Ce que voit le commercial** : tout, tout de suite (choix du fondateur) : résumé, points forts, axes, notes proposées par l'IA et texte de l'appel. Cela remplace « visible seulement une fois validé ».
- **Statut « À débriefer »** (anciennement « À valider »). Le commercial donne son regard : sa note (0 à 4) et un mot pour chaque sous-compétence, et ce qu'il retient de l'appel. Seul lui peut l'écrire, jusqu'à la validation (contrôlé dans la base).
- **Débrief** : le manager voit, pour chaque sous-compétence, l'IA, le commercial et sa décision côte à côte ; un écart de 2 points ou plus est signalé « à discuter ». Seul le manager retient ou écarte une note et valide (contrôlé dans la base).
- **Axe prioritaire** : à la validation, le manager choisit l'axe décidé ensemble (ou aucun) et une échéance facultative ; il devient une action du plan de progrès (origine « Analyse d'appel »). Le bouton Dojo reste sur chaque axe pour le manager.
- **Contestation** : elle est intégrée au débrief (le regard du commercial avant la décision). Un bouton de contestation pour les évaluations classiques n'est pas fait pour l'instant.
- **Suppression** : le commercial peut supprimer un appel qu'il a envoyé tant qu'il n'est pas validé.

### Passe de finition « apple-design » (30 novembre 2026)

Le fondateur a choisi d'appliquer le skill apple-design (principes de design d'Apple) à l'appli. Ce qui a changé :

- **Accueil du manager** : « Aujourd'hui » et une seule liste « À faire » (comptes rendus en retard, demandes, commerciaux à planifier), le nom en premier, l'action à droite. Les chiffres deviennent des repères calmes ; le rouge est réservé au retard. Export à côté du tableau de l'équipe.
- **Retour immédiat à l'appui** : boutons, lignes et cartes s'enfoncent légèrement dès qu'on appuie (désactivé si l'utilisateur réduit les animations).
- **Barres translucides sur téléphone** (barre du haut, menu du bas), opaques si l'utilisateur réduit la transparence.
- **Matrice sur téléphone** : chaque compétence est repliée, avec sa moyenne, une pastille par sous-compétence et « N à travailler » ; on l'ouvre d'un geste. Sur ordinateur, tout reste ouvert.
- **Onglets** : la rangée défile au doigt avec un fondu à droite, l'onglet ouvert est toujours visible, et changer d'onglet ne fait plus remonter la page.
- **Coachings** : statut sur la ligne du nom (la date ne se coupe plus), jours vides de la semaine en lignes compactes, flèches de semaine en icônes sur téléphone.
- **Actions en retard** : plus de carte rouge ni de pastille en double, la date en rouge suffit.
- Corrigés au passage : la page d'accueil débordait à droite sur téléphone ; les noms longs du radar étaient coupés.

### mobile-native et break-ui (30 novembre 2026)

- **mobile-native** : la page va jusque sous l'encoche (`viewport-fit=cover`) et les barres gardent leurs marges de sécurité ; le clavier réduit la page au lieu de la recouvrir ; plus de flash gris au toucher ni de délai de double-tap ; un appui long sur un bouton ne sélectionne pas son texte ; plus de « tirer pour rafraîchir » ; barre d'état blanche, comme l'en-tête. Le zoom reste autorisé (accessibilité). Les champs étaient déjà à 16 px (pas de zoom à la saisie). À vérifier sur un vrai téléphone.
- **break-ui** : `DEMO_DATA=pire node scripts/seed-demo.mjs` (ou la visite guidée lancée avec « pire ») remplit l'appli avec les pires données réalistes : nom d'entreprise et d'équipe très longs, « Marie-Charlotte de La Rochefoucauld-Montbel », « Jo Li », intitulé d'action de 140 caractères. Jamais pour une démonstration client. Corrigé : initiales « MR » et non « MD » (particules ignorées, lettres accentuées ou emoji gérés) ; « Jamais coaché » au lieu de « Coaching — » ; nom sur deux lignes au plus dans la liste de l'équipe ; « 1 coaching à venir » au singulier.

### Nouveau logo (4 décembre 2026)

Choisi par le fondateur parmi les pistes (canvas « Première Ligne — Pistes de logo », synthèse A) : trois joueurs penchés vers l'avant, de plus en plus grands, posés sur une ligne de terrain, avec un petit ballon ovale devant eux. Lecture : la progression, la poussée collective de la première ligne, et « là où ça se joue ». Le ballon est la seule touche de fluo ; sur fond clair il est cerclé de vert. Nom en Sora demi-gras, une ligne, approche resserrée (« Première Ligne »).

Fichiers : `components/brand/logo.tsx` (appli et site), `app/icon.svg` et `app/apple-icon.png` (onglet, écran d'accueil), `public/logo_*` (mêmes noms qu'avant), et toutes les déclinaisons dans `public/brand/` (symbole clair/foncé, versions horizontales au nom vectorisé, icône d'appli, logo LinkedIn 400 et 1024 px).

## Audits terrain (15 décembre 2026)

- **Besoin du fondateur** : un outil pour suivre la trame d'observation pendant les journées d'audit de l'offre « Solutions IA sur mesure », sans rien oublier, avec photos et fichiers, l'historique de tous les audits, et un dossier complet à donner à Claude (skill `conception-solution-ia`) pour trouver les pistes et démarrer le projet.
- **Où** : dans l'espace super admin (`/admin/audits`). Ces données ne concernent aucune entreprise cliente de l'application : six tables `field_audit*` réservées au super admin par la RLS, et un espace de stockage privé `audits` (liens d'envoi et de lecture signés par le serveur après contrôle des droits, comme pour les appels).
- **Trame** : contexte ; étapes observées avec 8 points (qui, geste, outil, données, temps, fréquence, irritants, bricolages) et pièces jointes par étape ; inventaire des outils (export et connexion possibles) ; irritants notés de 1 à 5 (temps perdu, fréquence, facilité) et classés par leur produit (1 à 125) ; idées tenues à part.
- **Enregistrement automatique** champ par champ (en quittant le champ) : rien ne se perd entre deux écrans. Pas de mode hors ligne en V1.
- **Un audit ne se supprime pas** : il passe en « terminé » ou « archivé ». Ses éléments (notes de travail) se suppriment librement.
- **Dossier** : Markdown généré (fonction pure `buildAuditDossier`), à copier ou télécharger. Les fichiers n'y sont que listés.
- **Reporté à un temps 2** (choix du fondateur) : restitution propre au dirigeant ; la dictée passe par le micro du clavier du téléphone.

## Fluidité sur téléphone (16 décembre 2026)

- Chaque page de l'espace connecté a un `loading.tsx` (squelette gris) : l'écran change dès le toucher, et Next précharge cette forme pour les liens visibles.
- Les changements de page entrent en fondu court (`template.tsx`, 220 ms), coupé si « réduire les animations » est activé.
- La barre d'onglets mobile devient une pilule flottante en verre dépoli ; la pastille fluo glisse vers l'onglet touché dès le toucher, avant la réponse du serveur.
- Manifeste PWA + `appleWebApp` : ajoutée à l'écran d'accueil, l'appli s'ouvre en plein écran sur `/espaces`.

## Audits terrain : prise de notes en flux (16 décembre 2026)

- Sur le terrain, l'audit se note en **frise** (mode terrain plein écran) : une étape = l'heure (prise par le serveur), trois mots, des étiquettes (Attente, Ressaisie, Irritant, Idée), des photos et des notes vocales. Tout s'applique à l'étape en cours ; « Étape suivante » en ouvre une nouvelle. La durée d'une étape = l'écart avec la suivante.
- Les notes vocales sont enregistrées dans l'espace privé de l'audit puis transcrites (Mistral, comme les appels). L'enregistrement reste si la transcription échoue.
- Le soir, les 8 points sont **pré-remplis par l'IA** (Anthropic) à partir des notes : seuls les points vides sont remplis, la durée mesurée passe avant celle de l'IA, les notes sont traitées comme des données (jamais comme des instructions). Chaque étape est ensuite **validée** à la main ; les étapes antérieures à cette version sont considérées comme validées.
- La restitution au dirigeant (frise, temps perdu, pistes) viendra dans un second temps, à part de l'outil de prise de notes.

## Audits terrain : parcours, relevés et leviers (16 décembre 2026)

- Trois façons de regarder un flux dans le même audit : la **vue parcours** (flux sur des jours ou des semaines : grandes étapes, volumes, pertes, délais, source de chaque chiffre), le **mode terrain** (frise en direct, utilisable comme « zoom » sur une étape du parcours) et les **relevés de journée** (toutes les N minutes, ce que fait la personne, pour la répartition d'une journée entière).
- Pertes entre deux étapes : saisies, sinon déduites des volumes. L'étape qui bloque : désignée à la main, sinon celle qui perd le plus, puis la plus lente.
- Les irritants se rangent dans un des **trois leviers** de Première Ligne : temps (gestes inutiles), volume (plus de clients), transformation (mieux transformer).
- Relevés : un signal sonore (et une vibration quand le téléphone le permet) à chaque relevé, écran gardé allumé tant que la page est ouverte.

## Audits terrain : un audit, plusieurs flux (16 décembre 2026)

- Un audit = un client. Dedans, autant de **flux** que nécessaire ; chaque flux a **une méthode**, choisie à sa création (« Nouveau flux ») : parcours sur plusieurs jours, observation en direct (frise) ou journée entière (relevés). Les trois méthodes ne sont plus des onglets.
- L'audit garde quatre onglets : Flux, Synthèse, Contexte et outils, Dossier. Les anciens liens d'onglets sont redirigés.
- Le « zoom terrain » d'une étape de parcours ouvre (ou crée) une observation en direct rattachée à cette étape.
- **Synthèse** : les flux font remonter des propositions (étapes étiquetées Irritant, Ressaisie, Attente ou Idée ; étape qui bloque ; activité inutile à 15 % ou plus d'une journée relevée). On les ajoute aux irritants ou aux idées, ou on les écarte ; une proposition traitée n'est plus reproposée. On peut toujours ajouter un irritant ou une idée à la main (vu hors flux).
- Le dossier pour Claude a une partie par flux. Les données déjà saisies ont été rangées dans des flux par la migration.
- Un audit peut être **supprimé** par le super admin (notes internes rattachées à lui seul) : il faut retaper le nom du client ; ses flux, notes, irritants, idées et fichiers sont effacés, et la suppression est journalisée. Archiver reste possible pour garder une trace.

## Design plus « premium » (16 décembre 2026)

- **Chiffre héros** : sur l'accueil (manager et responsable), la fiche d'un commercial et « Ma progression », la maîtrise s'affiche en grand sur fond vert, avec son évolution (30 jours pour une équipe ; depuis l'évaluation précédente pour un commercial) et une jauge en segments. Les autres indicateurs passent dans une bande discrète en dessous.
- **Échelle des notes** : 0-1 rouge, 2 ambre, 3 vert, 4 vert foncé de la marque (au lieu du bleu de la spec §6.4), pour une seule famille de couleurs. Couleurs d'alerte alignées (rouge plus foncé, lisible en petit texte).
- **Radar** : plus grand, libellés plus lisibles, et la balle fluo du logo posée sur la compétence la plus faible (rappelée dans la légende).

## Espace démo en production (16 décembre 2026)

- Une entreprise fictive « Concession Démo » (marquée `is_demo`) peut être créée en production par la mise en ligne (étape `demo`) : faux comptes `@demo.local` sans mot de passe ni boîte mail, aucun super admin créé, le super admin existant y est responsable. Relancer l'étape la recrée à neuf ; rien d'autre n'est touché.
- Elle sert à voir l'application comme un client et à la montrer aux prospects. Elle est signalée « Démo » dans l'administration et ne compte pas dans les indicateurs de la plateforme. Pour voir l'appli comme un manager ou un commercial, on utilise « Voir en tant que » depuis la fiche d'un utilisateur de cet espace.

## Étape 17 — Finitions de design (16 déc. 2026)

- Accueil personnalisé (« Bonjour / Bonsoir {prénom} », heure de Paris) ; page commercial « Ta progression, {prénom} ».
- Petit moment de réussite animé à la validation d'une évaluation et à la clôture d'un compte rendu (désactivé si l'appareil demande moins d'animations).
- États vides illustrés (trois joueurs, badge fluo).
- Recherche rapide Ctrl/⌘ K : pages, personnes suivies, compte.
- Mode sombre limité à l'appli connectée (les pages publiques restent claires). Choix dans « Mon profil » : Clair (par défaut), Sombre, Comme mon appareil ; gardé dans un cookie `pl-theme` sur l'appareil. Nouveaux jetons `ink`, `brand`, `link`, `on-forest` ; les fonds vert forêt et le fluo ne changent pas.

## Étape 18 — Micro-animations (16 déc. 2026)

Toutes courtes (≤ 650 ms), coupées si l'appareil demande moins d'animations (`lib/hooks/motion.ts`).

- Hero : le chiffre défile de 0 à sa valeur, les segments de la jauge se remplissent un par un.
- Notes 0 à 4 : le bouton s'enfonce au toucher, la couleur glisse, petite vibration sur téléphone. Passer d'une note < 3 à 3 ou 4 par rapport à l'évaluation précédente : pulsation verte et « Niveau 3 atteint » (`crossesMastery`).
- Radar : la forme part du centre et s'étire vers les notes.
- Plan de progrès : « C'est fait » dessine une coche, la carte s'efface avant de rejoindre « Faites ».
- Onglets : le soulignement glisse d'un onglet à l'autre.
- Listes (À faire, coachings, demandes, Dojos, appels, plan) : apparition en cascade, 30 ms d'écart.
- « À faire » du manager sur téléphone : glisser une ligne vers la gauche lance l'action (Rédiger, Planifier, Répondre), avec résistance et retour élastique. Ces lignes n'ont pas d'état « traité » en base : le geste ouvre l'action.
- « Ma progression » : « +X pts depuis ta dernière visite » si la maîtrise a monté depuis la dernière visite sur cet appareil (mémorisé localement).

## Étape 19 — Guide à télécharger (28 déc. 2026)

- Page publique `/guide` : le guide « Vos managers forment-ils vraiment vos vendeurs ? » contre prénom, entreprise, email (téléphone facultatif). Encart sur la page d'accueil.
- **Téléchargement immédiat**, sans email : pas besoin d'adresse professionnelle ni de Resend. Le PDF (`content/guide-premiere-ligne.pdf`) n'est pas dans `public` ; le lien contient un jeton propre à chaque contact. Pour changer le guide, remplacer ce fichier et `public/guide/couverture.webp`.
- **Accord pour être recontacté** : case non cochée et facultative, le guide n'en dépend pas (un accord forcé ne vaut rien, RGPD). Sans accord, le contact est visible mais sans bouton pour le joindre. La date de l'accord est gardée ; le super admin ne peut ni la modifier ni ajouter un contact.
- Table `guide_contacts` : fermée aux visiteurs et aux entreprises (RLS). Le visiteur n'ayant pas de compte, c'est la seule écriture faite avec la clé serveur sans utilisateur connecté : champs validés, champ piège contre les robots, 60 nouveaux contacts par heure au plus. Une adresse déjà connue n'écrase pas les coordonnées.
- Contacts supprimés après 3 ans sans échange (tâche du matin), ou à la demande depuis `/admin/contacts`.
- « Nous contacter » devient un appel au 06 35 18 13 62 tant que l'adresse contact@premiereligne-app.fr n'existe pas.
- Avant l'ouverture au public : mentions légales et confidentialité à compléter (SIREN après le Kbis), passage à Vercel Pro.

## Étape 20 — CRM du fondateur (28 déc. 2026)

- Outil interne, dans l'administration, réservé au super admin (RLS). L'accueil `/admin` devient « Aujourd'hui » ; l'ancien tableau de bord passe dans « Plateforme », avec les entreprises, modèles, consignes IA et journal.
- **Une entreprise, un dossier par activité** (« portefeuille ») : Formation, Solutions IA, Sites internet, Caleido, Ouvre-Moi. Étapes, relances et informations de chacun sont décrites dans `lib/domain/crm.ts`, pas en base : les changer ne demande pas de migration (sauf retirer une étape encore utilisée).
- Relances après un appel sans réponse : 3, 4 puis 7 jours (sites : 2 puis 5 ; partenaires et collabs : 3 puis 7), jamais le week-end, puis un mois de pause.
- **Devis faits dans Indy, suivis ici** : le CRM prépare les informations à copier et suit la réponse ; il ne produit aucun document légal. Relance 3 puis 7 jours après l'envoi. Le PDF du devis reste dans Indy.
- Un dossier livré se range dans le « Fichier clients » avec une date (3 mois, 6 mois, 1 an) : il revient seul dans « Aujourd'hui ».
- Un contact du guide qui accepte d'être rappelé crée sa fiche Formation « À appeler ». Les autres n'entrent pas dans le CRM.
- Dossiers perdus effacés après 3 ans (tâche du matin) ; suppression à la demande depuis la fiche.
- Page `/guide` fermée en production tant que `GUIDE_OPEN=1` n'est pas posé dans Vercel (`lib/features.ts`) : le CRM peut être mis en ligne avant.
- Ouvre-Moi : seules les collabs sont suivies pour l'instant. Les clients (particuliers) arriveront en reliant les deux applications.
- **Listes importées** (28 déc. 2026) : un prospect venu d'une liste n'a pas de date ; il attend dans son portefeuille, classé par priorité puis par nombre d'avis Google. Seuls les contacts ajoutés un par un arrivent dans « Aujourd'hui ». Filtres par activité et par zone. « Plateforme » s'appelle « Espaces clients ».
- **Points à aborder** (28 déc. 2026) : des listes courtes par activité et par moment, affichées selon l'étape, avec case et réponse enregistrées dans `crm_deals.details.points`. Libellés dans `lib/domain/crm.ts`.
- **Recherche, copie et maquette** (28 déc. 2026) : loupe sur téléphone, recherche par nom, ville, activité ou numéro (y compris les numéros notés dans les réponses). Copie CSV de toutes les fiches depuis « Portefeuilles ». Envoi de la maquette par SMS ou email déjà écrit : le message part du téléphone du fondateur, rien n'est envoyé par le site.
- **Script de vente** (31 déc. 2026) : un seul texte par activité, dans la table `crm_scripts` (super admin seulement). Le dépôt étant public, le texte n'est jamais écrit dans le code ni dans les tests. La fiche remplit les crochets ; ce qui manque reste surligné. Ses phrases 3 et 4 et sa deuxième version, si elles existent, sont dans `crm_deals.details`. L'heure de rappel annoncée fixe le rappel après l'envoi de la maquette.

## Fond du site (31 déc. 2026)

- Fond éclairci et rafraîchi à la demande du fondateur, qui trouvait l'os `#F4F2EE` vieillot : page `#FAFBF9`, aplats `#F1F4F0`, bordures `#E5E8E3`. Logo, texte clair sur vert forêt et mode sombre inchangés.
