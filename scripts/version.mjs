import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const file = 'src/version.ts';
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();
const versionOf = source => source.match(/APP_VERSION = '([\d.]+)'/)?.[1];

export function nextVersion(current) {
  if (!/^\d+\.\d+\.\d$/.test(current)) throw Error('Invalid TutorFlipbook version');
  const [major, minor, patch] = current.split('.').map(Number);
  return [major, minor + Number(patch === 9), (patch + 1) % 10].join('.');
}

export function isUpgrade(paths) {
  return paths.some(path => /^(src\/|public\/|index\.html$|vite\.config\.ts$|firestore\.rules$|package\.json$|bun\.lock$)/.test(path) && path !== file);
}

function install() {
  if (!existsSync('.git') || process.env.CI || process.env.VERCEL) return;
  const settings = git('config', '--list', '--name-only').split('\n');
  if (settings.includes('core.hookspath') || existsSync(git('rev-parse', '--git-path', 'hooks/pre-commit'))) return;
  git('config', '--local', 'core.hooksPath', '.githooks');
}

function bump() {
  if (!isUpgrade(git('diff', '--cached', '--name-only', '-z').split('\0'))) return;
  const base = versionOf(git('show', 'HEAD:' + file));
  const source = readFileSync(file, 'utf8');
  const staged = versionOf(git('show', ':' + file));
  const next = nextVersion(base);
  if (staged === next) return;
  if (staged !== base || git('diff', '--name-only', '--', file)) {
    throw Error('Kiểm tra thay đổi riêng trong src/version.ts trước khi commit.');
  }
  const date = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
  writeFileSync(file, source.replace("APP_VERSION = '" + base, "APP_VERSION = '" + next)
    .replace(/APP_BUILD_TIME = '[^']+'/,"APP_BUILD_TIME = '" + date + "'"));
  git('add', '--', file);
  console.log('TutorFlipbook v' + next);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === 'install') install();
  if (process.argv[2] === 'bump') bump();
}
