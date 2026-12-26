# VYNK — DESIGN.md (Canonical Design System Specification)

> Fuente única de verdad visual y de movimiento para **VYNK / TarjetaDigital**.
> Combina Apple HIG (`tokens.css`), **ADN Fusionado 18×1** (`Recent`, `On Design`, `Mobbin`, `60 FPS`, `Base UI`, `Modulify`, `Horizon X`, `Footer Design`, `Font in Logo`, `Iconly`, `Logo to Use`, `Background Supply`, `Posts.design`, `Wonderlist`, `Motion`, `Paper Shaders`), **MotionSites.ai** (biseles iluminados, spotlight `@property`, sheen especular), **Curated.design** (escalonado tonal oscuro `#171717` → `#202020`, marcos `inset` hairline), **Learclass Visual Design** (jerarquía 3 niveles, contraste WCAG) y **Motion Doctrine / Seam Craft** (curvas continuas, cero flashes, accesibilidad total).

---

## 1. Surface Modes (`impeccable`)

| Superficie | Archivos | Modo | Objetivo del usuario |
|---|---|---|---|
| **Landing & Planes** | `public/index.html`, `public/planes.html` | **Persuade** | Decidir en <5 segundos, entender valor NFC+QR+IA y crear cuenta |
| **Dashboard, Editor & Admin** | `public/dashboard.html`, `public/editor.html`, `views/admin.html` | **Operate** | Editar bloques, ver métricas, pedir NFC y gestionar perfiles sin fricción |
| **Tarjeta Pública (`/u/:slug`)** | `views/perfil-publico.html` | **Experience** | El perfil del usuario es el protagonista; la interfaz retrocede |
| **Legal & Documentación** | `public/legal.html`, `docs/` | **Read** | Claridad máxima, escaneo limpio, cero ruido |

---

## 2. Color System & Tonal Stepping

### Light Brand Canvas (Landing / Planes / Legal)
- `--vynk-background`: `#F5F5F7`
- `--vynk-surface`: `#FFFFFF`
- `--vynk-text-primary`: `#1D1D1F`
- `--vynk-text-secondary`: `#6E6E73`
- `--vynk-border`: `#D2D2D7`
- Primary Accent: `--vynk-navy` (`#173B63`) / `--accent-deep` (`#0F2C4E`)
- Warm Editorial Accent: `--peach` (`#F5D9C4`) / `--vynk-gold` (`#9A7444`)

### Dark Studio Canvas (Dashboard / Editor / Tarjetas Dark)
- Canvas: `#000000` / `--ms-canvas` (`#121212`)
- Surface Stepping (Curated.design): `--ms-surface-1` (`#171717`) → `--ms-surface-2` (`#202020`) → `--ms-surface-3` (`#292929`)
- Top-Lit Machined Bevel (MotionSites.ai): `--ms-bevel-top` (`#3b3b3b`) en borde superior + `--ms-bevel-side` (`#2a2a2a`) en laterales/inferior
- Inset Media Hairline: `--ms-hairline-inset` (`rgba(255, 255, 255, 0.09)`) para que tarjetas y avatares oscuros nunca se fundan con el fondo

### Semantic (WCAG AA >= 4.5:1)
- Success: `#1F8A4C` | Warning: `#9A5B13` | Error: `#B3261E` | Info: `#1A5FB4`

---

## 3. Typography & 3-Level Hierarchy (Learclass)

- **Display / Headings:** `"SF Pro Display", "Space Grotesk", -apple-system, BlinkMacSystemFont, sans-serif` (tracking `-0.02em` a `-0.04em`)
- **Body / UI:** `"SF Pro Text", "Inter", system-ui, sans-serif` (tamaño base `16px`, lectura cómoda en móvil)
- **Monospace / Metrics / Eyebrows:** `"JetBrains Mono", ui-monospace, SFMono-Regular, monospace`
- **Regla de Oro de Jerarquía:** Usar solo **1 o 2 herramientas de énfasis** por bloque (ej. Tamaño + Contraste). Nunca saturar con 5 efectos simultáneos.

---

## 4. Motion Doctrine & Micro-Interactions (`motion-doctrine`, `seam-craft`, `emil-design-eng`)

1. **Curva Principal:** `--vynk-spring: cubic-bezier(0.22, 1, 0.36, 1)` (desaceleración física, sin rebotes artificiales en UI de operación).
2. **Duraciones:** Rápida `160ms` (botones/press), Base `260ms` (cards/lift `-4px`), Lenta `480ms` (entradas escalonadas).
3. **Feedback Táctil Móvil:** `:active { transform: scale(0.985); }`, `touch-action: manipulation`, áreas táctiles mínimas `44×44px`, `env(safe-area-inset-bottom)`.
4. **Cero Flashes en Transiciones (`seam-craft`):** `@view-transition { navigation: auto; }` y fondos consistentes entre páginas.
5. **Specular Sheen (`ms-sheen`):** Barrido diagonal sutil sobre CTAs primarios en `@media (hover: hover) and (pointer: fine)`.
6. **Ley Innegociable de Accesibilidad:** Toda animación y transición se desactiva limpiamente bajo `@media (prefers-reduced-motion: reduce)`.

---

## 5. Video & Promo Motion DNA (Google Flow + OpenMontage / HyperFrames)

Cuando se produzcan videos promocionales de VYNK:
- **Paleta en cámara:** Tarjeta NFC negra mate (`#121212`) + acentos azul profundo (`#173B63`) y champagne cálido (`#F5D9C4`), luz lateral dramática y barrido metálico limpio.
- **Ritmo de corte (`cut-the-curve`):** Cortar en el punto de máxima velocidad de cámara; nunca terminar en fotograma congelado plano.
- **Carpeta de salida obligatoria:** `C:\Users\gpprz\Videos`.
