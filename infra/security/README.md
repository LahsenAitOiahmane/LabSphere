# Contrôles de sécurité locaux

Une seule commande pour les contrôles longs, exécutés **sur le PC** : la CI reste rapide et aucune
minute GitHub Actions n'est utilisée.

Prérequis : Docker Desktop, Python 3.12, Node 22.12 ou plus, et l'application démarrée en
conteneurs (`infra/local/start-all.ps1`, ou `infra/observability/start.ps1` avec le SIEM).

```powershell
py -3 infra/security/check.py                  # avant une pull request
py -3 infra/security/check.py --full           # avant une version ou la démonstration
py -3 infra/security/check.py --only zap,load  # au choix
```

La commande finit par un tableau. Le coller dans la pull request : il est aussi dans
`.labsphere-local/<projet>/checks/<date>/summary.md`, avec tous les rapports. Code de sortie 0
si tout est réussi, 1 sinon.

| Contrôle | Outil | Échoue si | `--full` seulement |
| --- | --- | --- | --- |
| `iac` | Trivy | défaut High ou Critical dans un Dockerfile | |
| `images` | Trivy | faille High ou Critical dans une des 8 images ; produit aussi les SBOM CycloneDX | |
| `e2e` | Playwright | un des 8 parcours échoue | |
| `sign` | Cosign | la signature ne détecte pas une modification | oui |
| `zap` | OWASP ZAP | risque High, erreur 5xx, ou plus de 5 % d'attaques sans réponse | oui |
| `load` | k6 | 50 utilisateurs : p95 au-dessus de 500 ms ou plus de 1 % d'erreurs | oui |
| `backup` | `pg_dump`, OpenSSL | une table ou un document diffère après restauration | oui |

Les outils sont épinglés par empreinte. Mettre à jour les constantes en haut de `check.py`.

## Sauvegarder et restaurer

```powershell
py -3 infra/security/backup.py create
py -3 infra/security/backup.py verify      # essaie de restaurer la dernière
```

- Contenu : base métier, base Keycloak (comptes et rôles), rôles SQL, documents.
- Chiffrement AES-256 et contrôle d'intégrité HMAC-SHA-256. Le fichier est dans
  `.labsphere-local/<projet>/backups/`, la clé dans `.labsphere-local/<projet>/backup-key`.
- **Copier la sauvegarde et la clé hors du PC, à deux endroits différents.** Sans la clé, la
  sauvegarde est inutilisable. Copier aussi le dossier `secrets`, nécessaire pour redémarrer.
- L'essai restaure dans des conteneurs jetables, sans réseau extérieur, puis les supprime.
- Les messages RabbitMQ en attente ne sont pas sauvegardés.

## Limites

- ZAP attaque l'API avec le compte `demo-user`, le moins privilégié, pour ne pas modifier les
  données : les écritures réservées aux autres rôles sont refusées avant d'être testées en profondeur.
- k6 mesure ce PC et le petit jeu de données de démonstration, pas un serveur de production.
- La signature utilise une clé locale et couvre la liste des images et des SBOM. Signer les images
  dans un registre demande d'abord d'en choisir un. Rien n'est envoyé au journal public Sigstore.
- `images`, `e2e`, `zap` et `load` ne sont pas imposés par GitHub : c'est à l'auteur de les lancer.
- Testé sous Windows avec Docker Desktop seulement.

Voir aussi le [modèle de menaces](../../docs/security/threat-model.md).
