import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';

const [name, separator, ...command] = process.argv.slice(2);

if (!name || separator !== '--' || command.length === 0) {
  console.error('usage: run-step.mjs <step-name> -- <command ...>');
  process.exit(2);
}

const dir = process.env.CI_LOG_DIR ?? '/tmp/fd-ci';
mkdirSync(dir, { recursive: true });
const file = `${dir}/${name.replace(/[^a-z0-9._-]/gi, '_')}.log`;
const script = command.join(' ');

writeFileSync(file, `$ ${script}\n`);
const child = spawn('sh', ['-c', script], { stdio: ['ignore', 'pipe', 'pipe'] });
const forward = (chunk) => {
  process.stdout.write(chunk);
  appendFileSync(file, chunk);
};

child.stdout.on('data', forward);
child.stderr.on('data', forward);
child.on('error', (error) => {
  forward(Buffer.from(`${String(error)}\n`));
  process.exit(1);
});
child.on('exit', (code) => {
  appendFileSync(file, `\nexit=${code ?? 1}\n`);
  process.exit(code ?? 1);
});
