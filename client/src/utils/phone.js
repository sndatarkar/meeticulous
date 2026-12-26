// An Indian mobile: 10 digits starting 6 to 9, with or without +91 (founder, 2026-12-25). A number typed
// with another country's code still passes: guests abroad can book, so they must be able to log in.
const digitsOf = (v) => String(v || "").replace(/[\s\-().]/g, "");
const isAbroad = (n) => n.startsWith("+") && !n.startsWith("+91");
export const isPhone = (v) => {
  const n = digitsOf(v);
  return isAbroad(n) ? /^\+[1-9]\d{7,14}$/.test(n) : /^(\+?91)?[6-9]\d{9}$/.test(n);
};
// Only once enough is typed to be a whole number: no scolding halfway through.
export const phoneLooksWrong = (v) => {
  const n = digitsOf(v);
  return !isAbroad(n) && n.replace(/^\+91/, "").replace("+", "").length >= 10 && !isPhone(v);
};
export const PHONE_HINT = "Enter a 10-digit mobile number that starts with 6, 7, 8 or 9.";

// Where we only ever ring the number, an office landline is fine too (founder, 2026-12-26: Enterprise form).
// It needs its area code with 0 or +91 in front: ten bare digits could be from any country. Gives back the
// number to send, or null.
export const callPhone = (v) => {
  const n = digitsOf(v);
  const india = n.match(/^(?:\+?91|(?:\+?91)?0)([1-9]\d{9})$/);
  return india ? `+91${india[1]}` : isPhone(v) ? n : null;
};
export const CALL_PHONE_HINT = "Enter a mobile number, or a landline with its area code, like 022 1234 5678.";

// Checkouts with a country-code picker. A number typed with its own country code wins over the
// picker; a 91 or 0 that autofill put in front of an Indian number is dropped, not doubled.
export const fullPhone = (dialCode, typed) => {
  const n = digitsOf(typed);
  if (isAbroad(n)) return n;
  return dialCode + (dialCode === "+91" ? n.replace(/^(?:\+?91|0)(?=\d{10}$)/, "") : n.replace("+", ""));
};
export const isCheckoutPhone = (dialCode, typed) =>
  digitsOf(typed).replace("+", "").length >= 8 && isPhone(fullPhone(dialCode, typed));
