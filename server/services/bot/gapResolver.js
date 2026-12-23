'use strict';

/**
 * gapResolver.js — auto-close knowledge gaps that the help docs now answer.
 *
 * logGap records every question Tithi couldn't answer (knowledge_gaps). When a help doc is
 * added or fixed and the KB is reseeded, many of those gaps are answered — but they stayed
 * open until someone ticked them by hand, so the weekly digest kept re-reporting solved
 * problems. This re-asks each open gap through the SAME grounded pipeline the widget uses
 * (hybrid retrieval → structured model call, no chat history) and marks it resolved only
 * when the model answers from a cited doc. Anything still escalating stays open for a human.
 *
 * Never touched: messages that need a person (their own refund, deleting their account, a hacked
 * account — a doc does not close them; a question about the refund RULE is checked like any other) and 👎 rows with no question text.
 * Budget-gated per model call, capped per run, one call per distinct question. Fails soft.
 *
 * Runs: before the weekly gap digest (gapDigest.runGapDigest) and after a KB reseed
 * (scripts/seedKnowledgeBase.js). Manual: node scripts/resolveKnowledgeGaps.js [--dry-run]
 */

const anthropicClient = require('../ai/anthropicClient');
const botBudget = require('../../lib/botBudget');

const MAX_PER_RUN = 60;

const norm = (s) => String(s || '').toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();

// Can the docs answer this question right now? → { answered, answer, sources } | null on a
// hard stop (no key / over budget), so the caller can end the run early.
async function checkQuestion(question, bot) {
  if (!anthropicClient.isConfigured()) return null;
  const budget = await botBudget.tryConsume();
  if (!budget.allowed) return null;
  const embedding = await bot.embedRetrievalQuery(question);
  const chunks = await bot.retrieve(question, embedding);
  if (!chunks.length) return { answered: false };
  const out = await bot.callModel(bot.redactPii(question), chunks, []);
  if (!out || out.escalate || !String(out.answer || '').trim()) return { answered: false };
  const clean = bot.sanitizeAnswer(String(out.answer).trim());
  const nums = Array.isArray(out.source_numbers) ? out.source_numbers : [];
  // Community recall rows (institutional memory) are not docs — a gap closes on a help doc.
  const sources = [...new Set(nums.map((n) => chunks[n - 1]).filter(Boolean)
    .map((c) => c.source_file).filter((f) => /^docs\/help\//.test(f || '')))];
  if (!clean.safe || !sources.length) return { answered: false };
  return { answered: true, answer: clean.text, sources };
}

async function resolveCoveredGaps({ dryRun = false, limit = MAX_PER_RUN } = {}) {
  const { supabaseAdmin } = require('../../config/supabase');
  const bot = require('../botService'); // lazy: botService is heavy and requires this tree
  const { data, error } = await supabaseAdmin
    .from('knowledge_gaps')
    .select('id, question')
    .eq('resolved', false)
    .not('question', 'is', null)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) return { skipped: 'unavailable', error: error.message };

  // One model call per distinct question; every gap row asking it closes together.
  const byQ = new Map();
  for (const r of data || []) {
    const q = String(r.question || '').trim();
    if (!q || bot.needsPerson(q)) continue;
    const k = norm(q);
    if (!k) continue;
    if (!byQ.has(k)) byQ.set(k, { question: q, ids: [] });
    byQ.get(k).ids.push(r.id);
  }

  const resolved = [];
  const stillOpen = [];
  let checked = 0;
  for (const g of byQ.values()) {
    if (checked >= limit) break;
    let res;
    try { res = await checkQuestion(g.question, bot); } catch (e) {
      console.error('[gaps] check failed:', e.message);
      continue;
    }
    if (res === null) break; // no key / out of budget — stop, try again next run
    checked += 1;
    if (!res.answered) { stillOpen.push(g.question); continue; }
    if (!dryRun) {
      const { error: upErr } = await supabaseAdmin.from('knowledge_gaps').update({ resolved: true }).in('id', g.ids);
      if (upErr) { console.error('[gaps] resolve write failed:', upErr.message); continue; }
    }
    resolved.push({ question: g.question, rows: g.ids.length, sources: res.sources, answer: res.answer });
  }
  return { checked, resolved, stillOpen, dryRun };
}

module.exports = { resolveCoveredGaps, checkQuestion, MAX_PER_RUN };
