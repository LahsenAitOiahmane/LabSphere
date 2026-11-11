export const fr = {
  brand: 'LabSphere',
  institution: 'Centre d’Analyses et de Caractérisation',
  navigation: 'Modules du laboratoire',
  skip: 'Aller au contenu',
  environment: 'Environnement de développement',
  title: 'Registre du laboratoire',
  description:
    'Équipements, interventions et preuves de conformité dans un même espace.',
  connection: 'Connexion API non configurée',
  connectionDetail:
    'Cette interface est un socle de développement. Elle ne contient pas de données du laboratoire.',
  next: 'Prochaine étape',
  nextDetail:
    'Le registre équipements est connecté. Les parcours maintenance, étalonnage, stock et documents constituent les prochains incréments.',
  emptyTitle: 'Le module est prêt à être développé',
  emptyDescription:
    'Les formulaires et les données métier seront ajoutés après la connexion sécurisée à l’API.',
  footer: 'CAC-UCA · Traçabilité et suivi du laboratoire',
  modules: [
    {
      id: 'overview',
      name: 'Vue d’ensemble',
      detail: 'Comprendre la chaîne de preuve et ouvrir le bon module.',
    },
    {
      id: 'dashboard',
      name: 'Tableau de bord',
      detail: 'Piloter le parc, les échéances, les stocks et les coûts.',
    },
    {
      id: 'equipment',
      name: 'Équipements',
      detail: 'Identifier chaque appareil et retracer sa fiche de vie.',
    },
    {
      id: 'maintenance',
      name: 'Maintenance',
      detail: 'Planifier les interventions et documenter les opérations.',
    },
    {
      id: 'calibration',
      name: 'Étalonnages et qualité',
      detail: 'Suivre les mesures, certificats et non-conformités.',
    },
    {
      id: 'stock',
      name: 'Stocks',
      detail: 'Tracer les lots, consommables et mouvements.',
    },
    {
      id: 'document',
      name: 'Documents',
      detail: 'Conserver les versions et les preuves associées.',
    },
    {
      id: 'notification',
      name: 'Alertes',
      detail: 'Retrouver les échéances et actions à traiter.',
    },
  ],
} as const;
