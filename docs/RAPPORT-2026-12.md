# Rapport d'intervention — décembre 2026

## Corrigé
- Étoiles d'avis empilées verticalement (cartes, fiches, avis) → alignées.
- 4 icônes appelées mais non définies (`mapPin`, `arrowRight`, `shieldCheck`, `checkBadge`) → ajoutées ; `npm run check` détecte désormais ce cas.
- Fiche pro : boutons « Ajouter aux favoris » et « Signaler cette fiche » branchés (services existants), historique « Consultés récemment » alimenté.
- SEO : titre/description/canonical par page, JSON-LD `LocalBusiness` sur les fiches (note moyenne seulement s'il y a des avis), `noindex` sur pages privées, image Open Graph en URL absolue, réinitialisation correcte entre pages.
- Message de limite de galerie aligné sur la base (10 images).
- Bande blanche entre le contenu des fiches et le pied de page.

## Migration à appliquer (non appliquée)
`supabase/migrations/0008_hardening.sql` : search_path des fonctions de déclencheur, revoke explicite, index de clés étrangères. Additive, relançable.

## Tests (environnement avec faux Supabase, données de test)
- `npm run check`, `npm test` (20/20), `npm run build` : OK.
- Navigateur (Chromium) : 15 pages × bureau/mobile sans erreur JS ni débordement ; favori, signalement, noindex, canonical, JSON-LD vérifiés.
- Non testé : parcours réels connectés (inscription, messagerie, espace pro, admin) sur le vrai Supabase.

## Décisions pour le propriétaire
1. `payment_mode = test` : tout pro peut s'activer un abonnement gratuit. À passer en `live` avant lancement.
2. Identité visuelle : code en bleu nuit/menthe sans mascotte ; identité d'origine vert forêt/or + panthère. À confirmer.
3. `track_event` sans limitation : les vues peuvent être gonflées.
4. Activer la protection contre les mots de passe divulgués (Supabase, selon l'offre).
5. Fichier `6cc90e6c…jpg` à la racine : inutile, à supprimer si vous le souhaitez.
6. Changement de domaine : mettre à jour `index.html`, `sitemap.xml`, `robots.txt`.
