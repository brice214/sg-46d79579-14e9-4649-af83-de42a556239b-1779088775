---
title: Widget produits promus sur pages produit
status: in_progress
priority: high
type: feature
tags: [promotion, widget, documents]
created_by: agent
created_at: 2026-12-23T12:35:00Z
position: 2
---

## Notes
Sur chaque page produit (src/pages/documents/[slug].tsx), afficher un widget de 3 documents promus choisis aléatoirement, positionné juste en dessous du widget "Signaler un problème" dans la colonne latérale (remplace les 3 encarts vides visibles sur la capture d'écran fournie par l'utilisateur).

Dépend de task-1 (colonnes is_promoted/promoted_until sur documents).

Règles d'affichage :
- Exclure le document actuellement affiché de la sélection aléatoire.
- Ne sélectionner que des documents avec is_promoted=true ET promoted_until > now().
- Si moins de 3 documents promus sont disponibles, afficher ceux qui existent (pas de placeholder vide).
- Si aucun document promu n'est disponible, ne pas afficher le widget du tout.

## Checklist
- [ ] Créer un service/fonction pour récupérer les documents promus actifs (tri aléatoire côté SQL ou côté client, limite 3, exclusion du document courant)
- [ ] Créer un composant `PromotedDocumentsWidget.tsx` (carte titre + couverture/icône + prix + lien vers la page produit)
- [ ] Intégrer le widget dans src/pages/documents/[slug].tsx sous le widget "Signaler un problème"
- [ ] Gérer le cas 0, 1, 2 ou 3 documents promus sans casser la mise en page

## Acceptance
- Une page produit affiche jusqu'à 3 documents promus différents de manière aléatoire, sans jamais inclure le document consulté.
- Si aucun document n'est promu, la section n'apparaît pas et la mise en page reste intacte.