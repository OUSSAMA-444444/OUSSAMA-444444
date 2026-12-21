import { profileCalendar } from './calendar.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import config from './config.json' with { type: 'json' };

const login = config.username;
const day = 86400000;
export const iso = (d) => new Date(d).toISOString().slice(0, 10);
const end = iso(Date.now());
const start = iso(Date.parse(end) - 364 * day);
const token = process.env.GITHUB_TOKEN;

async function api(path, body) {
  // Public REST requests deliberately carry no credentials.
  const options = { signal: AbortSignal.timeout(45000), headers: { 'User-Agent': 'profile-cards' } };
  if (body)
    Object.assign(options, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: {
        ...options.headers,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
    });
  const response = await fetch('https://api.github.com' + path, options);
  if (!response.ok) throw Error('HTTP ' + response.status);
  return response.json();
}

async function attempt(label, work) {
  try {
    return await work();
  } catch {
    console.warn(label + ' unavailable');
    return null;
  }
}

// GraphQL is a fallback for public-only activity. If restricted activity is
// present, only the independently verified signed-out graph can supply totals.
export function calendar(collection) {
  if (
    collection.restrictedContributionsCount !== 0 ||
    collection.hasAnyRestrictedContributions !== false
  )
    throw Error('Restricted activity');
  const { weeks, totalContributions } = collection.contributionCalendar;
  const days = weeks.flatMap((w) => w.contributionDays).map((d) => [d.date, d.contributionCount]);
  if (
    days.length !== 365 ||
    days.some(([d, n], i) => d !== iso(Date.parse(start) + day * i) || !Number.isInteger(n) || n < 0) ||
    days.reduce((sum, [, n]) => sum + n, 0) !== totalContributions
  )
    throw Error('Incomplete calendar');
  return {
    days,
    kind: 'contributions',
    commits: collection.totalCommitContributions,
    prs: collection.totalPullRequestContributions,
    issues: collection.totalIssueContributions,
  };
}

async function graph() {
  const query = `query($login:String!,$from:DateTime!,$to:DateTime!){
    user(login:$login){
      followers {totalCount}
      repositories(first:100,ownerAffiliations:[OWNER],privacy:PUBLIC,isFork:false){
        pageInfo {hasNextPage}
        nodes {stargazerCount languages(first:100){pageInfo{hasNextPage} edges{size node{name}}}}
      }
      contributionsCollection(from:$from,to:$to){
        restrictedContributionsCount hasAnyRestrictedContributions
        totalCommitContributions totalPullRequestContributions totalIssueContributions
        contributionCalendar {totalContributions weeks{contributionDays{date contributionCount}}}
      }
    }
  }`;
  const result = await api('/graphql', {
    query,
    variables: { login, from: start + 'T00:00:00Z', to: end + 'T23:59:59Z' },
  });
  if (result.errors) throw Error('Incomplete query');
  const { repositories, followers, contributionsCollection } = result.data.user;
  if (
    repositories.pageInfo.hasNextPage ||
    repositories.nodes.some((r) => r.languages.pageInfo.hasNextPage)
  )
    throw Error('Incomplete pagination');
  const languages = {};
  for (const repo of repositories.nodes)
    for (const { size, node } of repo.languages.edges)
      languages[node.name] = (languages[node.name] ?? 0) + size;
  return {
    ...calendar(contributionsCollection),
    languages,
    followers: followers.totalCount,
    repos: repositories.nodes.length,
    stars: repositories.nodes.reduce((n, r) => n + r.stargazerCount, 0),
  };
}

async function search(type, page = 1) {
  const commits = type === 'commits';
  const filter = commits ? 'author-date:' : 'is:' + type + ' created:';
  const q = encodeURIComponent('author:' + login + ' ' + filter + start + '..' + end);
  const r = await api(
    '/search/' +
      (commits ? 'commits' : 'issues') +
      '?q=' +
      q +
      '&per_page=' +
      (commits ? 100 : 1) +
      '&page=' +
      page,
  );
  if (r.incomplete_results || !Number.isInteger(r.total_count)) throw Error('Partial search');
  return r;
}

async function publicCommits() {
  const first = await search('commits');
  if (first.total_count > 1000) return { commits: first.total_count };
  const byDay = new Map(Array.from({ length: 365 }, (_, i) => [iso(Date.parse(start) + day * i), 0]));
  const seen = new Set();
  for (let page = 1; page <= Math.ceil(first.total_count / 100); page++) {
    const result = page === 1 ? first : await search('commits', page);
    for (const item of result.items) {
      const date = iso(item.commit.author.date);
      if (item.repository.private !== false || !byDay.has(date)) throw Error('Unexpected search result');
      seen.add(item.repository.id + '/' + item.sha);
      byDay.set(date, byDay.get(date) + 1);
    }
  }
  if (seen.size !== first.total_count) throw Error('Search changed mid-request');
  return { kind: 'commits', commits: seen.size, days: [...byDay] };
}

async function rest() {
  const data = (await attempt('Public commits', publicCommits)) ?? {};
  data.prs = await attempt('Pull requests', async () => (await search('pr')).total_count);
  data.issues = await attempt('Issues', async () => (await search('issue')).total_count);
  data.followers = await attempt('Followers', async () => (await api('/users/' + login)).followers);
  const repos = await attempt('Repositories', async () => {
    const list = [];
    for (let page = 1; ; page++) {
      const batch = await api('/users/' + login + '/repos?per_page=100&page=' + page);
      list.push(...batch.filter((r) => r.private === false && !r.fork && r.owner.login === login));
      if (batch.length < 100) return list;
    }
  });
  if (repos) {
    data.repos = repos.length;
    data.stars = repos.reduce((n, r) => n + r.stargazers_count, 0);
    data.languages = await attempt('Language bytes', async () => {
      const totals = {};
      for (const repo of repos) {
        const bytes = await api('/repos/' + repo.full_name + '/languages');
        for (const [key, n] of Object.entries(bytes)) totals[key] = (totals[key] ?? 0) + n;
      }
      return totals;
    });
  }
  return data;
}

async function main() {
  const usePublic = process.argv.includes('--public');
  if (!token && !usePublic)
    return console.log('No GITHUB_TOKEN. Keeping cached data. Use --public for anonymous REST.');
  const job =
    process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_REPOSITORY === login + '/' + login;
  const data =
    (!usePublic && token && job && (await attempt('Contribution calendar', graph))) || (await rest());
  const displayed = await attempt('Signed-out contribution calendar', () => profileCalendar(login, end));
  // Replace the calendar as a whole. Its total includes more than commits.
  if (displayed) Object.assign(data, displayed);
  await mkdir(new URL('data/', import.meta.url), { recursive: true });
  await writeFile(
    new URL('data/github.json', import.meta.url),
    JSON.stringify({ login, start, end, ...data }) + '\n',
  );
  console.log(
    'Public snapshot:',
    end,
    data.kind ?? 'calendar unavailable',
    data.commits,
    data.prs,
    data.issues,
    data.stars,
    data.repos,
  );
  if (
    job &&
    (!data.days || !data.languages || [data.prs, data.issues, data.followers].some((n) => n == null))
  )
    throw Error('Incomplete refresh. Preserve the previous cards.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
