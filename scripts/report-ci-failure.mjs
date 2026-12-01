import { readdir, readFile } from 'node:fs/promises';

const dir = process.env.CI_LOG_DIR ?? '/tmp/fd-ci';
const job = process.env.JOB_NAME ?? 'ci';
const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
const sha = (process.env.GITHUB_SHA ?? '').slice(0, 7);
const runUrl = process.env.GITHUB_SERVER_URL && repository
  ? `${process.env.GITHUB_SERVER_URL}/${repository}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : '';

if (!token || !repository) {
  console.log('report-ci-failure: missing GITHUB_TOKEN/GITHUB_REPOSITORY, skipping');
  process.exit(0);
}

let actionsSteps = [];
try {
  const parsed = JSON.parse(process.env.FAILED_STEPS ?? '[]');
  actionsSteps = Array.isArray(parsed) ? parsed : Object.values(parsed?.steps ?? parsed ?? {});
} catch {
  actionsSteps = [];
}

const finished = new Set(['success', 'skipped', 'neutral']);
const namedFailures = actionsSteps
  .filter((step) => step?.outcome && !finished.has(step.outcome))
  .map((step) => step.name ?? 'step');

const files = (await readdir(dir).catch(() => [])).filter((name) => name.endsWith('.log')).sort();
const sections = [];
const failedLogs = [];

for (const name of files) {
  const text = await readFile(`${dir}/${name}`, 'utf8').catch(() => '');
  const lines = text.split('\n').filter((line) => line.trim() !== '');
  const exitLine = [...lines].reverse().find((line) => /^exit=\d+$/.test(line));
  if (exitLine !== 'exit=0') {
    failedLogs.push(name.replace(/\.log$/, ''));
  }
  sections.push([
    `===== ${name}${exitLine && exitLine !== 'exit=0' ? ` (FAILED ${exitLine})` : ''} =====`,
    ...lines.slice(0, 8),
    '... truncated ...',
    ...lines.slice(-70),
  ].join('\n'));
}

const failing = [...new Set([...namedFailures, ...failedLogs])];
const details = sections.length ? `\n\n\`\`\`\n${sections.join('\n').slice(-45_000)}\n\`\`\`` : '\n\nNo captured step output.';
const body = `Job \`${job}\` failed on \`${sha}\`${runUrl ? ` ([run](${runUrl}))` : ''}.` +
  (failing.length ? `\n\nFailing steps: ${failing.join(', ')}` : '') +
  details;

const response = await fetch(`https://api.github.com/repos/${repository}/issues`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'finance-dashboard-ci',
  },
  body: JSON.stringify({
    title: `CI failure ${sha}: ${job}${failing.length ? ` (${failing.join(', ')})` : ''}`,
    body,
  }),
});

console.log('report-ci-failure:', response.status, (await response.text()).slice(0, 160));
