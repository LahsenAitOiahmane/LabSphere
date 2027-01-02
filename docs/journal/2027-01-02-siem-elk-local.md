# SIEM local : ELK et Elastic Security

Date : 2027-01-02 (Africa/Casablanca). Branche : `mohamed`, à partir de
`fdb712f`, puis rebasé sur `e93676c`. Tickets : SCRUM-97 (collecte ELK en local), SCRUM-98 (règles SIEM).
Aucun déploiement, aucun code Java ou React modifié ; seul le proxy de
développement de Vite change.

## Demande et décisions

- L'utilisateur (MAITO / `mohamed`) demande ELK pour visualiser l'activité des
  utilisateurs et un SIEM pour les autres journaux, en local, avec des captures.
- **Une seule pile** : le SIEM (Elastic Security) est intégré à Kibana.
- **En local seulement** : la pile occupe environ 3,5 Go, trop pour la VM Azure de
  16 Go qui héberge et compile déjà l'application.
- **Logstash conservé**, comme le demande SCRUM-97 : il lit aussi les journaux
  d'audit et les événements Keycloak dans PostgreSQL.
- **Elastic 9.5.9** plutôt que 9.6.0, qui venait de sortir. Images épinglées par empreinte.

## Fichiers ajoutés ou modifiés

- `infra/observability/` : pile Compose, pipeline, `siem.py` (démarrage, comptes,
  import), `dashboards.py`, `rules.json`, `simulate.py`, tests, `start.ps1`, README.
- `frontend/vite.config.ts` : proxy local, voir plus bas.
- `.github/workflows/ci.yml` : tests hors ligne du SIEM dans **Platform safety**.
- `docs/screenshots/` : captures. `README.md`, `docs/guide-installation.md`
  et `docs/demo-soutenance.md` : liens.

## Défauts trouvés pendant les essais et corrigés

| Défaut | Correction |
| --- | --- |
| Les injections SQL n'étaient pas détectées quand les espaces sont codés `+` | décodage du `+` ; la simulation exige maintenant 3 alertes |
| `event.original` gardait une copie non masquée des requêtes | champ supprimé avant le stockage |
| Contrôle de santé de Filebeat trop lent (plus de 10 s) | contrôle HTTP interne |

## Validation

| Contrôle | Résultat |
| --- | --- |
| `py -3 infra/observability/siem.py up` | 4 conteneurs sains, 20 objets Kibana, 7 règles actives |
| `py -3 infra/observability/simulate.py` | **7 règles sur 7 déclenchées**, en moins d'une minute après les attaques |
| Jeton et mot de passe placés dans une requête | masqués ; valeur introuvable dans Elasticsearch |
| `svc_siem` : lire les valeurs avant/après ou le stock, supprimer l'audit | **refusé** par PostgreSQL |
| `siem.py down` puis `up` | mêmes nombres d'événements : ni perte, ni doublon |
| Lignes illisibles | 0 |
| `unittest` : `infra/observability` / `build-config` / `infra/delivery` / `infra/local` | 7 / 64 / 32 / 31 tests **OK** (4 ignorés sous Windows) |
| Parcours E2E `frontend/e2e/run-all.mjs` | **8 sur 8** après la correction ci-dessous (5 avant) |
| Frontend : `typecheck`, `lint`, `format:check`, `build`, Vitest | **OK**, 285 tests |

![Alertes du SIEM](../screenshots/03-siem-alertes.jpg)

![Sécurité et santé](../screenshots/02-siem-securite-sante.jpg)

![Règles de détection](../screenshots/04-siem-12-regles.jpg)

## Enregistrement impossible en local : corrigé

Les premiers essais E2E donnaient 5 parcours sur 8 : en local, la passerelle répondait
403 `Invalid CORS request` à toute écriture faite dans le navigateur. Depuis l'ajout du
filtre `GatewayCorsConfiguration` pour l'application mobile (`9edbd90`), elle compare
l'origine à l'en-tête `Host`, que le proxy de Vite réécrivait.

Correction dans `frontend/vite.config.ts` : `changeOrigin: false` garde l'en-tête du
navigateur, comme Nginx sur la VM. Le filtre CORS n'est pas modifié ; une origine
étrangère reçoit toujours 403.

## Adaptation aux conteneurs (SCRUM-91)

Les microservices tournent maintenant chacun dans un conteneur, sans fichier journal.

- `infra/local/compose.siem-logs.yaml`, activé par `-SiemLogs` : chaque conteneur écrit
  dans son propre dossier, lu par Filebeat. Le socket Docker n'est pas utilisé.
- Chaque ligne d'accès commence par le nom du service, pour que Filebeat ne confonde pas
  deux fichiers dont les premiers octets seraient identiques.
- Défaut trouvé : `siem.py up` gardait l'ancienne configuration de Filebeat et de Logstash.
  Une empreinte de la configuration force maintenant leur redémarrage.
- Vérifié sur les vraies images : 7 conteneurs sains, journaux reçus des 7 services,
  7 règles sur 7 déclenchées, 0 ligne illisible.

## Sécurité et limites

- Les lignes SSH (UC-09) sont simulées ; les autres attaques sont de vraies
  requêtes, vers `127.0.0.1` seulement.
- Trivy 0.77.0 trouve des vulnérabilités **hautes** dans les quatre images Elastic
  (`krb5-libs`, `sqlite-libs`, `ws`, `node-forge`…) et une **critique** dans celle de
  Logstash (`debug` 0.2.1, CVE-2026-162279). Elles viennent de l'éditeur. Risque limité
  ici, car les ports restent sur `127.0.0.1` ; ne pas déployer sans nouvelle version.
- Ces images ne sont pas scannées par la CI.
- Pas de TLS, pas d'envoi d'alertes par e-mail. Les 5 cas manquants ont été ajoutés ensuite :
  [contrôles locaux](2027-01-02-controles-securite-locaux.md).

## Rollback

`py -3 infra/observability/siem.py down`, puis `git revert` du commit. L'application ne
dépend pas du SIEM. Le rôle `svc_siem` et le compte `demo-siem-target` restent dans la
base locale ; ils n'existent pas sur Azure.
