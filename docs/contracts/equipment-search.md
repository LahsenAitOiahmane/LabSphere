# SCRUM-78 — contrat de recherche proposé

## Backend ajouté le 4 novembre 2026

Un premier contrat exécutable existe désormais dans
`backend/equipment-service/src/main/resources/openapi/equipment-api.yaml`.
Endpoint direct : `GET /api/v1/equipments`, avec q/pole/type/status/page/size.
`pole` et `type` sont des codes stables (`CHIM`, `RAMAN`) ; `status` et le champ
de réponse `state` utilisent les quatre valeurs uppercase du modèle métier.
Le frontend de démonstration conserve ses libellés fictifs : il devra charger les
référentiels et mapper explicitement ces valeurs avant l’intégration réelle.
La gateway et la connexion SPA sont maintenant implémentées pour ce registre
(voir `docs/equipment-demo.md`) ; la proposition initiale
ci-dessous est conservée pour tracer l’évolution.

Statut : **proposition frontend à valider avec AA (SCRUM-76 / SCRUM-77)**.
Ce document et les tests de l’adaptateur de démonstration ne prouvent pas
l’existence d’une API backend compatible. Aucun endpoint réseau n’est branché.

## Routes d’interface retenues

- `/?module=equipment` : équipements, module par défaut à `/`.
- `/?module=maintenance|calibration|stock|document|notification` : autres modules.
- `/health` : santé technique, navigation par lien normal.
- Valeur de module inconnue : retour au module équipements.

La navigation entre modules utilise History API ; `/health` et son retour utilisent
des liens de document. React Router n’est pas nécessaire pour ce périmètre.
Le titre du document suit le module ; une sélection de module déplace le focus
vers le contenu principal. Le lien d’évitement reste disponible au clavier.

## État URL des équipements

Exemple de démonstration partageable :

```text
/?module=equipment&demo=true&pole=Chimie&type=HPLC&status=Fonctionnel&page=1&size=2
```

| Paramètre | Sens |
| --- | --- |
| `q` | Recherche nom/code, chaîne facultative |
| `pole` | Filtre pôle, chaîne facultative |
| `type` | Filtre type, chaîne facultative |
| `status` | Filtre état, chaîne facultative |
| `page` | Page à partir de 1, valeur par défaut 1 |
| `size` | 2, 10, 25 ou 50 ; valeur par défaut 10 |
| `demo` | `true` active explicitement les données fictives ; jamais transmis à l’API |

Les filtres sont combinés par ET. Les changements de filtre/taille réinitialisent
la page à 1. Les sélections créent une entrée d’historique ; la saisie textuelle
remplace l’entrée courante pour éviter une entrée par caractère.
La démonstration compare nom/code sans tenir compte des accents ou de la casse.
Les pages numériques invalides reviennent à 1 ; les pages hors résultats sont
bornées à la dernière page. Un résultat vide possède une page d’interface 1.
Un filtre inconnu dans un lien reste visible comme inconnu et donne zéro résultat.
La désactivation de la démonstration efface ses filtres.

## Contrat API candidat

Méthode proposée : GET. **URL à fournir/valider par AA**, pas de route supposée.
Paramètres candidats : `q`, `pole`, `type`, `status`, `page`, `size`.
Le sérialiseur `equipmentParameters` exclut `module` et `demo`.

Réponse proposée (types dans `frontend/src/equipment.ts`) :

```json
{
  "items": [
    {
      "code": "DEMO-CHIM-HPLC-004",
      "name": "Chromatographe secondaire",
      "pole": "Chimie",
      "type": "HPLC",
      "state": "Fonctionnel"
    }
  ],
  "total": 1,
  "page": 1,
  "size": 10
}
```

Cet exemple est fictif. `status` est le paramètre candidat ; `state` est le champ
actuel du modèle frontend. Le mapping vers les DTO réels devra être explicite.

À confirmer avant intégration :

1. Identifiants backend des pôles/types/états versus libellés affichés.
2. Référentiels pour les sélecteurs ; ne pas déduire les options de la page reçue.
3. Base 0/1 de pagination ; adapter explicitement si le backend est basé sur 0.
4. Tri stable et secondaire unique pour éviter doublons/omissions entre pages.
5. Sémantique exacte de recherche et limites de taille.
6. Endpoint, audience JWT, transmission du token, proxy local et CORS.
7. Erreurs 400/401/403/5xx, timeout et éventuel identifiant de corrélation.

Le backend doit filtrer et autoriser **avant** pagination. Les restrictions par
pôle/ressource restent appliquées côté serveur. L’interface devra gérer chargement,
annulation des anciennes requêtes, erreurs/reprise, session expirée et interdiction.

## Preuves actuelles et limites

- Tests unitaires : sérialisation, pagination invalide, exclusion de `demo`.
- Tests de l’adaptateur fictif : combinaison des filtres avant pagination,
  nombre total, dernière page et résultat vide.
- Tests de composant : URL, rechargement simulé, historique, réinitialisation,
  pagination et filtres inconnus.
- **Tests d’intégration contre une API réelle : à écrire/exécuter après accord.**
- **Pas d’authentification OIDC ajoutée ni de contournement de sécurité.**
