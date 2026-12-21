// Run on the owner's computer. GitHub Actions never receives the CLI credential.
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import config from './config.json' with { type: 'json' };

export function parseTotal(value, today = new Date().toISOString().slice(0, 10)) {
  const { commits, asOf, ...extra } = JSON.parse(value);
  if (
    Object.keys(extra).length ||
    !Number.isSafeInteger(commits) ||
    commits < 0 ||
    typeof asOf !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(asOf) ||
    !Number.isFinite(Date.parse(asOf)) ||
    new Date(asOf).toISOString().slice(0, 10) !== asOf ||
    asOf > today
  )
    throw Error('Invalid commit snapshot');
  return { commits, asOf };
}

function gh(...args) {
  // Suppress CLI errors and debugging so raw API responses cannot enter logs.
  try {
    return execFileSync('gh', args, {
      encoding: 'utf8',
      timeout: 45000,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GH_HOST: 'github.com', GH_DEBUG: '', GH_PROMPT_DISABLED: '1' },
    }).trim();
  } catch {
    throw Error('GitHub CLI request failed. Check your sign-in and connectivity.');
  }
}

export function readTotal(request = gh, now = Date.now()) {
  const login = config.username;
  if (request('api', 'user', '--jq', '.login') !== login) throw Error('Unexpected GitHub account');
  const asOf = new Date(now).toISOString().slice(0, 10);
  const start = new Date(now - 364 * 86400000).toISOString().slice(0, 10);
  function count(filter) {
    const query = 'author:' + login + ' author-date:' + start + '..' + asOf + filter;
    const n = request(
      'api',
      '--method',
      'GET',
      'search/commits',
      '-f',
      'q=' + query,
      '-F',
      'per_page=1',
      '--jq',
      'select(.incomplete_results == false) | .total_count',
    );
    if (!/^\d+$/.test(n) || !Number.isSafeInteger(Number(n))) throw Error('Incomplete commit search');
    return Number(n);
  }
  const commits = count('');
  const visible = count(' is:public');
  const hidden = count(' is:private');
  // Fail closed after a sign-in or access change. Never replace the combined
  // number with a public-only count or add non-commit activity to the total.
  if (!hidden || commits !== visible + hidden) throw Error('Could not verify combined commit coverage');
  return { commits, asOf };
}

async function main() {
  if (process.env.GITHUB_ACTIONS) throw Error('Use a local GitHub CLI session');
  const value = JSON.stringify(readTotal());
  const repo = config.username + '/' + config.username;
  if (process.argv.includes('--publish')) {
    gh('variable', 'set', 'PROFILE_COMMIT_TOTAL', '--repo', repo, '--body', value);
    if (
      gh('api', 'repos/' + repo + '/actions/variables/PROFILE_COMMIT_TOTAL', '--jq', '.value') !== value
    )
      throw Error('Could not verify the published total');
  }
  await mkdir(new URL('data/', import.meta.url), { recursive: true });
  await writeFile(new URL('data/commit-total.json', import.meta.url), value + '\n');
  console.log(value);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
