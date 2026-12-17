'use strict';
// docsAnswer.js — answer from a help article without the AI, when the AI cannot be reached.
//
// The search often finds the right article, but only the model could turn it into a reply,
// so an outage looked like "I don't know" and every question was handed to the team
// (2026-12-10 to 12-17, empty credits). An article is used only when its heading is clearly
// about the question: sharing a wrong page is worse than asking a person.

const STOP = new Set(('a an the and or but of for to in on at by with from as is are am was were be been do does did doing can could will would should may might must have has had i me my we our us you your u ur it its this that these those '
  + 'how what why when where which who whom there here not no yes if so then than too very just also any some all more most less get getting got give need want wants please pls help hey hi hello tithi team guys ever better best good really '
  + 'meeticulous com www http https about into out up off own').split(' '));
const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|es|s|e)$/, '') : w.replace(/s$/, ''));
const wordsOf = (s) => new Set(String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
  .filter((w) => w.length > 1 && !STOP.has(w)).map(stem));

const HELP_FILE = /^docs\/help\/([a-z0-9-]+)\.md$/;

// Headings must cover most of the question, and the question most of the heading:
// "more appointments" is not answered by "Online appointments and the meeting link".
function fits(asked, heading) {
  const topic = wordsOf(heading);
  if (!asked.size || !topic.size) return false;
  const shared = [...asked].filter((w) => topic.has(w)).length;
  return shared / asked.size >= 0.6 && shared / topic.size >= 0.6;
}

const plain = (md) => String(md || '')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`>]/g, '').replace(/\s+/g, ' ').trim();

// The article's first paragraph, cut at a sentence when it is long.
function intro(content) {
  const para = String(content || '').split(/\n\s*\n|\n(?=[#-])/).map((p) => p.replace(/^#+ .*\n?/, '').trim()).find((p) => p && !/^[-#|]/.test(p));
  const text = plain(para);
  if (text.length <= 280) return text;
  const cut = text.slice(0, 280);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > 60 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

// chunks: search results, best first. → { title, path, intro, source_file } | null
function findDoc(question, chunks) {
  const asked = wordsOf(question);
  for (const c of chunks || []) {
    const slug = (HELP_FILE.exec(c?.source_file || '') || [])[1];
    if (slug && fits(asked, c.heading)) {
      return { title: c.heading, path: `/help/docs/${slug}`, intro: intro(c.content), source_file: c.source_file };
    }
  }
  return null;
}

// Community posts are plain text, the chat renders links.
const linkTo = (doc, community) => (community ? `meeticulous.com${doc.path}` : `[${doc.title}](${doc.path})`);
const composeAnswer = (doc, community) => [doc.intro, `${community ? 'The full answer is here:' : 'Read the full answer:'} ${linkTo(doc, community)}`].filter(Boolean).join('\n\n');
const withDoc = (line, doc, community) => (doc ? `${line}\n\nThis page may help in the meantime: ${linkTo(doc, community)}` : line);

module.exports = { findDoc, composeAnswer, withDoc };
