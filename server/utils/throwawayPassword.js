const crypto = require('crypto');

// Password for an account created server-side (Google host signup, guest
// email/phone OTP). Nobody ever types it — those users sign in with Google or an
// OTP — but Supabase Auth applies its password policy to admin.createUser too,
// so a value missing any required character class blocks every new signup.
// 192 random bits (base64url) + a fixed "Aa1!" tail that guarantees lowercase,
// uppercase, digit and symbol under the strictest Supabase policy. The tail adds
// no entropy and costs none. 36 chars, inside bcrypt's 72-byte limit.
const throwawayPassword = () => `${crypto.randomBytes(24).toString('base64url')}Aa1!`;

module.exports = { throwawayPassword };
