# PR #31 — préparation du déploiement équipements

Tickets : SCRUM-76, SCRUM-77, SCRUM-78, SCRUM-80, SCRUM-102, SCRUM-122, SCRUM-123.
Cette procédure est le passage de relais à Lahsen pour la configuration Azure.
Une validation locale ne remplace pas le test de connexion publique après installation.

## 1. Configuration publique du frontend et Keycloak

Le build de production lit **`GET /auth-config.json` à l’exécution**, sans cache.
Il n’utilise aucun fallback localhost. Le fichier livré contient `{}` : tant que
l’opérateur n’a pas configuré l’environnement, la connexion affiche une erreur
et ne tente pas d’authentifier l’utilisateur sur son ordinateur. `npm run dev`
sur localhost/127.0.0.1 conserve le realm/client de démonstration et le port 8081.

Fichier public d’environnement (exemple à remplacer par l’origine retenue) :

```json
{
  "url": "https://labsphere.example/auth",
  "realm": "cac",
  "clientId": "labsphere-frontend-dev"
}
```

Ce JSON ne doit contenir **aucun secret client**. Le client SPA est public, code
d’autorisation + PKCE S256, direct-access grants désactivés. Les tokens restent
en mémoire. HTTPS est obligatoire dans un build de production ; les URL
localhost/127.0.0.1/::1 et les URL contenant des identifiants sont refusées.

Deux points de configuration opérateur, à coordonner avant la fusion :

1. Servir ce fichier via une location Nginx exacte `/auth-config.json`, par exemple
   `alias /srv/labsphere/config/frontend-auth.json;`, type `application/json`,
   réponse non mise en cache et lecture GET seulement. Le fichier doit être lisible
   par Nginx. Ou monter le JSON en lecture seule dans le conteneur frontend à
   `/usr/share/nginx/html/auth-config.json` via le manifeste contrôlé par l’opérateur.
   Ne pas éditer le bundle compilé ni compter sur une variable VITE ajoutée après build.
2. Configurer une URL Keycloak publique HTTPS et son routage. **Recommandation :
   même origine sous `/auth`** pour conserver la CSP `default-src 'self'` actuelle.
   L’edge actuel bloque `/realms` et ne publie pas `/auth` : ce prérequis doit être
   installé explicitement. N’exposer que les routes publiques du realm `cac` et les
   ressources nécessaires aux pages de connexion ; `/admin`, les endpoints de
   management et les ports bruts restent privés. Le hostname/path Keycloak et le
   proxy doivent correspondre exactement. Un domaine identité séparé exige une
   allowlist CSP `connect-src` explicite et les origines CORS du client Keycloak,
   pas une autorisation globale `*`.

Dans le client du realm, ajouter les redirections/logout de la seule origine
frontend retenue (racine et chemins nécessaires, avec query strings des filtres),
et son web origin exact. Garder les callbacks localhost dans le client local ou
un client dédié. Configurer l’audience access-token `labsphere-api`, les rôles
realm et le claim multivalué `pole_codes` administrable uniquement par l’admin.
Le script `infra/local/equipment_demo.py` concerne localhost, pas Azure.

## 2. PostgreSQL et Flyway

Prérequis : PostgreSQL 16, base `cac`, rôle dédié `svc_equipment` non-superuser,
CONNECT sur `cac`, schéma `equipment` appartenant à ce rôle. Le bootstrap
`infra/compose/postgres/init.sh` les crée **uniquement sur un volume vide**.
Sur la base existante, vérifier ces objets et leur propriétaire ; ne pas rejouer
le bootstrap et ne pas supprimer les volumes pour provoquer son exécution.

La migration embarquée `V1__equipment_register.sql` s’exécute au démarrage du
service avec Flyway et son identité SQL dédiée. Elle crée :

- `poles`, `types_equipements`, `code_sequences`, `equipements` et index ;
- `audit_entries` avec triggers anti-update/delete/truncate ;
- `outbox_events` (publication RabbitMQ encore à implémenter) ;
- `creation_requests` pour l’idempotence ; Flyway conserve sa table d’historique.

`create-schemas=false` et `clean-disabled=true`. Aucun exemple métier inséré.
Ne pas modifier une migration déjà appliquée, ni baseliner/réparer silencieusement
un schéma existant en conflit : analyser l’historique et créer une migration V2.
Faire une sauvegarde vérifiée avant la première migration de la base Azure.

## 3. Secrets et paramètres de service

| Paramètre | Valeur conteneur attendue / rôle |
| --- | --- |
| `EQUIPMENT_DB_URL` | `jdbc:postgresql://postgres:5432/cac?currentSchema=equipment` |
| `EQUIPMENT_DB_USER` | `svc_equipment` |
| `EQUIPMENT_SECRETS_DIR` | `/run/secrets/` (slash final requis par configtree) |
| Secret `equipment_db_password` | Montage `/run/secrets/equipment_db_password`, mot de passe du rôle existant |
| `EQUIPMENT_DB_PASSWORD` | Alternative par environnement ; prioritaire si définie, éviter une double configuration |
| `PORT` | `8080` dans le conteneur (8082 en lancement JAR local) |
| `OIDC_ISSUER_URI` | Issuer public exact du realm, p.ex. `https://labsphere.example/auth/realms/cac` |
| `OIDC_JWK_SET_URI` | Certificats internes, p.ex. `http://keycloak:8080/realms/cac/protocol/openid-connect/certs` ; adapter si le chemin Keycloak change |
| `OIDC_AUDIENCE` | `labsphere-api` |

Le secret source prévu par `delivery.py` est
`/srv/labsphere/config/secrets/equipment_db_password`. Vérifier sans l’imprimer
qu’il correspond au rôle PostgreSQL et que le montage est lisible par UID 10001.
Le répertoire hôte reste protégé. Aucun mot de passe, token ou compte de démo ne
doit entrer dans Git, le JSON frontend ou les logs de CI.

## 4. Gateway et contrôleur de livraison

La gateway reçoit les mêmes issuer/audience/JWK. Elle utilise
`EQUIPMENT_SERVICE_URL=http://equipment-service:8080` dans Compose, jamais son
propre localhost8082. Elle relaie `/api/v1/equipments` et
`/api/v1/equipment-references`, l’Authorization et les en-têtes métier sélectionnés
(ETag/If-Match/Idempotency-Key), avec limites de taille/délais et refus des redirects.
L’edge `/api/` reste same-origin ; ne pas contourner la validation JWT.

Le manifeste proposé dans `infra/delivery/delivery.py` inclut déjà les paramètres
DB, le montage secret et l’upstream équipements. **Son issuer par défaut est encore
celui du développement local** : l’opérateur doit adopter l’issuer public choisi
dans la configuration du contrôleur installé avant de promouvoir ce registre.
Fusionner la PR ne remplace pas automatiquement le contrôleur root installé.

Séquence coordonnée avec Lahsen :

1. Attendre la revue et la CI du commit exact ; conserver les scans OS/Brotli,
   l’isolation des conteneurs et les restrictions de branches de main.
2. Suspendre le timer de livraison et attendre la fin de l’exécution active pour
   éviter deux déploiements concurrents. Conserver la version/manifest précédent.
3. Revoir puis installer les seuls changements de contrôleur approuvés via la
   procédure `infra/delivery/README.md` ; configurer issuer, frontend, edge et
   Keycloak. Vérifier DB/secret avant de lancer le service migrateur.
4. Relancer la livraison de main accepté et vérifier l’historique Flyway V1,
   la disponibilité équipements/base, la gateway et les checks de promotion.
5. Depuis un navigateur sans Keycloak local ni tunnel : ouvrir un lien filtré,
   connexion, refresh du token, création autorisée, lecture technicien/prix masqué,
   refus d’écriture, reload, retour/avance navigateur et déconnexion.

## 5. Retour arrière

En cas d’échec, arrêter la promotion et revenir au manifeste/images acceptés
précédemment via la procédure opérateur. Conserver les données et tables V1 : un
rollback d’image ne supprime pas une migration. Toute restauration de sauvegarde
requiert coordination et prise en compte des écritures postérieures. Pas de
Flyway clean, DROP SCHEMA ni suppression de volume en guise de rollback.
