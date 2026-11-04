# 4 novembre 2026 — refonte visuelle du frontend

## Interface

- Navigation bleu encre, accents turquoise, icônes SVG et fil d’Ariane.
- Écran d’entrée illustré, cartes de synthèse issues des données réelles,
  badges d’état, filtres et formulaires harmonisés.
- Adaptation mobile avec navigation sur deux colonnes, formulaire sur une
  colonne et défilement horizontal limité au tableau.
- Respect de la préférence de réduction des animations et focus clavier visible.

## Vérifications

- 33 tests frontend réussis après refonte ; build TypeScript/Vite, lint et
  vérification Prettier réussis.
- Captures Edge Windows inspectées : entrée, registre connecté, création sur
  mobile, module maintenance et page santé.
- Aucun débordement horizontal de la page à 320, 390, 768 et 1440 pixels pour
  l’entrée, maintenance, santé et les exemples. Registre connecté avec formulaire
  de création vérifié également à 390 pixels.
- Parcours réel Edge réexécuté avec succès : connexion Keycloak, référentiels,
  création, persistance après rechargement, lecture technicien/prix masqué,
  modification et archivage (`EQUIPMENT_BROWSER_PASSED`).
- Le serveur Vite a dû être redémarré : son ancienne instance ne détectait pas
  les changements de sources sur le disque Windows monté dans WSL.

Les captures restent dans `.labsphere-local/`, ignoré par Git. Les autres modules
indiquent leur état de développement. La page santé affiche un état indisponible
lorsque ses mesures ne sont pas accessibles ; la vérification visuelle ne valide
pas la disponibilité de tous les services.
