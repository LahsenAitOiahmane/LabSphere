# 4 novembre 2026 — premier incrément du registre équipements

## Périmètre et décisions

Implémentation fondée sur le cahier des charges, le modèle UML/SQL et
`docs/strategy/06-backend-architecture.md` : CRUD, archivage logique après réforme,
codes atomiques `CAC-POLE-TYPE-NNN`, recherche paginée et référentiels pôles/types.
Le domaine Java reste indépendant de Spring ; les cas d’utilisation transactionnels
utilisent un port de stockage et un adaptateur JDBC PostgreSQL 16 avec Flyway.

Les droits combinent rôles JWT et pôles administrés (`pole_codes`). Les créations
sont idempotentes par sujet/UUID ; les mises à jour utilisent ETag/If-Match et une
version SQL. Audit et outbox sont persistés dans la même transaction.

Le manifeste de livraison fournit exclusivement le secret PostgreSQL équipements
au service. Le build Docker utilise un compte non root pour permettre `initdb`.
Le guide de démarrage et les frontières détaillées figurent dans
`backend/equipment-service/README.md`, avec un contrat OpenAPI versionné.

## Vérifications effectuées

Environnement : Linux/WSL x86_64, JDK Temurin 21.0.13+9 portable dont l’archive a
été vérifiée par SHA-256, Maven Wrapper du dépôt, PostgreSQL éphémère Zonky 16.15.

```bash
JAVA_HOME=/tmp/opencode/labsphere-java/jdk-21.0.13+9 \
PATH=/tmp/opencode/labsphere-java/jdk-21.0.13+9/bin:$PATH \
bash ./mvnw -B -ntp spotless:apply clean verify
python3 -B -m unittest discover -s infra/delivery -p 'test_*.py'
git diff --check
```

- Build complet terminé avec succès à 16:02:29 UTC, neuf modules Maven.
- 34 tests Java réussis, zéro échec/erreur/ignoré : équipements 15,
  sécurité partagée 13, six autres services/gateway 1 chacun.
- 20 tests Python de livraison réussis.
- Spotless, Checkstyle, SpotBugs et seuil JaCoCo validés.
- Couverture équipements : lignes 426/432 (98,61 %), branches 143/156 (91,67 %),
  instructions 2138/2171 (98,48 %). La classe de démarrage est exclue selon la
  configuration existante ; ces chiffres ne sont pas une couverture différentielle.
- Tests avec PostgreSQL réel : migration vierge/rejouée, isolation du schéma,
  compte non superutilisateur, concurrence, idempotence, audit et autorisations.
- Parcours HTTP avec JWT signés et JWKS temporaire ; cohérence DTO/OpenAPI testée.
- Le JAR était plus récent que tous les fichiers source à la revue finale.

Le premier build avait échoué sur dix diagnostics SpotBugs. Les retours JDBC
potentiellement nuls et les transitions ont été corrigés. Quatre constructeurs
d’injection ont une exclusion ciblée et justifiée `EI_EXPOSE_REP2` ; aucun seuil
global n’a été abaissé.

La revue finale a ensuite remplacé la concaténation du mot de passe dans le DDL
de test par une valeur liée et citée côté PostgreSQL (`format` avec `%L`). La
revalidation ciblée équipements et sécurité partagée a réussi à 16:39:26 UTC :
`bash ./mvnw -B -ntp -pl backend/equipment-service -am spotless:apply verify`
avec le même JDK, 28 tests réussis (15 équipements, 13 sécurité), aucun échec,
erreur ou test ignoré. Spotless, Checkstyle, SpotBugs et le seuil JaCoCo passent.

## Limites de validation et suites

Docker indisponible dans cette session : pas de validation d’image ni du parcours
Keycloak réel. Les mappers d’audience et de pôles restent à configurer. Frontend
encore en démonstration, gateway sans routes métier. Les libellés de localisation,
fournisseur et responsables restent des instantanés à normaliser ultérieurement.
La publication RabbitMQ de l’outbox reste à implémenter.

Semgrep absent de l’environnement ; scans Semgrep/Trivy et contrôle différentiel
de couverture non exécutés. Aucune validation Azure revendiquée. L’adoption du
nouveau manifeste nécessite la mise à jour opérateur du contrôleur de livraison.
Les changements sont locaux, sans commit, push, déploiement ni modification Jira.
