import {afterEach, describe, expect, it, vi} from 'vitest';
import {
  DEFAULT_GEMINI_MODEL,
  EXCLUDED_MODEL_REGEX,
  HIGH_PRECISION_GEMINI_MODEL,
  PRESET_GEMINI_MODELS,
  SECONDARY_FALLBACK_MODEL,
  callGeminiApi,
  getGeminiFallbackChain,
  isExcludedGeminiModel,
  normalizeSelectableGeminiModel,
} from '../core/geminiClient';

describe('Gemini Client v13.0 (2027-01-01 Lifecycle & Hydrogen Upgrade)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('exports updated 2027 model constants and 1-click user presets', () => {
    expect(DEFAULT_GEMINI_MODEL).toBe('gemini-3.5-flash-lite');
    expect(HIGH_PRECISION_GEMINI_MODEL).toBe('gemini-4-hydrogen');
    expect(SECONDARY_FALLBACK_MODEL).toBe('gemini-3.8-flash');
    expect(PRESET_GEMINI_MODELS.map((p) => p.id)).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-4-hydrogen',
    ]);
  });

  it('blocks retired models (2.5/2.0/1.5) and excluded models while allowing 2027 GA models', () => {
    expect(isExcludedGeminiModel('gemini-2.5-flash')).toBe(true);
    expect(isExcludedGeminiModel('gemini-2.5-pro')).toBe(true);
    expect(isExcludedGeminiModel('gemini-2.0-flash')).toBe(true);
    expect(isExcludedGeminiModel('gemini-1.5-pro')).toBe(true);
    expect(isExcludedGeminiModel('gemini-4-neon')).toBe(true);
    expect(EXCLUDED_MODEL_REGEX.test('models/gemini-2.5-flash')).toBe(true);

    expect(isExcludedGeminiModel('gemini-3.5-flash-lite')).toBe(false);
    expect(isExcludedGeminiModel('gemini-4-hydrogen')).toBe(false);
    expect(isExcludedGeminiModel('gemini-3.8-flash')).toBe(false);

    expect(normalizeSelectableGeminiModel('gemini-2.5-flash')).toBe(DEFAULT_GEMINI_MODEL);
    expect(normalizeSelectableGeminiModel('gemini-3.5-flash')).toBe(HIGH_PRECISION_GEMINI_MODEL);
    expect(normalizeSelectableGeminiModel('gemini-4-hydrogen')).toBe(HIGH_PRECISION_GEMINI_MODEL);
  });

  it('builds safe ordered fallback chains for both Flash-Lite and Hydrogen primary choices', () => {
    expect(getGeminiFallbackChain('gemini-3.5-flash-lite')).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
    ]);
    expect(getGeminiFallbackChain('gemini-4-hydrogen')).toEqual([
      'gemini-4-hydrogen',
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
    ]);
  });

  it('rejects retired models in callGeminiApi and sends x-goog-api-key header only (never ?key=)', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      callGeminiApi({
        apiKey: 'AIza-dummy-test-key',
        model: 'gemini-2.5-flash',
        contents: [{role: 'user', parts: [{text: 'hello'}]}],
      }),
    ).rejects.toThrow(/지원 종료되었거나 제외된 모델/);
    expect(fetchMock).not.toHaveBeenCalled();

    // Verify automatic fallback from primary (429) -> fallback (200) with x-goog-api-key header only
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({error: {message: 'Resource exhausted'}}),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{content: {parts: [{text: '{"ok":true}'}]}}],
        }),
      });

    const result = await callGeminiApi({
      apiKey: 'AIza-dummy-test-key',
      model: HIGH_PRECISION_GEMINI_MODEL,
      contents: [{role: 'user', parts: [{text: 'test'}]}],
      jsonMode: true,
    });

    expect(result.model).toBe(DEFAULT_GEMINI_MODEL);
    expect(result.text).toBe('{"ok":true}');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [firstUrl, firstOpts] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [secondUrl, secondOpts] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(firstUrl).toContain('/models/gemini-4-hydrogen:generateContent');
    expect(firstUrl).not.toContain('?key=');
    expect((firstOpts.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'AIza-dummy-test-key',
    );
    expect(secondUrl).toContain('/models/gemini-3.5-flash-lite:generateContent');
    expect(secondUrl).not.toContain('?key=');
    expect((secondOpts.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'AIza-dummy-test-key',
    );
  });
});
