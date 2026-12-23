/**
 * A key stored for the whole repository can be read by a workflow on any branch. The
 * production keys live in the protected GitHub environment "production" (main only, the
 * owner approves each run), so a job that uses one must name that environment.
 */
const fs = require('fs');
const path = require('path');

const DIR = path.resolve(__dirname, '../../../.github/workflows');
const PRODUCTION_KEYS = /secrets\.(PROD_\w+|VERCEL_TOKEN|VOYAGE_API_KEY)\b/;

// Job blocks of a workflow: everything below "jobs:", split at two-space keys.
const jobsOf = (text) => {
  const body = text.replace(/\r/g, '').split(/^jobs:\s*$/m)[1] || '';
  return body.split(/^(?= {2}[\w-]+:\s*$)/m).filter((b) => /^ {2}[\w-]+:/.test(b));
};
const files = fs.readdirSync(DIR).filter((f) => /\.ya?ml$/.test(f)).map((f) => [f, fs.readFileSync(path.join(DIR, f), 'utf8')]);

test('every job that uses a production key runs in the protected environment', () => {
  const using = [];
  const open = [];
  for (const [file, text] of files) {
    for (const job of jobsOf(text)) {
      if (!PRODUCTION_KEYS.test(job)) continue;
      const name = `${file}: ${job.match(/^ {2}([\w-]+)/)[1]}`;
      using.push(name);
      if (!/^ {4}environment: production\s*$/m.test(job)) open.push(name);
    }
  }
  expect(using).toEqual(expect.arrayContaining(['deploy-vercel.yml: deploy', 'reseed-bot-kb.yml: reseed']));
  expect(open).toEqual([]);
});

test('no production key is used outside a job, where the environment would not apply', () => {
  for (const [file, text] of files) {
    const head = text.replace(/^\s*#.*$/gm, '').split(/^jobs:\s*$/m)[0];
    expect([file, PRODUCTION_KEYS.test(head)]).toEqual([file, false]);
  }
});

test('no workflow runs code of a pull request with access to secrets', () => {
  for (const [file, text] of files) expect([file, /pull_request_target/.test(text.replace(/^\s*#.*$/gm, ''))]).toEqual([file, false]);
});
