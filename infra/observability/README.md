# SIEM local : Elasticsearch, Logstash, Kibana, Filebeat

Collecte les journaux de LabSphere **sur ce PC**, les affiche dans Kibana et
déclenche des alertes avec Elastic Security (SCRUM-97 et SCRUM-98). Rien n'est
déployé sur la VM Azure.

```text
7 conteneurs (journaux, accès) ──► Filebeat ──┐
Keycloak (connexions, rôles) ───► PostgreSQL ──┼─► Logstash ─► Elasticsearch ─► Kibana
Audit des six services ─────────► PostgreSQL ──┘   (masque)                     + SIEM
```

![Activité des utilisateurs](../../docs/screenshots/01-siem-activite-utilisateurs.jpg)

## Démarrer

Prérequis : Docker Desktop démarré, Python 3.12, Node 22.12 ou plus, et
environ 4 Go de mémoire libre **en plus** de l'application.

```powershell
# Application + SIEM
powershell -ExecutionPolicy Bypass -File infra/observability/start.ps1

# Commandes séparées, si l'application tourne déjà
py -3 infra/observability/siem.py up
py -3 infra/observability/siem.py status
py -3 infra/observability/siem.py down     # les données sont conservées
```

Il faut lancer l'application avec `start.ps1`, et non `start-all.ps1` seul : il ajoute
l'option `-SiemLogs`. Chaque conteneur écrit alors ses journaux dans son propre
dossier, `.labsphere-local/logs/services/<service>/`, que Filebeat lit en lecture
seule (`infra/local/compose.siem-logs.yaml`). Sans elle, UC-05 et UC-06 ne voient rien.
Si l'application tourne déjà en conteneurs, `start.ps1` les recrée avec cette option,
sans perte de données. Le mode `-Java` (débogage) n'est pas relié au SIEM.

Ouvrir <http://localhost:5601>, utilisateur `elastic`. Le mot de passe est dans
`.labsphere-local/labsphere-local-uca/siem/elastic_password` (ignoré par Git ; ne
pas le copier dans un message, un ticket ou une capture).

- Menu **Tableaux de bord** : « LabSphere : activité des utilisateurs » et
  « LabSphere : sécurité et santé ».
- Menu **Security > Détections > Alertes** : alertes des règles ci-dessous.

Pour tout arrêter : `siem.py down`, puis `infra/local/stop-all.ps1`.

## Données collectées

| Flux | Source | Contenu |
| --- | --- | --- |
| `logs-labsphere.identity-local` | Keycloak | connexions réussies ou refusées, déconnexions |
| `logs-labsphere.identity_admin-local` | Keycloak | rôles donnés, comptes créés |
| `logs-labsphere.audit-local` | 6 services | qui a créé, modifié ou archivé quoi |
| `logs-labsphere.access-local` | passerelle et services | méthode, chemin, code, durée |
| `logs-labsphere.heartbeat-local` | 7 services | un signe de vie par minute |
| `logs-labsphere.app-local` | 7 programmes Java | journaux techniques (format ECS) |
| `logs-labsphere.host-local` | SSH | connexions à la machine (simulées en local) |
| `logs-labsphere.parse_failure-local` | toutes | lignes illisibles ; doit rester vide |

## Règles de détection

| Règle | Déclenchement | Gravité |
| --- | --- | --- |
| UC-01 Force brute | 5 connexions refusées du même compte | haute |
| UC-02 Succès après échecs | 3 échecs puis une réussite du même compte | haute |
| UC-03 Heures inhabituelles | connexion réussie la nuit (20 h à 7 h) ou le dimanche | moyenne |
| UC-04 Attribution d'un rôle | tout rôle donné dans Keycloak | haute |
| UC-05 Accès refusés | 20 réponses 401/403 pour une adresse | moyenne |
| UC-06 Injection SQL ou XSS | motif connu dans l'adresse demandée ; une alerte par source et par type | haute |
| UC-07 Dépôts refusés | 5 fichiers refusés pour une adresse | moyenne |
| UC-08 Archivage massif | 5 archivages par le même compte | haute |
| UC-09 SSH root | toute tentative avec `root` | critique |
| UC-10 Redémarrage inattendu | démarrage sans arrêt propre depuis le démarrage précédent (24 h) | moyenne |
| UC-11 Service silencieux | aucun signe de vie pendant 3 minutes | haute |
| UC-12 Administration non autorisée | SSH réussi ou action Keycloak depuis un réseau non prévu | critique |

Elles s'exécutent chaque minute sur les 6 dernières minutes. La marche à suivre
est écrite dans chaque règle (`rules.json`, champ `note`). Au premier démarrage,
UC-04 signale la création des comptes de démonstration : c'est normal. De même, UC-10 signale
le redémarrage d'un PC éteint sans arrêter l'application, et UC-11 un arrêt volontaire.

Les heures, le fuseau et les réseaux d'administration se règlent avec `SIEM_WORK_HOURS`,
`SIEM_TIMEZONE` et `SIEM_ADMIN_NETWORKS` avant `siem.py up`.

## Tester

```powershell
# Sans Docker : configuration, règles, tableaux de bord (aussi dans la CI)
py -3 -B -m unittest discover -s infra/observability -p "test_*.py"

# Vraies connexions et requêtes, vers 127.0.0.1 seulement
py -3 infra/observability/simulate.py
```

La simulation doit finir par `SIEM_SIMULATION_PASSED`. Elle utilise le compte
`demo-siem-target` et laisse dans le stock local des produits `SIEM-*` archivés.
Elle arrête brutalement `notification-service`, qui redémarre en une vingtaine de secondes.
Les lignes SSH sont écrites par le script, car un PC n'expose pas de serveur SSH. Deux
événements sont aussi simulés : une connexion de nuit (UC-03) et un service muet (UC-11).

## Protection des données

- Ports ouverts sur `127.0.0.1` seulement ; mots de passe générés et jamais affichés.
- Logstash lit PostgreSQL avec `svc_siem` : lecture seule, colonnes choisies. Les
  valeurs avant/après de l'audit ne quittent pas PostgreSQL.
- Mots de passe, jetons et codes sont masqués avant le stockage. Un nom saisi pour
  un compte qui n'existe pas devient `compte-inconnu` : c'est parfois un mot de passe.
- Conservation : 14 jours. Ces journaux identifient des personnes ; réserver
  Kibana aux administrateurs.

## Limites

- **Ne pas exposer tel quel** : Elasticsearch et Kibana sont en HTTP. Un serveur
  partagé demande TLS, des comptes nominatifs et plus de mémoire que la VM actuelle.
- Les alertes restent dans Kibana. L'envoi par e-mail ou webhook demande une
  licence Elastic payante ou un outil comme ElastAlert 2.
- Les 12 cas de `docs/strategy/08-platform-tools-and-observability.md` sont couverts, sauf le
  lieu inhabituel : en local, toutes les adresses sont privées, donc sans pays.
- En local, la passerelle voit toutes les requêtes venir de la même adresse, celle du
  réseau Docker : UC-05 ne distingue pas les personnes.
- Les images officielles Elastic 9.5.9 contiennent des vulnérabilités connues, à
  revoir avant tout déploiement (voir le
  [journal](../../docs/journal/2027-01-02-siem-elk-local.md)).
- Testé sous Windows avec Docker Desktop seulement.

## Dépannage

| Problème | Solution |
| --- | --- |
| `Start the local application first` | lancer `start.ps1` |
| `Database grants failed` | chaque service doit avoir démarré une fois (tables d'audit) |
| `labsphere.access` reste à 0 | relancer `start.ps1` : l'application a été lancée sans `-SiemLogs` |
| `Un service Java tourne encore` | `infra/local/stop-all.ps1`, puis `start.ps1` |
| `Command unavailable or timed out` | Docker Desktop est surchargé : attendre, puis relancer `siem.py up` |
| Port 5601 ou 9200 occupé | définir `SIEM_KIBANA_PORT` ou `SIEM_ELASTICSEARCH_PORT` |
