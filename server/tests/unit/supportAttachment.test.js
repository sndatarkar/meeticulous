// Private support attachments (audit B11): uploads go to the private `support`
// bucket and the message stores `support://<threadId>/<key>`; a send only accepts
// an attachment that points into THIS thread. supportChatService mocked.

jest.mock('../../services/supportChatService', () => ({
  createThread: jest.fn(), postMessage: jest.fn(), getThread: jest.fn(), listMessages: jest.fn(),
  setSubjectIfEmpty: jest.fn(), setStatus: jest.fn(), hasHumanReply: jest.fn(), alertReopen: jest.fn(),
  signedUrl: jest.fn(),
}));
jest.mock('../../services/botService', () => ({ askBot: jest.fn().mockResolvedValue({ answer: 'x', escalate: false }) }));
jest.mock('../../services/supportActions', () => ({ detectAction: jest.fn(() => null), runAction: jest.fn() }));
jest.mock('../../services/supportContextService', () => ({ getSupportContext: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn().mockResolvedValue(false) }));
const mockUpload = jest.fn();
const mockStorageFrom = jest.fn(() => ({ upload: mockUpload }));
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    storage: { from: (...a) => mockStorageFrom(...a) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { is_host: true }, error: null }) }) }) }),
  },
}));

const chat = require('../../services/supportChatService');
const { uploadAttachment, sendMessage, startTopic } = require('../../controllers/supportController');

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const mkRes = () => { const r = {}; r.json = jest.fn(() => r); r.status = jest.fn(() => r); return r; };
const user = { id: 'u1', phone: '+9199', name: 'Rahul' };
const thread = { id: 't1', user_id: 'u1', status: 'bot' };

beforeEach(() => {
  jest.clearAllMocks();
  chat.getThread.mockResolvedValue({ ...thread });
  chat.postMessage.mockImplementation(async (m) => ({ id: 'm1', ...m }));
  chat.signedUrl.mockResolvedValue('https://sb.test/sign/abc?token=1');
  mockUpload.mockResolvedValue({ error: null });
});

test('upload stores in the private support bucket and returns path + signed preview url', async () => {
  const res = mkRes();
  await uploadAttachment({ user, params: { id: 't1' }, file: { buffer: PNG } }, res);
  expect(mockStorageFrom).toHaveBeenCalledWith('support');
  const key = mockUpload.mock.calls[0][0];
  expect(key).toMatch(/^t1\/\d+_[a-z0-9]+\.png$/);
  const out = res.json.mock.calls[0][0];
  expect(out.path).toBe(`support://${key}`);
  expect(out.url).toBe('https://sb.test/sign/abc?token=1');
});

test('sendMessage keeps an attachment that points into this thread', async () => {
  const res = mkRes();
  await sendMessage({ user, params: { id: 't1' }, body: { body: 'see', attachment_url: 'support://t1/1_ab.png' } }, res);
  expect(chat.postMessage).toHaveBeenCalledWith(expect.objectContaining({ attachmentUrl: 'support://t1/1_ab.png' }));
});

test.each([
  ['a public url', 'https://evil.test/x.png'],
  ['another thread', 'support://t2/1_ab.png'],
  ['a traversal', 'support://t1/../t2/1_ab.png'],
  ['a signed url', 'https://sb.test/storage/v1/object/sign/support/t1/1_ab.png?token=x'],
])('sendMessage drops %s', async (_n, url) => {
  const res = mkRes();
  await sendMessage({ user, params: { id: 't1' }, body: { body: 'see', attachment_url: url } }, res);
  expect(chat.postMessage.mock.calls[0][0].attachmentUrl).toBeUndefined();
});

test('startTopic never posts an attachment (no upload can target a topic that does not exist yet)', async () => {
  chat.createThread.mockResolvedValue({ id: 'tn', status: 'bot' });
  const res = mkRes();
  await startTopic({ user, body: { attachment_url: 'https://evil.test/x.png' } }, res);
  expect(chat.postMessage).not.toHaveBeenCalled();
  expect(res.status).toHaveBeenCalledWith(201);
});
