---
title: Promotion de documents - Paiement & activation
status: in_progress
priority: high
type: feature
tags: [promotion, ebilling, dashboard, admin]
created_by: agent
created_at: 2026-12-23T12:40:00Z
position: 1
---

## Notes
Permettre à un auteur (éditeur) de payer pour "promouvoir" un de ses documents depuis son tableau de bord. Une fois le paiement validé (callback eBilling), le document devient actif pour affichage dans le widget "produits promus" sur les pages produit (voir task-2).

Paramètres validés avec l'utilisateur :
- Durée de promotion : configurable dans Admin (platform_settings, clé "promotion_duration_days").
- Tarif de promotion : configurable dans Admin (platform_settings, clé "promotion_price").

Réutiliser l'infrastructure eBilling existante (checkout.ts / callback.ts / Cognito OAuth2 déjà en place) en ajoutant un type de transaction "promotion" distinct du type "purchase", pour ne pas perturber le flux d'achat de documents déjà fonctionnel.

Nouvelle table `document_promotions` (RLS: auteur voit/gère ses propres promotions, lecture publique des promotions actives pour le widget) + colonnes dénormalisées sur `documents` (is_promoted, promoted_until) pour une requête rapide côté widget.

## Checklist
- [ ] Créer la table `document_promotions` (document_id, author_id, amount, status, ebilling_transaction_id, started_at, expires_at) avec RLS
- [ ] Ajouter les colonnes `is_promoted` (boolean) et `promoted_until` (timestamptz) sur `documents`
- [ ] Ajouter les réglages admin `promotion_price` et `promotion_duration_days` dans platform_settings (avec valeurs par défaut) et les champs correspondants dans l'onglet Configuration de l'admin
- [ ] Étendre le checkout eBilling pour supporter un type de transaction "promotion" (métadonnées) sans casser le flux d'achat existant
- [ ] Étendre le callback eBilling : sur paiement confirmé de type "promotion", activer la promotion (is_promoted=true, promoted_until=now+durée, document_promotions.status='active')
- [ ] Ajouter le bouton "Promouvoir" sur chaque document de l'auteur dans le tableau de bord, avec une fenêtre de confirmation + paiement (réutilisant le pattern PurchaseDialog)
- [ ] Afficher le statut de promotion en cours (active jusqu'au JJ/MM) sur la carte document du tableau de bord auteur

## Acceptance
- Un auteur peut cliquer "Promouvoir" sur un de ses documents, payer via Mobile Money (LAB), et voir le document marqué comme promu après confirmation du paiement.
- La durée et le tarif de promotion sont modifiables depuis Admin → Configuration sans toucher au code.
- Le flux d'achat de documents existant continue de fonctionner sans régression.