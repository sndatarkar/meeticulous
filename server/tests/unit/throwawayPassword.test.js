// Accounts created server-side (Google host signup, guest email/phone OTP) get a
// password nobody uses. Supabase Auth enforces its password policy on
// admin.createUser too, so a password that misses one required character class
// blocks EVERY new signup (2026-12: `goog_<ts>_<base36>` had no uppercase →
// "Password should contain at least one character of each…" → create_failed).
const { throwawayPassword } = require('../../utils/throwawayPassword');

// The strictest policy Supabase offers ("lowercase, uppercase, digits and
// symbols") — the one live on the Meeticulous project since Dec 2026.
const SUPABASE_SYMBOLS = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";

describe('throwawayPassword', () => {
  it('satisfies the strictest Supabase password policy, every time', () => {
    for (let i = 0; i < 500; i++) {
      const pw = throwawayPassword();
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[0-9]/);
      expect([...pw].some((c) => SUPABASE_SYMBOLS.includes(c))).toBe(true);
      expect(pw.length).toBeGreaterThanOrEqual(32);
      // bcrypt (Supabase) only reads the first 72 bytes.
      expect(pw.length).toBeLessThanOrEqual(72);
    }
  });

  it('is unguessable — no two calls repeat', () => {
    const seen = new Set(Array.from({ length: 1000 }, throwawayPassword));
    expect(seen.size).toBe(1000);
  });
});
