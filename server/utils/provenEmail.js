'use strict';

const { supabaseAdmin } = require('../config/supabase');
const { throwawayPassword } = require('./throwawayPassword');

// Marker in the auth user's app_metadata: the address that was proven, so that it does
// not cover a later one. Only the service role can write it.
const provenMark = (email) => ({ email_proven: String(email || '').toLowerCase().trim() });

// Call when someone has just proven the email of an existing account (Google,
// LinkedIn or a code sent to it) and before a session is made. The account may be
// older than that proof, with a password somebody else chose. The first time, that
// password is replaced and every open session ends; later calls change nothing.
// Returns true when sessions were ended. Throws on any failure: the caller must
// then not sign anyone in.
async function claimProvenEmail(userId) {
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error || !data?.user) throw error || new Error('Auth user not found');
  const user = data.user;
  const mark = provenMark(user.email);
  if (mark.email_proven && user.app_metadata?.email_proven === mark.email_proven) return false;

  // Only an 'email' identity can hold a password. Without one there is nothing to replace.
  const hasPasswordLogin = (user.identities || []).some((i) => i.provider === 'email');
  // Supabase ends all of the user's sessions when the admin API changes the password.
  const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    ...(hasPasswordLogin && { password: throwawayPassword() }),
    app_metadata: mark,
  });
  if (authErr) throw authErr;
  if (!hasPasswordLogin) return false;

  // Access tokens already handed out live up to an hour; this cuts them off now. A few
  // seconds back, so a small clock difference never hits the session made next.
  const { error: rowErr } = await supabaseAdmin.from('profiles').update({
    password_set: false,
    sessions_valid_after: new Date(Date.now() - 5000).toISOString(),
  }).eq('id', userId);
  if (rowErr) throw rowErr;
  return true;
}

module.exports = { provenMark, claimProvenEmail };
