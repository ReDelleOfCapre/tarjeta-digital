# VYNK — PRODUCT.md

## Qué es VYNK
Plataforma web **mobile-first** (PWA) para crear tarjetas de contacto digitales inteligentes compartibles por **QR, enlace corto (`/u/:slug`) y tarjeta física NFC**, con descarga de contacto `.vcf`, botones de acción directa, analítica real y asistente de IA con **Gemini 4 (`gemini-4-hydrogen`)**.

## Audiencia Principal
- Creadores de contenido, profesionales independientes, restaurantes/negocios locales y equipos B2B en México y LATAM que necesitan convertir visitas presenciales o digitales en clientes en un solo toque.

## Stack Técnico
- **Backend:** Node.js + Express (`server.js`), PostgreSQL (`pg`), Helmet, Rate Limiting, Stripe Webhooks, Nodemailer, Passport OAuth.
- **IA:** `services/ai/gemini.js` (`@google/genai` Interactions API, modelo `gemini-4-hydrogen`) con degradación automática a `DeterministicProvider`.
- **Frontend:** HTML/CSS/JS vanilla optimizado para carga `<2s` en 3G (`public/css/tokens.css`, `vynk-experience.css`, `vynk-motion.css`), motores isomórficos en `shared/vynk-composition.js` y `shared/vynk-experience.js`.
- **Calidad y CI:** Playwright E2E (`54+` pruebas con pre-push hook) + GitHub Actions (`.github/workflows/ci.yml`).
