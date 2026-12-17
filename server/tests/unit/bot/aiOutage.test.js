jest.mock('../../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));
jest.mock('../../../utils/notificationDedupe', () => ({ alreadyNotified: jest.fn() }));
const mockInsert = jest.fn(async () => ({}));
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: () => ({ insert: mockInsert }) } }));
const { adminAlert } = require('../../../utils/adminAlert');
const { alreadyNotified } = require('../../../utils/notificationDedupe');
const { reportAiFailure, _reset } = require('../../../services/ai/aiOutage');

const EMPTY = new Error('400 {"error":{"message":"Your credit balance is too low to access the Anthropic API."}}');
beforeEach(() => { _reset(); jest.clearAllMocks(); adminAlert.mockResolvedValue({ sent: true }); alreadyNotified.mockResolvedValue(false); });

test('empty credits send one email a day', async () => {
  expect(await reportAiFailure(EMPTY)).toBe(true);
  expect(await reportAiFailure(EMPTY)).toBe(false);
  expect(adminAlert).toHaveBeenCalledTimes(1);
  expect(adminAlert.mock.calls[0][0].lines.join(' ')).toMatch(/credits are used up/);
});

test('a restart does not send it again the same day', async () => {
  alreadyNotified.mockResolvedValue(true);
  expect(await reportAiFailure(EMPTY)).toBe(false);
  expect(adminAlert).not.toHaveBeenCalled();
});

test('a bad key alerts; a busy service does not', async () => {
  expect(await reportAiFailure(Object.assign(new Error('nope'), { status: 429 }))).toBe(false);
  expect(await reportAiFailure(Object.assign(new Error('nope'), { status: 401 }))).toBe(true);
});

test('never throws, and tries again when the email did not go out', async () => {
  const quiet = jest.spyOn(console, 'warn').mockImplementation(() => {});
  adminAlert.mockRejectedValueOnce(new Error('smtp'));
  expect(await reportAiFailure(EMPTY)).toBe(false);
  _reset(); adminAlert.mockResolvedValueOnce({ sent: false });
  expect(await reportAiFailure(EMPTY)).toBe(false);
  expect(await reportAiFailure(EMPTY)).toBe(true);
  quiet.mockRestore();
});
