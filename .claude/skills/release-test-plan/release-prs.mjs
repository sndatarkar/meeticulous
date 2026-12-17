// Lists every PR inside a release → main merge, with descriptions.
//   node .claude/skills/release-test-plan/release-prs.mjs [release PR number] [file to save descriptions in]
// Goes by each PR's merge commit, not by "Merge pull request #N" messages: a PR that landed
// inside another PR's branch (#730 and #735 in #757) is merged on GitHub but has no such message.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 2e8 }).trim();
const LIMIT = 300;
const [wanted, saveTo] = process.argv.slice(2);

run('git', 'fetch', '-q', 'origin');
const list = (...args) => JSON.parse(run('gh', 'pr', 'list', '--state', 'merged', ...args));
const release = wanted
  ? JSON.parse(run('gh', 'pr', 'view', wanted, '--json', 'number,title,body,baseRefName,mergeCommit,mergedAt'))
  : list('--base', 'main', '--limit', '30', '--json', 'number,title,body,baseRefName,headRefName,mergeCommit,mergedAt')
    .filter(pr => pr.headRefName.startsWith('release/'))
    .sort((a, b) => b.mergedAt.localeCompare(a.mergedAt))[0];
const sha = release?.mergeCommit?.oid;
if (!sha || release.baseRefName !== 'main') throw new Error('Not a merged release PR into main');

const shipped = new Set(run('git', 'rev-list', `${sha}^1..${sha}`).split('\n'));
const merged = list('--limit', String(LIMIT), '--json', 'number,title,body,baseRefName,mergeCommit');
const prs = merged
  .filter(pr => pr.number !== release.number && shipped.has(pr.mergeCommit?.oid))
  .sort((a, b) => a.number - b.number);

console.log(`#${release.number} ${release.title}\nmerge commit ${sha}, merged ${release.mergedAt}\n${prs.length} PRs:`);
for (const pr of prs) {
  const listed = new RegExp(`#${pr.number}\\b`).test(release.body || '');
  console.log(`#${pr.number} ${pr.title}${listed ? '' : '   <- not in the release PR body'}`);
}
const known = new Set(prs.map(pr => pr.number));
const bullets = [...(release.body || '').matchAll(/^\s*[-*] #(\d+)\b/gm)].map(match => Number(match[1]));
const extra = bullets.filter(number => !known.has(number));
if (extra.length) console.log(`In the release PR body but not found in the merge: ${extra.map(n => `#${n}`).join(', ')}`);
if (saveTo) writeFileSync(saveTo, prs.map(pr => `######## #${pr.number} ${pr.title}\n${pr.body}\n`).join('\n'));
