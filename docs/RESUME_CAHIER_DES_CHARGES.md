# Résumé du cahier des charges — Plateforme CAC-UCA
*(aide-mémoire pour la présentation à l'encadrant)*

## 1. En une phrase
Une plateforme web unique, sécurisée et traçable, qui suit **équipements, maintenances, étalonnages, stocks et historique complet de chaque appareil** du Centre d'Analyses et de Caractérisation (UCA), développée avec une chaîne **DevSecOps** complète par une équipe de 4.

## 2. Le problème et l'objectif
- Données dispersées, échéances (étalonnage, maintenance) détectées trop tard, stocks sans seuils, pas de vision des coûts.
- Objectif à terme : préparer l'accréditation **ISO/IEC 17025** (et BPL/GLP, ISO 9001).
- Résultat attendu : alertes automatiques **vert / orange / rouge**, fiche de vie par appareil, tableau de bord Directeur.

## 3. Périmètre fonctionnel (8 modules)
| Module | Contenu clé |
|---|---|
| M1 Équipements | Fiche unique, code normalisé `CAC-PÔLE-TYPE-NNN`, documents |
| M2 Fiche de vie | Chronologie complète, MTBF/MTTR, coût cumulé, « réparer ou remplacer » |
| M3 Maintenance | Préventif + correctif, criticité, alertes J-30 / dépassé |
| M4 Étalonnage | Mesures, écart, certificats PDF, décision de conformité |
| M5 Stocks | Produits chimiques, consommables, pièces ; **lien intervention → stock** |
| M6 Qualité | Non-conformités, actions correctives (absent des documents de départ) |
| M7 Tableau de bord | KPI, exports PDF/Excel |
| M8 Administration | Utilisateurs, rôles, **journal d'audit** |

5 profils (RBAC) : Directeur, Qualité, Responsable de pôle, Technicien, Utilisateur.
Priorisation **MoSCoW** : les *Must* sont à livrer en premier.

## 4. Architecture technique
- **Backend** : Spring Boot 3.5 / Java 21, **6 microservices** (equipment, maintenance, calibration, stock, document, notification) + API Gateway.
- **Frontend** : React 19 + Vite, Tailwind, Framer Motion / GSAP (animations au défilement), Recharts.
- **Données** : PostgreSQL (un schéma par service), RabbitMQ, MinIO (documents), Redis.
- **Sécurité** : Keycloak (OIDC, MFA, JWT), modélisation STRIDE, RFC 7807, en-têtes de sécurité.

## 5. DevSecOps (point fort du projet)
- **GitHub Actions** : build, tests, quality gates bloquantes sur chaque PR.
- **Qualité** : SonarQube, Checkstyle, SpotBugs, Oxlint/ESLint, couverture ≥ 80 %.
- **Sécurité** : SAST (CodeQL, Semgrep), SCA (Dependency-Check, Dependabot), secrets (Gitleaks), images (Trivy, Hadolint), SBOM (Syft), signature (Cosign), IaC (Checkov), **DAST (OWASP ZAP)**.
- **IaC** : Terraform pour OCI ; déploiement Docker Compose ; staging automatique, production sur tag avec approbation.

## 6. Infrastructure OCI
- Offre **Always Free** : 2 VM Ampere ARM (appli / observabilité) + stockage objet pour les sauvegardes chiffrées.
- Images Docker **multi-architecture (arm64)** ; TLS Let's Encrypt via Traefik ; SSH par VPN/bastion.
- Sauvegarde quotidienne, restauration testée (RPO 24 h, RTO 4 h).

## 7. SIEM / ELK
- Collecte (Filebeat) → Logstash → Elasticsearch → Kibana + Elastic Security.
- **12 cas de détection** (force brute Keycloak, élévation de rôle, injection, suppression massive d'étalonnages, SSH root…).
- Alertes e-mail/webhook + création de ticket Jira ; Prometheus/Grafana pour les métriques ; Wazuh en option.

## 8. Gestion de projet
- **Scrum** : 8 sprints de 2 semaines (16 semaines), sprint 0 = fondations CI/CD + infra + service squelette.
- **Jira** : projet `CAC`, 10 epics, workflow relié à GitHub, burndown, vélocité, DoR/DoD.
- Rôles : Scrum Master/Back, Back senior, Front, DevSecOps (revue croisée obligatoire).

## 9. Ce que nous avons corrigé par rapport aux documents de départ
1. 5 profils (fonctionnel) vs 4 rôles (technique) → **5 rôles**.
2. Trois formats de code équipement → **un seul** : `CAC-PÔLE-TYPE-NNN`.
3. Mot de passe stocké dans la table `utilisateurs` → **supprimé**, auth déléguée à Keycloak.
4. Règle des feux incohérente (maintenance prévue orange vs en cours rouge) → **règle unifiée**.
5. `INT` vs `BIGSERIAL` → **BIGINT** partout.
6. Spring Boot 3.2.3 ancien → **3.5.x** ; versions front (React 19.2.8, Vite 8.3.0…) **à vérifier** avant gel.
7. Guide d'architecture = monolithe ; demande = microservices → **microservices + plan de repli**.
8. Manquaient : non-conformités, audit immuable, sauvegarde, RGPD/loi 09-08, exigences non fonctionnelles, tests, risques, planning, budget.

## 10. Risques principaux
| Risque | Mesure |
|---|---|
| Capacité ARM OCI indisponible | Plusieurs régions, VM AMD de secours, env. local complet |
| Complexité microservices (4 personnes) | Service squelette au sprint 0, fusion possible de services |
| ELK gourmand en mémoire | Limites JVM, rétention courte, VM dédiée |
| Données initiales hétérogènes | Import Excel contrôlé, validation avec le CAC |
| Retard | MoSCoW, priorité aux *Must* |

## 11. Questions à poser à l'encadrant
1. Hébergement cloud public (OCI) accepté pour les données du CAC, ou hébergement UCA exigé ?
2. L'accréditation ISO/IEC 17025 est-elle un objectif immédiat (priorité M4/M6) ?
3. Qui est le Product Owner côté CAC, et quelle disponibilité par sprint ?
4. Peut-on obtenir les fichiers Excel réels dès le sprint 1 ?
5. Calendrier officiel (début, soutenance) pour ajuster le nombre de sprints ?
6. Microservices obligatoires, ou monolithe modulaire accepté comme repli ?
7. Interface bilingue français / arabe ?

## 12. Conclusion à dire
> Périmètre ambitieux mais réaliste : priorisation MoSCoW, sprint 0 pour sécuriser les fondations, qualité et sécurité automatisées, supervision SIEM, et un livrable directement utile au CAC pour son accréditation.
