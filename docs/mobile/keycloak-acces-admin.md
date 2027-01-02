# Accès à l'admin Keycloak (local)

Tu n'as pas besoin d'un accès Azure ni du compte administrateur de Lahsen : la
pile de développement **locale** a son propre administrateur, sur le PC qui
héberge Docker. Azure est retiré pour la période actuelle.

## 1. Démarrer la pile locale

```powershell
py -3 infra/local/dev.py doctor
py -3 infra/local/dev.py up
```

Attendre `LOCAL_VERIFICATION_PASSED`. L'admin Keycloak est ensuite sur :

```text
http://localhost:8081/admin/
```

Utilisateur : `local-admin` (indiqué dans `infra/local/README.md`).

## 2. Récupérer le mot de passe sans le divulguer

Le mot de passe est généré aléatoirement et vit dans un dossier ignoré par Git.
Deux emplacements possibles selon le lanceur :

```text
.labsphere-local\labsphere-local\secrets\keycloak_admin_password       (dev.py up)
.labsphere-local\labsphere-local-uca\secrets\keycloak_admin_password   (start-all.ps1)
```

Ouvre le fichier **dans ton éditeur**, en privé. Ne le colle jamais dans ce chat,
un ticket, un journal, un commit, une capture ou un log. Si le fichier manque :

```powershell
py -3 infra/local/dev.py init
```

Ne supprime pas les volumes PostgreSQL pour « régénérer » un mot de passe : cela
détruirait les données locales. Les secrets sont des fichiers dans
`.labsphere-local/`, pas un coffre-fort.

## 3. Ajouter les redirects mobile

Dans la console :

1. En haut à gauche, sélectionner le realm **`cac`** (pas `master`).
2. **Clients** → `labsphere-frontend-dev`.
3. **Valid redirect URIs** : ajouter le strict nécessaire.

| Canal | URI à ajouter | Web origin |
| --- | --- | --- |
| PWA sur le PC | `http://localhost:5173/*` (déjà présent) | `http://localhost:5173` |
| PWA via `adb reverse` | rien à ajouter (le téléphone voit `localhost`) | — |
| Capacitor Android | `https://localhost/*` | `https://localhost` |
| Capacitor iOS | `capacitor://localhost/*` | `capacitor://localhost` |
| Expo Go (dev) | `exp://<IP-LAN>:8081/--/auth` | — |
| Build Expo standalone | `com.labsphere.app://auth` | — |

4. **Save**. Aucun secret client n'est nécessaire : le client reste **public**
   avec PKCE S256.
5. Se déconnecter/reconnecter dans l'app pour tester.

N'ajoute **jamais** `*` ou `https://*` : cela élargirait les redirections à
n'importe quel site.

## 4. Comptes de test

Les rôles applicatifs sont `DIRECTEUR`, `QUALITE`, `RESPONSABLE_POLE`,
`TECHNICIEN`, `UTILISATEUR`. L'attribut `pole_codes` restreint l'accès aux pôles.
Les comptes de démonstration sont décrits dans
[`docs/development-accounts.md`](../development-accounts.md) ; leurs mots de passe
sont des fichiers privés de la pile locale, pas des valeurs à publier.

## 5. Si tu n'as pas la main sur la machine

- La pile locale appartient au propriétaire du PC (Sultan pour la machine de
  référence) : c'est lui qui lit le secret admin et fait la modification, ou qui
  te donne un accès local temporaire.
- Ne demande pas à Lahsen ses secrets Azure/VM : ils ne sont pas nécessaires et
  l'environnement Azure n'est plus la cible.
- Si l'admin est réellement perdu, ne réinitialise pas toute la base : documente
  le blocage et fais une récupération coordonnée avec le propriétaire de la pile.
