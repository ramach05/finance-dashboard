import { readFile } from 'node:fs/promises';

const [logPath = '/tmp/ci.log', title = 'CI output'] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
const sha = process.env.GITHUB_SHA;

if (!token || !repository || !sha) {
  console.log('publish-ci-log: missing GITHUB_TOKEN/GITHUB_REPOSITORY/GITHUB_SHA, skipping');
  process.exit(0);
}

let lines;
try {
  lines = (await readFile(logPath, 'utf8')).split('\n');
} catch {
  lines = [`no output captured for ${logPath}`];
}

const excerpt = [...lines.slice(0, 25), '... truncated ...', ...lines.slice(-140)].join('\n').slice(-30_000);
const payload = {
  name: 'ci-diagnostics',
  head_sha: sha,
  status: 'completed',
  conclusion: 'failure',
  output: { title, summary: `\`\`\`\n${excerpt}\n\`\`\`` },
};

const response = await fetch(`https://api.github.com/repos/${repository}/check-runs`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'finance-dashboard-ci',
  },
  body: JSON.stringify(payload),
});

console.log('publish-ci-log:', response.status, await response.text());
