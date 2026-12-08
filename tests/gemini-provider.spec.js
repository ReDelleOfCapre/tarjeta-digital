const { test, expect } = require('@playwright/test');
const { GeminiProvider } = require('../services/ai/gemini');
const { getProvider } = require('../services/ai');

test.describe('VYNK AI — GeminiProvider (Interactions API)', () => {
  test('se mantiene inactivo cuando VYNK_AI_PROVIDER no es gemini', () => {
    const prevProvider = process.env.VYNK_AI_PROVIDER;
    try {
      process.env.VYNK_AI_PROVIDER = 'deterministic';
      const p = new GeminiProvider({ apiKey: 'dummy' });
      expect(p.isAvailable()).toBe(false);
      expect(getProvider().name).toBe('deterministic');
    } finally {
      if (prevProvider === undefined) delete process.env.VYNK_AI_PROVIDER;
      else process.env.VYNK_AI_PROVIDER = prevProvider;
    }
  });

  test('degrada a DeterministicProvider si la API key es inválida', async () => {
    const prevProvider = process.env.VYNK_AI_PROVIDER;
    try {
      process.env.VYNK_AI_PROVIDER = 'gemini';
      const p = new GeminiProvider({ apiKey: 'invalid-test-key' });
      expect(p.isAvailable()).toBe(true);

      const bioRes = await p.generateBio({
        profile: { nombre_perfil: 'Café Sierra', tipo: 'restaurant' }
      });
      expect(bioRes.bio).toContain('Café Sierra');
      expect(bioRes.fallbackFrom).toBe('gemini');
      expect(bioRes.deterministic).toBe(true);
    } finally {
      if (prevProvider === undefined) delete process.env.VYNK_AI_PROVIDER;
      else process.env.VYNK_AI_PROVIDER = prevProvider;
    }
  });
});
