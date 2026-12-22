// When a search is given its page, the API has already sent that page's results.
// This hands them to it, so one search is one request and is logged once. In memory
// and used once: a reload or Back always asks again.
let held = null;

export function holdAnswer(href, data) { held = { href, data }; }

export function takeAnswer(href) {
  const data = held?.href === href ? held.data : null;
  held = null;
  return data;
}
