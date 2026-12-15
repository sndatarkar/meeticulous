// KYC field rules, one function per step: form values in, { field: message } out.
// The server re-checks everything (kycController.submitKyc); keep the two in step.

// +91 98765 43210 / 09876543210 → 9876543210
export const normalizeMobile = (v) => String(v || '').replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAN = /^[A-Z]{3}[ABCEFGHJKLPT][A-Z][0-9]{4}[A-Z]$/; // 4th letter = holder type
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const keepErrors = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

export const personalErrors = (p) => {
  const email = p.email.trim().toLowerCase();
  return keepErrors({
    full_name: !p.full_name.trim() && 'Enter your full name',
    // gmail.com is the only Gmail domain, so gmail.con / gmail.comm is always a typo.
    email: (!EMAIL.test(email) && 'Enter a valid email')
      || (/@gmail\.(?!com$)/.test(email) && 'Did you mean gmail.com?'),
    phone: !/^[6-9]\d{9}$/.test(normalizeMobile(p.phone)) && 'Enter a 10-digit Indian mobile number',
    pan_number: !PAN.test(p.pan_number.trim().toUpperCase()) && 'Enter a valid PAN, like ABCPE1234F',
  });
};

export const bankErrors = (b, confirmAccount) => {
  const account = b.account_number.replace(/\s/g, '');
  return keepErrors({
    holder_name: !b.holder_name.trim() && 'Enter the account holder name',
    bank_name: !b.bank_name.trim() && 'Enter the bank name',
    account_number: !/^[0-9]{6,18}$/.test(account) && 'Enter a valid account number (6 to 18 digits)',
    confirm_account: confirmAccount.replace(/\s/g, '') !== account && 'The account numbers don\'t match',
    ifsc: !IFSC.test(b.ifsc.trim().toUpperCase()) && 'Enter a valid IFSC, like HDFC0001234',
  });
};

export const addressErrors = (a) => keepErrors({
  addr_street1: !a.addr_street1.trim() && 'Enter your address line 1',
  // Razorpay Route requires street2 on the linked account: collect it, don't skip.
  addr_street2: !a.addr_street2.trim() && 'Enter your address line 2',
  addr_city: !a.addr_city.trim() && 'Enter your city',
  addr_state: !a.addr_state.trim() && 'Choose your state',
  addr_postal_code: !/^[1-9][0-9]{5}$/.test((a.addr_postal_code || '').replace(/\s/g, '')) && 'Enter a 6-digit PIN code',
});
