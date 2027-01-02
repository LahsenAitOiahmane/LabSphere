# SIEM local : Elasticsearch, Logstash, Kibana, Filebeat

Collecte les journaux de LabSphere **sur ce PC**, les affiche dans Kibana et
déclenche des alertes avec Elastic Security (SCRUM-97 et SCRUM-98). Rien n'est
déployé sur la VM Azure.

```text
Services Java + journal d'accès ──► Filebeat ──┐
Keycloak (connexions, rôles) ───► PostgreSQL ──┼─► Logstash ─► Elasticsearch ─► Kibana
Audit des six services ─────────► PostgreSQL ──┘   (masque)                     + SIEM
```

![Activité des utilisateurs](../../docs/observability/activite.jpg)

## Démarrer

Prérequis : Docker Desktop démarré, Java 21, Python 3.12, Node 22.12 ou plus, et
environ 4 Go de mémoire libre **en plus** de l'application.

```powershell
# Application + SIEM
powershell -ExecutionPolicy Bypass -File infra/observability/start.ps1

# Commandes séparées, si l'application tourne déjà
py -3 infra/observability/siem.py up
py -3 infra/observability/siem.py status
py -3 infra/observability/siem.py down     # les données sont conservées
```

Il faut lancer l'application avec `start.ps1`, et non `start-all.ps1` : il active
le journal d'accès HTTP. Sans lui, les règles UC-05 et UC-06 ne voient rien.

`start.ps1` lance les services Java **sans conteneur** (option `-Java`), car Filebeat
lit leurs fichiers journaux. Si les microservices tournent en conteneurs, lancer
d'abord `infra/local/stop-all.ps1` : leurs journaux ne sont pas encore collectés.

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
| `logs-labsphere.app-local` | 7 programmes Java | journaux techniques (format ECS) |
| `logs-labsphere.host-local` | SSH | connexions à la machine (simulées en local) |
| `logs-labsphere.parse_failure-local` | toutes | lignes illisibles ; doit rester vide |

## Règles de détection

| Règle | Déclenchement | Gravité |
| --- | --- | --- |
| UC-01 Force brute | 5 connexions refusées du même compte | haute |
| UC-02 Succès après échecs | 3 échecs puis une réussite du même compte | haute |
| UC-04 Attribution d'un rôle | tout rôle donné dans Keycloak | haute |
| UC-05 Accès refusés | 20 réponses 401/403 pour une adresse | moyenne |
| UC-06 Injection SQL ou XSS | motif connu dans l'adresse demandée | haute |
| UC-08 Archivage massif | 5 archivages par le même compte | haute |
| UC-09 SSH root | toute tentative avec `root` | critique |

Elles s'exécutent chaque minute sur les 6 dernières minutes. La marche à suivre
est écrite dans chaque règle (`rules.json`, champ `note`). Au premier démarrage,
UC-04 signale la création des comptes de démonstration : c'est normal.

## Tester

```powershell
# Sans Docker : configuration, règles, tableaux de bord (aussi dans la CI)
py -3 -B -m unittest discover -s infra/observability -p "test_*.py"

# Vraies connexions et requêtes, vers 127.0.0.1 seulement
py -3 infra/observability/simulate.py
```

La simulation doit finir par `SIEM_SIMULATION_PASSED`. Elle utilise le compte
`demo-siem-target` et laisse dans le stock local des produits `SIEM-*` archivés.
Les lignes SSH sont écrites par le script, car un PC n'expose pas de serveur SSH.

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
- 7 des 12 cas de `docs/strategy/08-platform-tools-and-observability.md` sont
  couverts. Manquent : lieu ou heure inhabituels, dépôts refusés répétés,
  redémarrage inattendu, absence de journaux, administration depuis une adresse
  non autorisée.
- En local, toutes les requêtes viennent de `127.0.0.1` : UC-05 ne distingue pas les
  personnes.
- Les images officielles Elastic 9.5.9 contiennent des vulnérabilités connues, à
  revoir avant tout déploiement (voir le
  [journal](../../docs/journal/2027-01-02-siem-elk-local.md)).
- Testé sous Windows avec Docker Desktop seulement.

## Dépannage

| Problème | Solution |
| --- | --- |
| `Start the local application first` | lancer `start.ps1` |
| `Database grants failed` | chaque service doit avoir démarré une fois (tables d'audit) |
| `labsphere.access` reste à 0 | arrêter l'application, puis la relancer avec `start.ps1` |
| `Command unavailable or timed out` | Docker Desktop est surchargé : attendre, puis relancer `siem.py up` |
| Port 5601 ou 9200 occupé | définir `SIEM_KIBANA_PORT` ou `SIEM_ELASTICSEARCH_PORT` |
