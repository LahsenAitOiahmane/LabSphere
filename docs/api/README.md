# Documentation de l'API LabSphere

Un seul contrat pour toute l'API, tel que la gateway l'expose
(`http://localhost:8080` en local).

| Fichier                                          | Pour qui                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------- |
| [labsphere-openapi.yaml](labsphere-openapi.yaml) | Outils (Postman, Insomnia, générateurs de client) : OpenAPI 3.1 consolidé |
| [index.html](index.html)                         | Lecture humaine : ouvrir le fichier dans un navigateur (Swagger UI)       |
| [build_openapi.py](build_openapi.py)             | Script qui produit les deux fichiers ci-dessus                            |

## D'où vient ce contrat

Chaque service (6 au total) garde son propre fichier, vérifié par un test de contrat Java
(`*ContractTest`) :

| Service                     | Fichier source                                                                  | Port direct |
| --------------------------- | ------------------------------------------------------------------------------- | ----------- |
| Équipements                 | `backend/equipment-service/src/main/resources/openapi/equipment-api.yaml`       | 8082        |
| Maintenance                 | `backend/maintenance-service/src/main/resources/openapi/maintenance-api.yaml`   | 8083        |
| Étalonnages et qualité (NC) | `backend/calibration-service/src/main/resources/openapi/calibration-api.yaml`   | 8084        |
| Stocks                      | `backend/stock-service/src/main/resources/openapi/stock-api.yaml`               | 8085        |
| Documents                   | `backend/document-service/src/main/resources/openapi/document-api.yaml`         | 8086        |
| Alertes et notifications    | `backend/notification-service/src/main/resources/openapi/notification-api.yaml` | 8087        |

`build_openapi.py` les rassemble : un groupe (tag) par service, la gateway
comme serveur, un seul schéma d'authentification. Quand deux services
définissent un composant du même nom différemment (par exemple `Problem` ou
`IfMatch`), il est préfixé par le service (`StockProblem`) ; les composants
identiques sont partagés. Le script refuse un chemin déclaré par deux services.

**Ne modifiez pas `labsphere-openapi.yaml` à la main.** Modifiez le fichier du
service, puis :

```powershell
py -3 -m pip install pyyaml        # une seule fois
py -3 docs/api/build_openapi.py          # régénère
py -3 docs/api/build_openapi.py --check  # vérifie que les fichiers sont à jour
```

## Règles communes à tous les appels

- **Authentification** : jeton Keycloak (realm `cac`, audience `labsphere-api`)
  dans `Authorization: Bearer …`. Sans jeton : `401`. Rôle ou pôle insuffisant :
  `403`. Le serveur décide toujours, quel que soit l'écran.
- **Pôles** : DIRECTEUR et QUALITE voient tous les pôles ; les autres rôles ne
  voient que les pôles de leur jeton (`pole_codes`).
- **Modification concurrente** : la modification d'une fiche existante exige
  `If-Match` avec l'ETag reçu. Si quelqu'un l'a modifiée entre-temps : `409`.
- **Stocks** : chaque mouvement exige `Idempotency-Key` ; un renvoi identique
  rend le résultat d'origine (`applied=false`) sans décompter deux fois.
- **Erreurs** : format RFC 7807 (`application/problem+json`).

Exemple, la liste des équipements du pôle Chimie :

```http
GET http://localhost:8080/api/v1/equipments?pole=CHIM&page=1&size=20
Authorization: Bearer eyJhbGciOi…
```

## Limites connues

- La gateway relaie aussi `GET /api/v1/maintenance-providers/{id}`, que le
  service implémente mais que son fichier OpenAPI ne décrit pas encore.
- Chaque service expose son journal d'audit en lecture seule
  (`/api/v1/audit/<service>`), réservé à la Direction et à la Qualité ; les
  pages suivantes restent stables grâce au paramètre `snapshot` renvoyé par la
  page 1.
- Les documents sont envoyés en `multipart/form-data` (10 Mio maximum) ; le
  téléchargement renvoie `X-Content-SHA256` pour vérifier les octets reçus.
- `index.html` charge Swagger UI depuis cdnjs ; sans Internet, utilisez le
  fichier YAML. La page est en lecture seule (aucun appel n'est envoyé).
