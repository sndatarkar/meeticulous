describe('anthropicClient', () => {
  const OLD = process.env.ANTHROPIC_API_KEY;
  afterEach(() => {
    if (OLD === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = OLD;
    jest.resetModules();
  });

  test('isConfigured false + getClient null when key absent', () => {
    delete process.env.ANTHROPIC_API_KEY;
    jest.resetModules();
    const c = require('../../services/ai/anthropicClient');
    expect(c.isConfigured()).toBe(false);
    expect(c.getClient()).toBeNull();
  });

  test('exposes model ids', () => {
    const c = require('../../services/ai/anthropicClient');
    expect(c.MODELS.generate).toBe('claude-haiku-4-5-20251001');
    expect(c.MODELS.regenerate).toBe('claude-haiku-4-5-20251001');
  });

  test('logs token usage per call, tagged with the calling file:line', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test';
    jest.resetModules();
    const msg = { model: 'claude-haiku-4-5-20251001', usage: { input_tokens: 1200, output_tokens: 80, cache_read_input_tokens: 0 } };
    jest.doMock('@anthropic-ai/sdk', () => jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn().mockResolvedValue(msg),
        stream: jest.fn(() => ({ finalMessage: () => Promise.resolve(msg) })),
      },
    })));
    const info = jest.spyOn(console, 'info').mockImplementation(() => {});
    const client = require('../../services/ai/anthropicClient').getClient();
    await client.messages.create({});
    client.messages.stream({});
    await new Promise((r) => setImmediate(r));
    const lines = info.mock.calls.filter((c) => c[0] === '[ai-usage]').map((c) => JSON.parse(c[1]));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ model: msg.model, in: 1200, out: 80 });
    expect(lines[0].from).toMatch(/^anthropicClient\.test\.js:\d+$/);
    info.mockRestore();
    jest.dontMock('@anthropic-ai/sdk');
  });

  test('isConfigured true when key present', () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test';
    jest.resetModules();
    const c = require('../../services/ai/anthropicClient');
    expect(c.isConfigured()).toBe(true);
  });
});
