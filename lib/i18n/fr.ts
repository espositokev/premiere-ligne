/**
 * Textes affichés de l'application (§12.3).
 * Le code est en anglais, tout ce que l'utilisateur lit est ici, en français.
 */
export const fr = {
  brand: {
    name: "Première Ligne",
    tagline: "On forme là où ça se joue.",
  },
  home: {
    titleStart: "Faites progresser vos vendeurs,",
    titleHighlight: "là où ça se joue",
    lead: "Première Ligne forme vos équipes commerciales et vos managers sur le terrain. Entre deux sessions, l'application suit chaque vendeur : évaluations, coachings, plan d'action et Dojos.",
    login: "Se connecter",
    contact: "Nous appeler",
    callAt: "Appelez le",
    guideTitle: "Vos managers forment-ils vraiment vos vendeurs ?",
    guideText:
      "Un test de 10 questions pour regarder ce qui se passe chez vous, une semaine ordinaire. Gratuit, 10 minutes.",
    guideAction: "Recevoir le guide",
    methodTitle: "Une méthode en trois temps",
    methodLead:
      "Le manager mesure, accompagne sur le terrain, puis fait répéter. Le vendeur voit sa progression à chaque étape.",
    pillars: [
      {
        title: "Évaluer",
        text: "Une matrice de compétences claire, notée de 0 à 4, avec l'avis du manager et celui du vendeur côte à côte",
      },
      {
        title: "Coacher",
        text: "Un coaching terrain préparé en quelques secondes et un compte rendu rédigé sur place, depuis le téléphone",
      },
      {
        title: "S'entraîner",
        text: "Des Dojos prêts à l'emploi, proposés automatiquement sur les compétences à travailler",
      },
    ],
    preview: {
      name: "Léo Bernard",
      role: "Vendeur · Concession de Lyon",
      mastery: "Maîtrise",
      change: "+25 pts depuis août",
      stepsLabel: "Maîtrise à chaque évaluation",
      skillsTitle: "Compétences travaillées",
      next: "Prochain coaching",
      nextWhen: "Jeudi 9 h 00 · Découverte des besoins",
    },
  },
  contact: {
    phone: "06 35 18 13 62",
    phoneHref: "tel:+33635181362",
  },
  guide: {
    metaTitle: "Le test : vos managers forment-ils vraiment vos vendeurs ?",
    metaDescription:
      "Un guide de 8 pages pour dirigeants et directeurs commerciaux : 10 questions pour voir ce qui se passe vraiment entre vos managers et vos vendeurs.",
    title: "Vos managers forment-ils vraiment vos vendeurs ?",
    lead: "8 pages pour dirigeants et directeurs commerciaux. Vous répondez à 10 questions, votre manager et un vendeur aussi. L'écart entre les réponses vous dira par où commencer.",
    points: [
      "Un test noté sur 20, à remplir en quelques minutes",
      "Quatre habitudes courantes, et ce qu'elles donnent vraiment",
      "Un exercice de 20 minutes à essayer cette semaine",
    ],
    coverAlt: "Couverture du guide « Vos managers forment-ils vraiment vos vendeurs ? »",
    formTitle: "Où en êtes-vous ?",
    formLead: "Le guide se télécharge tout de suite après.",
    firstName: "Prénom",
    company: "Entreprise",
    email: "Email professionnel",
    phone: "Téléphone (facultatif)",
    consent:
      "J'accepte que Première Ligne me recontacte au sujet de la formation de mes équipes. Facultatif : le guide se télécharge dans tous les cas.",
    submit: "Recevoir le guide",
    pending: "Un instant…",
    privacyStart:
      "Vos coordonnées servent à vous donner accès au guide et, avec votre accord, à vous recontacter. Elles ne sont ni vendues ni partagées.",
    privacyLink: "En savoir plus",
    readyTitle: "Votre guide est prêt",
    readyText:
      "Commencez par la page 3, puis faites remplir le test à un manager et à un vendeur, chacun de son côté.",
    download: "Télécharger le guide (PDF)",
    question: "Une question ? Appelez-moi au",
    tooMany: "Trop de demandes en ce moment. Réessayez dans une heure ou appelez-nous.",
  },
  legal: {
    notice: "Mentions légales",
    privacy: "Politique de confidentialité",
    terms: "Conditions générales d'utilisation",
    toComplete: "[À COMPLÉTER]",
    draftWarning:
      "Ce document est un modèle. Les zones [À COMPLÉTER] doivent être remplies avant la mise en production.",
    backHome: "Retour à l'accueil",
  },
  levels: {
    none: "Non évaluée",
    0: "Ne connaît pas",
    1: "Connaît la théorie, ne l'applique pas encore",
    2: "Applique, avec des axes d'amélioration",
    3: "Maîtrise, résultats réguliers",
    4: "Expert, capable de transmettre",
  },
} as const;
