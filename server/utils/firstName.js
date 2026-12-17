// The name to call someone by. "Dr. Yukta Bawankar" is "Yukta", never "Dr.".
// Client twin: client/src/utils/firstName.js. Keep the two in step.
'use strict';

const TITLES = [
  // Titles people also write without the dot.
  /^(?:dr|mr|mrs|ms|prof|adv|smt)(?:\.\s*|\s+)/i,
  // Only with the dot: "Sri Lakshmi" and "Ca Nguyen" are real first names.
  /^(?:ar|er|ca|cs|shri|sri|pt|col|capt|maj|lt)\.\s*/i,
  // Chartered Accountant / Company Secretary, written in capitals: "CA Rohan Shah".
  /^(?:CA|CS)\s+(?=\S)/,
];

function firstName(name, fallback = '') {
  const full = String(name || '').trim();
  let rest = full;
  for (let prev = null; prev !== rest;) {
    prev = rest;
    TITLES.forEach((t) => { rest = rest.replace(t, ''); });
  }
  // Nothing but a title: show what they wrote.
  return (rest || full).split(/\s+/)[0] || fallback;
}

module.exports = firstName;
