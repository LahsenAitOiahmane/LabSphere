# Guide d'installation LabSphere (poste local)

Ce guide installe **toute l'application sur un PC** pour développer, tester ou
faire une démonstration. Il remplace la lecture croisée du README, de
`infra/local/README.md` et de `docs/equipment-demo.md`. Le déploiement Azure
est décrit à part (voir la fin du guide).

Aucune donnée réelle du laboratoire n'est utilisée : les comptes et les
appareils sont fictifs, et les mots de passe sont générés sur votre PC.

## 1. Ce que vous allez lancer

```text
Navigateur  →  site React (Vite) :5173  →  API gateway :8080
                                             ├─ équipements    :8082
                                             ├─ maintenance    :8083
                                             ├─ étalonnages    :8084
                                             ├─ stocks         :8085
                                             ├─ documents      :8086
                                             └─ notifications  :8087
Un conteneur par service : la gateway et les 6 microservices. Seule la gateway est
                    joignable depuis le PC ; 8082 à 8087 restent internes à Docker.
Autres conteneurs : Keycloak :8081 (connexion), PostgreSQL :15432,
                    RabbitMQ :15673 (admin :15672), Redis :16379
Capture des e-mails (test) : SMTP :1025, boîte lisible sur http://localhost:8025
```

Exemple : quand un technicien utilise 2 pièces pour réparer une pompe, la
maintenance (8083) publie un message dans RabbitMQ et le service stocks (8085)
retire les 2 pièces. De même, une panne ou un étalonnage non conforme crée une
alerte dans le service notifications (8087), qui peut envoyer un e-mail. C'est
pourquoi tous ces éléments doivent tourner.

## 2. Prérequis

| Outil          | Version                                   | Vérifier avec     |
| -------------- | ----------------------------------------- | ----------------- |
| Git            | récent                                    | `git --version`   |
| Java (JDK)     | **21**, pour les tests Java ou `-Java`    | `java -version`   |
| Node.js        | 22.12 ou plus (24 en CI)                  | `node --version`  |
| Python         | 3.12 ou plus                              | `py -3 --version` |
| Docker Desktop | moteur **Linux** (pas Windows containers) | `docker info`     |

Prévoir environ 8 Go de RAM libres et quelques Go de disque (images Docker).
Si `java -version` affiche 25, installez ou sélectionnez un JDK 21.

Pour régénérer la documentation de l'API uniquement : `py -3 -m pip install pyyaml`.

## 3. Récupérer le code

```powershell
git clone https://github.com/LahsenAitOiahmane/LabSphere.git
cd LabSphere
git switch <votre-branche>
```

Le dépôt est privé : il faut avoir été invité. Chaque membre travaille sur sa
branche (`sultan`, …) ; seule l'équipe d'intégration fusionne dans `main`.

## 4. Démarrer tout en une commande (Windows)

Depuis la racine du dépôt :

```powershell
powershell -ExecutionPolicy Bypass -File infra/local/start-all.ps1
```

Le script fait, dans l'ordre :

1. lance Docker Desktop s'il est arrêté ;
2. vérifie qu'aucun autre projet n'occupe les ports de LabSphere ;
3. démarre PostgreSQL, Keycloak, RabbitMQ et Redis (secrets générés au premier
   lancement, jamais affichés) ;
4. démarre la capture des e-mails de test, prépare les files RabbitMQ, puis
   construit et démarre **un conteneur par microservice** (`infra/local/apps.py`).
   La compilation se fait dans Docker ;
5. crée les 5 comptes de démonstration (sans toucher un compte existant) ;
6. installe les dépendances du site si besoin et lance Vite.

Il se termine par `Tout est prêt : http://localhost:5173`. Les journaux sont
dans `.labsphere-local\logs\` (ignoré par Git).

Options :

- `-SiemLogs` : les conteneurs écrivent aussi les fichiers lus par le
  [SIEM local](../infra/observability/README.md) ; `infra/observability/start.ps1` l'ajoute.
- `-Java` : lance les services Java sans conteneur, par exemple pour les déboguer
  (JDK 21 nécessaire). Ajouter `-Build` pour les recompiler.
- `-Project <nom>` : autre jeu de données isolé. Par défaut
  `labsphere-local-uca`.

Premier lancement : comptez 10 à 20 minutes (téléchargement des images et
compilation). Les suivants : 1 à 2 minutes.

## 5. Se connecter

Ouvrez **http://localhost:5173** (écrivez `localhost`, pas `127.0.0.1` :
Keycloak refuse l'autre adresse), puis **Se connecter**.

| Compte                      | Rôle                | Pôle   |
| --------------------------- | ------------------- | ------ |
| `demo-equipment-director`   | Directeur           | tous   |
| `demo-quality`              | Qualité             | tous   |
| `demo-pole-manager`         | Responsable de pôle | Chimie |
| `demo-equipment-technician` | Technicien          | Chimie |
| `demo-user`                 | Utilisateur         | Chimie |

Chaque mot de passe est dans un fichier privé de votre PC :
`.labsphere-local\labsphere-local-uca\equipment-demo\<compte>_password`.
Ouvrez-le dans votre éditeur ; ne le copiez jamais dans un chat, un ticket ou
un commit. Ces comptes n'existent que sur votre PC.

L'utilisation de chaque écran est expliquée dans le
[guide utilisateur](guide-utilisateur/README.md).

## 6. Vérifier que tout marche

| Vérification            | Comment                                                            | Résultat attendu            |
| ----------------------- | ------------------------------------------------------------------ | --------------------------- |
| Conteneurs              | `py -3 infra/local/dev.py --project labsphere-local-uca verify`    | `LOCAL_VERIFICATION_PASSED` |
| Microservices           | `py -3 infra/local/apps.py --project labsphere-local-uca status`   | 7 lignes `running, healthy` |
| Tests du site           | dans `frontend` : `npm.cmd run test`                               | tous les tests passent      |
| Parcours complets (E2E) | dans `frontend`, application démarrée : `npm.cmd run test:e2e:all` | `7/7 parcours réussis`      |
| Tests Java              | à la racine : `.\mvnw.cmd -B -ntp verify`                          | `BUILD SUCCESS`             |

Un appel à l'API sans jeton renvoie `401` : c'est normal, la sécurité marche.

## 7. Arrêter et relancer

```powershell
powershell -ExecutionPolicy Bypass -File infra/local/stop-all.ps1
```

Le script arrête les conteneurs des microservices, le site, puis les dépendances. **Les données sont conservées** : au prochain `start-all.ps1`,
vous retrouvez vos équipements, interventions et comptes.

Il n'y a volontairement aucune commande qui efface les données. Pour repartir
de zéro, utilisez un autre nom de projet (`-Project labsphere-local-essai`).

## 8. Démarrage manuel (pas à pas, ou sous Linux/macOS)

**Avec un conteneur par microservice** (recommandé) : lancer l'étape 1 ci-dessous, puis
`py -3 infra/local/apps.py --project labsphere-local-uca up`, puis l'étape 5. Le schéma
des échanges est dans [communication-microservices.md](communication-microservices.md).
Sous Linux, la capture des e-mails n'écoute que sur le PC : les conteneurs ne la
joignent pas, et les e-mails de test échouent sans bloquer le reste.

**Sans conteneur pour les services Java** : toutes les étapes ci-dessous.

Utile pour comprendre ou pour déboguer un seul service. Sous Linux/macOS,
remplacez `py -3` par `python3`, `.\mvnw.cmd` par `bash ./mvnw`, `npm.cmd` par
`npm`, et `$env:NOM = 'valeur'` par `export NOM=valeur`.

```powershell
# 1. Conteneurs + comptes de démonstration
py -3 infra/local/dev.py --project labsphere-local-uca up
py -3 infra/local/role_demo.py --project labsphere-local-uca

# 2. Compilation (une fois, puis après chaque changement backend)
.\mvnw.cmd -B -ntp -DskipTests package

# 3. Variables communes (dans chaque terminal Java)
$secrets = (Resolve-Path .labsphere-local\labsphere-local-uca\secrets).Path -replace '\\','/'
$env:EQUIPMENT_SECRETS_DIR   = "$secrets/"
$env:MAINTENANCE_SECRETS_DIR = "$secrets/"
$env:CALIBRATION_SECRETS_DIR = "$secrets/"
$env:STOCK_SECRETS_DIR       = "$secrets/"
$env:DOCUMENT_SECRETS_DIR    = "$secrets/"
$env:NOTIFICATION_SECRETS_DIR = "$secrets/"
$env:RABBITMQ_HOST = '127.0.0.1'
$env:PIECE_USED_DELIVERY_ENABLED = 'true'      # panne -> stock
$env:NOTIFICATION_DELIVERY_ENABLED = 'true'    # événements -> alertes
$env:DOCUMENT_STORAGE_DIR = "$PWD\.labsphere-local\labsphere-local-uca\documents"
$env:NOTIFICATION_MAIL_ENABLED = 'true'
$env:NOTIFICATION_MAIL_FROM = 'labsphere@development.invalid'
$env:SPRING_MAIL_HOST = '127.0.0.1'
$env:SPRING_MAIL_PORT = '1025'
$env:SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE = 'false'
$env:SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_REQUIRED = 'false'
py -3 infra/compose/rabbitmq/provision_piece_used.py --project labsphere-local-uca
py -3 infra/compose/rabbitmq/provision_alerts.py --project labsphere-local-uca
# Capture des e-mails de test (boîte sur http://localhost:8025), dans un terminal à part :
py -3 -B infra/local/smtp_capture.py --project labsphere-local-uca

# 4. Un terminal par service (remplacer le nom)
java -jar backend/equipment-service/target/equipment-service-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
#   … maintenance, calibration, stock, document, notification-service, api-gateway

# 5. Le site
Set-Location frontend
npm.cmd ci --ignore-scripts
npm.cmd run dev -- --strictPort
```

Le chemin des secrets doit finir par `/` (exigence de Spring), d'où le `"$secrets/"`.
Vite relaie `/api` vers la gateway (8080) : le navigateur ne parle jamais
directement aux services.

## 9. Problèmes fréquents

| Symptôme                                                     | Cause et solution                                                                                                                                              |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| « Ports de LabSphere occupés par un autre projet »           | Un conteneur d'un autre projet utilise 8080 ou 8081. Le script affiche la commande `docker stop …` à lancer, puis `docker start …` pour le relancer plus tard. |
| Page blanche, console « 504 Outdated Optimize Dep »          | Le cache de Vite est périmé (souvent après `npm run build`). Arrêtez Vite et relancez `npm.cmd run dev -- --strictPort --force`.                               |
| La connexion boucle ou Keycloak affiche « Invalid redirect » | Utilisez `http://localhost:5173`, pas `127.0.0.1`.                                                                                                             |
| Un microservice n'est jamais `healthy`                       | `py -3 infra/local/apps.py --project labsphere-local-uca logs <service>`. Avec `-Java` : `.labsphere-local\logs\<service>.err.log`.                            |
| `dev.py down` échoue                                         | Les microservices utilisent encore son réseau : lancer d'abord `apps.py ... down` (`stop-all.ps1` le fait).                                                    |
| `mvnw` échoue : fichier JAR verrouillé                       | Un service tourne encore : `stop-all.ps1`, puis recompiler.                                                                                                    |
| Accents illisibles dans les scripts PowerShell               | Les scripts doivent rester en UTF-8 **avec BOM** (Windows PowerShell 5.1).                                                                                     |
| Vitest : « failed to find the current suite » ou délais      | Lancez les tests depuis un chemin écrit avec `C:\` en majuscule ; sur un PC chargé ajoutez `--testTimeout=30000`. Suivi : SCRUM-121.                           |
| Premier `up` trop long (timeout)                             | Téléchargement des images. Relancez la même commande : rien n'est perdu.                                                                                       |
| Une pièce utilisée ne sort pas du stock                      | La file RabbitMQ n'a pas été préparée : démarrez avec `start-all.ps1`, ou faites l'étape 3 du démarrage manuel.                                                |

## 10. Pour aller plus loin

- [Documentation de l'API](api/README.md) : toutes les adresses, en un seul contrat OpenAPI.
- [Guide utilisateur](guide-utilisateur/README.md) : l'utilisation de chaque écran.
- [infra/local/README.md](../infra/local/README.md) : détails de sécurité des conteneurs locaux.
- [infra/observability/README.md](../infra/observability/README.md) : SIEM local (Kibana, alertes), facultatif.
- [infra/security/README.md](../infra/security/README.md) : contrôles de sécurité, sauvegarde et restauration.
- [Bilan DevSecOps](security/devsecops.md) et [modèle de menaces](security/threat-model.md).
- Déploiement Azure (équipe d'intégration) : [docs/azure](azure),
  [equipment-deployment.md](equipment-deployment.md),
  [domain-services-deployment.md](domain-services-deployment.md).
