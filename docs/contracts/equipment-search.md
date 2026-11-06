# SCRUM-78 — recherche connectée et historique du contrat

## Backend ajouté le 4 novembre 2026

Un premier contrat exécutable existe désormais dans
`backend/equipment-service/src/main/resources/openapi/equipment-api.yaml`.
Endpoint via gateway : `GET /api/v1/equipments`, avec q/pole/type/status/page/size/archived.
`pole` et `type` sont des codes stables (`CHIM`, `RAMAN`) ; `status` et le champ
de réponse `state` utilisent les quatre valeurs uppercase du modèle métier.
Le registre connecté charge les référentiels réels et affiche les libellés français
des états. Le mode démonstration conserve ses libellés fictifs séparés.
La gateway et la connexion SPA sont maintenant implémentées pour ce registre
(voir `docs/equipment-demo.md`) ; la proposition initiale
ci-dessous est conservée pour tracer l’évolution.

## État URL du registre connecté (5 novembre 2026)

Exemple : `/?module=equipment&q=Raman&pole=CHIM&type=RAMAN&status=FONCTIONNEL&archived=true&page=2&size=25`.

- Les codes API sont utilisés dans l’URL (pas les libellés de la démonstration).
- Le premier chargement lit l’URL. Les champs sont contrôlés et restaurés avec
  `popstate` : rechargement, partage, précédent/suivant navigateur et retour au module.
- Le bouton Rechercher applique les champs et la taille puis remet la page à 1.
  La saisie reste un brouillon jusqu’à la soumission ; elle ne remplit pas l’historique.
- Recherche et pagination créent une entrée History API en conservant les autres
  paramètres de navigation. Un nouvel envoi de la même URL ne crée pas de doublon.
- `page` commence à 1 ; valeurs non entières/positives ou dépassant INT32 ramenées
  à 1. `size` accepte 2/10/25/50, sinon 10. Une page au-delà du résultat reste une
  page vide fournie par l’API, sans rebouclage automatique de requêtes.
- Un code inconnu reste visible dans le formulaire ; il n’est pas remplacé par
  « tous ». Les erreurs métier/permissions sont présentées et les droits restent
  contrôlés côté serveur (notamment archives DIRECTEUR).
- `module` et `demo` ne sont pas envoyés à l’API. L’authentification conserve l’URL
  de retour pour ne pas perdre les filtres d’un lien partagé.
- Régressions : `EquipmentWorkspace.test.tsx` (API simulée), `auth.test.ts`
  (retour OIDC), et parcours navigateur local documenté dans le guide de démo.

## Proposition historique du mode démonstration

Le reste de cette section décrit le contrat initial des exemples fictifs.
Statut historique : **proposition frontend à valider avec AA (SCRUM-76 / SCRUM-77)**.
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
