// POST /api/contact/bug — public bug report → support email (+ optional screenshot).
jest.mock('../../utils/sendEmail', () => jest.fn().mockResolvedValue({ success: true }));
// Limiters hit a shared store; pass-through here (the route wiring is what's tested).
jest.mock('../../middleware/security', () => ({
  newsletterEmailLimiter: (req, res, next) => next(),
  newsletterIpLimiter: (req, res, next) => next(),
}));

const express = require('express');
const request = require('supertest');
const sendEmail = require('../../utils/sendEmail');
const { sniffImage } = require('../../controllers/contactController');

const app = express();
app.use(express.json());
app.use('/api/contact', require('../../routes/contactRoutes'));

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]);

beforeEach(() => sendEmail.mockClear());

describe('sniffImage', () => {
  test('detects real image signatures', () => {
    expect(sniffImage(PNG)).toBe('png');
    expect(sniffImage(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(12)]))).toBe('jpg');
    expect(sniffImage(Buffer.from('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp');
  });
  test('rejects non-images whatever their name', () => {
    expect(sniffImage(Buffer.from('<svg onload=alert(1)></svg>'))).toBeNull();
    expect(sniffImage(Buffer.alloc(2))).toBeNull();
  });
});

describe('POST /api/contact/bug', () => {
  test('sends an anonymous report (no email needed)', async () => {
    const res = await request(app).post('/api/contact/bug')
      .send({ description: 'Pay button <b>does nothing</b>', page_url: 'https://meeticulous.com/x' });
    expect(res.status).toBe(200);
    const mail = sendEmail.mock.calls[0][0];
    expect(mail.subject).toMatch(/^\[Bug\] /);
    expect(mail.html).toContain('&lt;b&gt;does nothing');
    expect(mail.html).not.toContain('<b>does');
    expect(mail.replyTo).toBeUndefined();
    expect(mail.attachments).toBeUndefined();
  });

  test('requires a description', async () => {
    const res = await request(app).post('/api/contact/bug').send({ page_url: '/x' });
    expect(res.status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  test('rejects a malformed optional email', async () => {
    const res = await request(app).post('/api/contact/bug').send({ description: 'x', email: 'nope' });
    expect(res.status).toBe(400);
  });

  test('honeypot: bot gets 200 but nothing is sent', async () => {
    const res = await request(app).post('/api/contact/bug').send({ description: 'buy now', website: 'spam.io' });
    expect(res.status).toBe(200);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  test('attaches a real image screenshot and sets reply-to', async () => {
    const res = await request(app).post('/api/contact/bug')
      .field('description', 'Calendar is blank')
      .field('email', 'guest@example.com')
      .attach('screenshot', PNG, { filename: 'shot.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    const mail = sendEmail.mock.calls[0][0];
    expect(mail.replyTo).toBe('guest@example.com');
    expect(mail.attachments).toEqual([{ filename: 'screenshot.png', content: PNG.toString('base64') }]);
  });

  test('rejects a non-image disguised as png', async () => {
    const res = await request(app).post('/api/contact/bug')
      .field('description', 'x')
      .attach('screenshot', Buffer.from('<html>not an image</html>'), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  test('rejects a screenshot over 2 MB', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]);
    const res = await request(app).post('/api/contact/bug')
      .field('description', 'x')
      .attach('screenshot', big, { filename: 'big.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/2 MB/);
  });
});
