const express = require('express');
const request = require('supertest');
jest.mock('../../services/analyticsIngest', () => ({ ingest: jest.fn(), originAllowed: (o) => o === 'https://meeticulous.com' }));
jest.mock('../../utils/logger', () => ({ logger: { error: jest.fn() } }));
const { logger } = require('../../utils/logger');

let app;
beforeEach(() => {
  jest.clearAllMocks();
  jest.isolateModules(() => { app = express(); app.use(express.json()); app.use('/api/analytics', require('../../routes/analyticsRoutes')); });
});
const crash = (body, origin = 'https://meeticulous.com') => request(app).post('/api/analytics/crash').set('Origin', origin).send(body);

test('logs the error and page pattern, and nothing else it is sent', async () => {
  const r = await crash({ message: 'x is not a function', stack: 'at Page', path: '/:username/:slug', chunk: true, email: 'a@b.com', user_id: 'u1' });
  expect(r.status).toBe(202);
  expect(logger.error).toHaveBeenCalledWith({ type: 'CLIENT_CRASH', message: 'x is not a function', stack: 'at Page', path: '/:username/:slug', chunk: true });
});
test('caps lengths and removes emails and long numbers', async () => {
  await crash({ message: `bad a@b.com 9876543210 ${'x'.repeat(900)}`, path: '/p' });
  const { message } = logger.error.mock.calls[0][0];
  expect(message).not.toMatch(/a@b|9876543210/);
  expect(message.length).toBeLessThanOrEqual(300);
});
test('other sites, empty and non-text bodies are ignored, still 202', async () => {
  expect((await crash({ message: 'x' }, 'https://evil.example')).status).toBe(202);
  expect((await crash({})).status).toBe(202);
  expect((await crash({ message: { a: 1 } })).status).toBe(202);
  expect(logger.error).not.toHaveBeenCalled();
});
test('a crash loop cannot flood the log', async () => {
  for (let i = 0; i < 70; i += 1) await crash({ message: 'loop' });
  expect(logger.error).toHaveBeenCalledTimes(60);
});
