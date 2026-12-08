// ============================================
// VYNK AI — GeminiProvider (Interactions API)
// ============================================
// Implementación real usando @google/genai y la
// Interactions API con modelos Gemini 4 (default:
// gemini-4-hydrogen). Si falla la red, falta API key
// o la respuesta no es válida, degrada con elegancia
// a DeterministicProvider para que VYNK nunca falle.
// ============================================

const { AIProvider } = require('./provider');
const { DeterministicProvider } = require('./deterministic');
const rules = require('../intelligence/rules');

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';

let genaiModulePromise = null;
function loadGenAI() {
  if (!genaiModulePromise) {
    genaiModulePromise = import('@google/genai');
  }
  return genaiModulePromise;
}

function extractJsonObject(text) {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch (_) {
    return null;
  }
}

class GeminiProvider extends AIProvider {
  constructor(config) {
    super('gemini');
    this.apiKey = (config && config.apiKey) || process.env.GEMINI_API_KEY;
    this.model = (config && config.model) || DEFAULT_MODEL;
    this.fallback = new DeterministicProvider();
    this._client = null;
  }

  kind() {
    return 'llm';
  }

  isAvailable() {
    return !!(this.apiKey && (process.env.VYNK_AI_PROVIDER || '').toLowerCase() === 'gemini');
  }

  _assertAvailable() {
    if (!this.isAvailable()) {
      throw new Error('GeminiProvider no está activo: configura VYNK_AI_PROVIDER=gemini y GEMINI_API_KEY.');
    }
  }

  async _getClient() {
    this._assertAvailable();
    if (!this._client) {
      const { GoogleGenAI } = await loadGenAI();
      this._client = new GoogleGenAI({ apiKey: this.apiKey });
    }
    return this._client;
  }

  async _askText(input, systemInstruction) {
    const client = await this._getClient();
    const interaction = await client.interactions.create({
      model: this.model,
      system_instruction: systemInstruction,
      input,
      store: false
    });
    return String((interaction && interaction.output_text) || '').trim();
  }

  async generateBio(input) {
    this._assertAvailable();
    const p = (input && input.profile) || {};
    const nombre = String(p.nombre_perfil || p.nombre || '').trim();
    const tipo = rules.normalizeTipo(p.tipo || 'personal');
    const bioActual = String(p.bio || '').trim();
    const toneMap = {
      lujo: 'lujo silencioso, sobrio, aspiracional y minimalista',
      directo: 'directo, orientado a acción y resultados concretos',
      cercano: 'cálido, humano, amigable y conversacional',
      editorial: 'editorial, creativo, con personalidad y ritmo'
    };
    const toneKey = String((input && input.tone) || 'lujo').toLowerCase();
    const toneDesc = toneMap[toneKey] || toneMap.lujo;

    try {
      const prompt = [
        `Nombre del perfil: ${nombre || 'Sin nombre'}`,
        `Categoría: ${tipo}`,
        `Tono deseado: ${toneDesc}`,
        bioActual ? `Bio actual (mejorar o inspirarse): ${bioActual}` : 'Bio actual: vacía',
        'Escribe UNA sola bio profesional en español natural (máximo 150 caracteres), directa, persuasiva y humana. Sin comillas, sin hashtags, sin emojis y sin frases genéricas de IA.'
      ].join('\n');

      const bio = await this._askText(
        prompt,
        'Eres un director de marca y copywriter senior para VYNK (tarjetas digitales premium). Responde únicamente con la bio final en una sola línea.'
      );

      if (!bio) throw new Error('Respuesta vacía de Gemini');
      return {
        bio: bio.replace(/^["'«]+|["'»]+$/g, '').slice(0, 220),
        tone: toneKey,
        provider: this.name,
        model: this.model,
        deterministic: false
      };
    } catch (err) {
      console.warn('⚠️ GeminiProvider.generateBio fallback determinístico:', err.message);
      const fb = await this.fallback.generateBio(input);
      return Object.assign({}, fb, { tone: toneKey, fallbackFrom: 'gemini' });
    }
  }

  async suggestDesign(input) {
    this._assertAvailable();
    const base = await this.fallback.suggestDesign(input);
    const p = (input && input.profile) || {};
    const nombre = String(p.nombre_perfil || p.nombre || 'Perfil').trim();
    const tipo = rules.normalizeTipo(p.tipo || 'personal');

    try {
      const prompt = [
        `Perfil: ${nombre} (${tipo})`,
        `Tema recomendado base: ${base.themeId}`,
        `Acento base: ${base.accent}`,
        `Orden sugerido de bloques: ${(base.order || []).join(', ') || 'ninguno'}`,
        'Devuelve JSON válido con exactamente la clave "rationale" (1 frase breve en español explicando por qué este estilo visual y orden convierten mejor para este tipo de perfil).'
      ].join('\n');

      const raw = await this._askText(
        prompt,
        'Eres director de UI/UX en VYNK. Responde solo con JSON válido.'
      );
      const parsed = extractJsonObject(raw);
      return Object.assign({}, base, {
        rationale: (parsed && typeof parsed.rationale === 'string' && parsed.rationale.trim()) || undefined,
        provider: this.name,
        model: this.model,
        deterministic: false
      });
    } catch (err) {
      console.warn('⚠️ GeminiProvider.suggestDesign fallback determinístico:', err.message);
      return Object.assign({}, base, { fallbackFrom: 'gemini' });
    }
  }

  async analyzeBrand(input) {
    this._assertAvailable();
    const base = await this.fallback.analyzeBrand(input);
    try {
      const prompt = [
        `Tema recomendado: ${base.recommendedTheme}`,
        `Paleta detectada: ${JSON.stringify(base.palette)}`,
        'Devuelve JSON válido con "summary" (1 frase concisa en español describiendo la personalidad visual y tono recomendado para esta marca).'
      ].join('\n');
      const raw = await this._askText(
        prompt,
        'Eres estratega de identidad visual. Responde únicamente con JSON válido.'
      );
      const parsed = extractJsonObject(raw);
      return Object.assign({}, base, {
        summary: (parsed && typeof parsed.summary === 'string' && parsed.summary.trim()) || undefined,
        provider: this.name,
        model: this.model,
        deterministic: false
      });
    } catch (err) {
      console.warn('⚠️ GeminiProvider.analyzeBrand fallback determinístico:', err.message);
      return Object.assign({}, base, { fallbackFrom: 'gemini' });
    }
  }

  async generateInsights(input) {
    this._assertAvailable();
    const base = await this.fallback.generateInsights(input);
    try {
      const p = (input && input.profile) || {};
      const prompt = [
        `Perfil: ${p.nombre_perfil || 'Sin nombre'} (${rules.normalizeTipo(p.tipo || 'personal')})`,
        `Insights actuales: ${JSON.stringify((base.insights || []).slice(0, 5))}`,
        'Devuelve JSON válido con "nextBestAction" (1 acción prioritaria concreta en español de máximo 140 caracteres para aumentar conversiones en esta tarjeta).'
      ].join('\n');
      const raw = await this._askText(
        prompt,
        'Eres consultor de conversión digital para VYNK. Responde únicamente con JSON válido.'
      );
      const parsed = extractJsonObject(raw);
      return Object.assign({}, base, {
        nextBestAction: (parsed && typeof parsed.nextBestAction === 'string' && parsed.nextBestAction.trim()) || undefined,
        provider: this.name,
        model: this.model,
        deterministic: false
      });
    } catch (err) {
      console.warn('⚠️ GeminiProvider.generateInsights fallback determinístico:', err.message);
      return Object.assign({}, base, { fallbackFrom: 'gemini' });
    }
  }

  async chat(input) {
    this._assertAvailable();
    const message = String((input && input.message) || '').trim();
    const profile = (input && input.profile) || {};
    if (!message) {
      return this.fallback.chat(input);
    }

    try {
      const context = [
        `Perfil del usuario: ${profile.nombre_perfil || 'Sin nombre'}`,
        `Categoría: ${rules.normalizeTipo(profile.tipo || 'personal')}`,
        profile.slug ? `Enlace público: /u/${profile.slug}` : 'Enlace público: pendiente de asignar',
        `Pregunta del usuario: ${message}`
      ].join('\n');

      const reply = await this._askText(
        context,
        'Eres el asistente integrado de VYNK (plataforma de tarjetas digitales con QR, NFC y bloques interactivos). Responde en español claro, directo y práctico en máximo 3 oraciones.'
      );

      if (!reply) throw new Error('Respuesta vacía de Gemini');
      return {
        reply,
        provider: this.name,
        model: this.model,
        deterministic: false
      };
    } catch (err) {
      console.warn('⚠️ GeminiProvider.chat fallback determinístico:', err.message);
      const fb = await this.fallback.chat(input);
      return Object.assign({}, fb, { fallbackFrom: 'gemini' });
    }
  }
}

module.exports = { GeminiProvider };
