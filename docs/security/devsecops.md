# DevSecOps : ce qui est en place et ce qui reste

Date : 2027-01-02. Vue d'ensemble pour l'équipe et le rapport. Les risques sont détaillés dans le
[modèle de menaces](threat-model.md).

## En place

| Étape | Pratique | Où | Preuve |
| --- | --- | --- | --- |
| Concevoir | Modèle de menaces STRIDE | PC | [threat-model.md](threat-model.md) |
| Coder | Relecture et PR obligatoires pour `main` | GitHub | [règles de branche](../github/branch-access-policy.md) |
| Vérifier le code | Tests, couverture ≥ 80 %, SpotBugs, Semgrep, Gitleaks | CI | [capture](../screenshots/10-ci-github.jpg) |
| Vérifier les dépendances | Trivy, `npm audit`, Dependabot | CI | [ci.yml](../../.github/workflows/ci.yml) |
| Vérifier l'infrastructure | Scan Trivy des Dockerfiles, tests des fichiers Compose | CI et PC | [capture](../screenshots/06-controles-locaux.jpg) |
| Construire | Images épinglées, sans root ; scan, SBOM et signature | PC | [contrôles locaux](../../infra/security/README.md) |
| Tester l'application | 8 parcours E2E, attaque OWASP ZAP, charge k6 | PC | captures [ZAP API](../screenshots/07-zap-api.jpg), [ZAP site](../screenshots/08-zap-site.jpg) |
| Surveiller | ELK et SIEM, 12 règles de détection | PC | [SIEM local](../../infra/observability/README.md), [capture](../screenshots/03-siem-alertes.jpg) |
| Récupérer | Sauvegarde chiffrée et restauration essayée | PC | [journal](../journal/2027-01-02-controles-securite-locaux.md) |

Les contrôles longs restent sur le PC pour garder une CI courte. GitHub ne les impose pas : l'auteur
lance `py -3 infra/security/check.py` avant sa pull request et y colle le résultat.

## Ce qui reste

| Priorité | Pratique | Où |
| --- | --- | --- |
| 1 | MFA pour DIRECTEUR et QUALITE, règle de mot de passe | Keycloak, en local |
| 1 | Limite de débit dans la gateway | en local |
| 1 | Tables d'audit retirées aux services | PostgreSQL, en local |
| 1 | Plus de push direct qui contourne les règles de `mohamed` | GitHub, par Lahsen |
| 1 | Copie de la sauvegarde et de sa clé hors du PC | chaque semaine |
| 2 | Envoi des alertes, plan d'incident, rotation des secrets | en local |
| 2 | Gitleaks avant chaque commit, ZAP avec tous les rôles | en local |
| 2 | Prometheus et Grafana | en local |
| 3 | Images signées dans un registre, OpenTofu, environnement de test, approbation et retour arrière | si déploiement |
| 3 | TLS entre les composants, gestionnaire de secrets, antivirus sur les dépôts | si déploiement |
| 3 | Nouvelle version des images Elastic : failles connues, dont une critique dans celle de Logstash | avant tout déploiement |
