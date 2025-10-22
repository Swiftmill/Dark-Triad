# The Dark Triad — Static Mock

Ce dépôt contient une réplique statique du site "THE DARK TRIAD". Tous les fichiers sont prêts à être servis tels quels (aucun bundler, aucun npm).

## Structure

```
/index.html
/assets/css/styles.css
/assets/js/app.js
/assets/js/glyphs.js
/assets/data/glyphs.json
/assets/media/hero-1.mp4
/assets/media/hero-2.mp4
/assets/media/fallback.jpg
/assets/media/logo-triangle.png
```

## Médias à déposer

Placez vos fichiers fournis dans `assets/media/` :

- `hero-1.mp4` et `hero-2.mp4` : séquences vidéo affichées en arrière-plan.
- `fallback.jpg` : image statique utilisée en cas d'erreur ou si `prefers-reduced-motion` est activé.
- `logo-triangle.png` : logo circulaire affiché au centre du hero.

## Réglages des glyphes

Les animations de glyphes sont gérées dans `assets/js/glyphs.js`.

- `GLYPH_RATE_MS` : cadence de rotation des glyphes (par défaut `80 ms`). Vous pouvez descendre jusqu'à `1 ms`.
- `DEFAULT_REVEAL_STEP_MS` : vitesse de révélation des caractères (par défaut `16 ms`).
- `REVERT_DELAY_MS` : délai avant de revenir au mode glyphes après inactivité (`500 ms`).

Pour modifier ces valeurs à chaud, vous pouvez importer `refreshGlyphAnimationRates` depuis `assets/js/app.js` et fournir de nouveaux `rateMs` / `stepMs`.

## Thème et couleurs

Le thème principal se configure via les variables CSS définies dans `:root` (`assets/css/styles.css`). L'accent or est défini par `--accent` (`#f6c84c`).

## Accessibilité et préférences

Le script respecte `prefers-reduced-motion` :

- Les glyphes sont figés sur leur texte réel.
- Les vidéos d'arrière-plan sont remplacées par l'image de fallback.
- Les sections plein écran sont révélées instantanément.

## Lancement

Servez simplement `index.html` depuis un serveur statique local (ex. `python -m http.server`). Aucun outil supplémentaire n'est requis.
