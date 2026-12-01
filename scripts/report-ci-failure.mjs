import { readFile } from 'node:fs/promises';

const [logPath = '/tmp/ci.log', title = 'CI step'] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
const sha = (process.env.GITHUB_SHA ?? '').slice(0, 7);
const runUrl = process.env.GITHUB_SERVER_URL
  ? `${process.env.GITHUB_SERVER_URL}/${repository}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : '';

if (!token || !repository) {
  console.log('report-ci-failure: missing GITHUB_TOKEN/GITHUB_REPOSITORY, skipping');
  process.exit(0);
}

let lines;
try {
  lines = (await readFile(logPath, 'utf8')).split('\n');
} catch {
  lines = [`no output captured for ${logPath}`];
}

const excerpt = [...lines.slice(0, 20), '... truncated ...', ...lines.slice(-160)].join('\n').slice(-40_000);
const body = `${title} failed on \`${sha}\`${runUrl ? ` ([run](${runUrl}))` : ''}.\n\n\`\`\`\n${excerpt}\n\`\`\`\n`;

const response = await fetch(`https://api.github.com/repos/${repository}/issues`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'finance-dashboard-ci',
  },
  body: JSON.stringify({ title: `CI failure ${sha}: ${title}`, body }),
});

console.log('report-ci-failure:', response.status, (await response.text()).slice(0, 200));
