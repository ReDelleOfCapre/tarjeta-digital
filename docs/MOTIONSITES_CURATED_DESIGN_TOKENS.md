# VYNK Design System Reference — MotionSites.ai × Curated.design

Tokens y patrones extraídos de `https://motionsites.ai` y `https://curated.design/sites/s/167388/` e integrados en `public/css/vynk-motion.css`.

## Paleta Dark-First (Tonal Stepping)
- **Canvas:** `#121212` (`--ms-canvas`) / `#000000` (Curated dark)
- **Superficies:** `#171717` (`--ms-surface-1`) → `#202020` (`--ms-surface-2`) → `#292929` (`--ms-surface-3`)
- **Bisel superior (top-lit bevel):** `#3b3b3b` (`--ms-bevel-top`) + `#2a2a2a` laterales (`--ms-bevel-side`)
- **Hairline inset media frame:** `rgba(255, 255, 255, 0.09)` (`--ms-hairline-inset`)
- **Acento eléctrico / foco:** `#1a40ff` (`--ms-accent-electric`)

## Patrones de Movimiento Integrados
1. **Masked Tile Grid + `@property` Spotlight:** retícula geométrica en `.hero::before` con máscara vertical y gradiente animado a 60fps (`@keyframes ms-gradient-shift`) sin costo de Three.js en móvil.
2. **Specular Sheen (`@keyframes ms-sheen`):** destello diagonal sobre botones primarios `.btn-primary` en hover.
3. **Top-Lit Cards + Inset Hairline Ring:** aplicado en `.card-mock`, `.showcase-card-item` y tarjetas del dashboard (`.profile-card`, `.stat-card`).
4. **Curated Bento Metadata Capsule (`.ms-pill`):** cápsulas compactas `label + value` con bisel superior iluminado.
5. **Accesibilidad:** respeto estricto a `prefers-reduced-motion: reduce`, `:focus-visible`, `touch-action: manipulation` y áreas táctiles mínimas de `44×44px`.
