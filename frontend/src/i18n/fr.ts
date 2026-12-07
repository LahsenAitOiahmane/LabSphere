import { t } from './index';
export const fr = {
  brand: 'LabSphere',
  institution: t('Centre d’Analyses et de Caractérisation'),
  navigation: t('Modules du laboratoire'),
  skip: t('Aller au contenu'),
  environment: t('Environnement de développement'),
  title: t('Registre du laboratoire'),
  description: t(
    'Équipements, interventions et preuves de conformité dans un même espace.',
  ),
  connection: t('Connexion API non configurée'),
  connectionDetail: t(
    'Cette interface est un socle de développement. Elle ne contient pas de données du laboratoire.',
  ),
  next: t('Prochaine étape'),
  nextDetail: t(
    'Le registre équipements est connecté. Les parcours maintenance, étalonnage, stock et documents constituent les prochains incréments.',
  ),
  emptyTitle: t('Le module est prêt à être développé'),
  emptyDescription: t(
    'Les formulaires et les données métier seront ajoutés après la connexion sécurisée à l’API.',
  ),
  footer: t('CAC-UCA · Traçabilité et suivi du laboratoire'),
  modules: [
    {
      id: 'overview',
      name: t('Vue d’ensemble'),
      detail: t('Comprendre la chaîne de preuve et ouvrir le bon module.'),
    },
    {
      id: 'dashboard',
      name: t('Tableau de bord'),
      detail: t('Piloter le parc, les échéances, les stocks et les coûts.'),
    },
    {
      id: 'equipment',
      name: t('Équipements'),
      detail: t('Identifier chaque appareil et retracer sa fiche de vie.'),
    },
    {
      id: 'maintenance',
      name: t('Maintenance'),
      detail: t('Planifier les interventions et documenter les opérations.'),
    },
    {
      id: 'calibration',
      name: t('Étalonnages et qualité'),
      detail: t('Suivre les mesures, certificats et non-conformités.'),
    },
    {
      id: 'stock',
      name: t('Stocks'),
      detail: t('Tracer les lots, consommables et mouvements.'),
    },
    {
      id: 'document',
      name: t('Documents'),
      detail: t('Conserver les versions et les preuves associées.'),
    },
    {
      id: 'notification',
      name: t('Alertes'),
      detail: t('Retrouver les échéances et actions à traiter.'),
    },
    {
      id: 'audit',
      name: t('Journal d’audit'),
      detail: t('Consulter les traces immuables et exporter les preuves.'),
    },
  ],
} as const;
