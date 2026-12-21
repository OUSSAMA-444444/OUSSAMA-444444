// Largest remainders keep the displayed key and the 100 squares in agreement.
export function shares(bytes) {
  if (!bytes) return [];
  const entries = Object.entries(bytes)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((n, [, size]) => n + size, 0);
  const visible = entries.filter(([, n], i) => i < 4 && n / total >= 0.01);
  const rest = entries.slice(visible.length).reduce((n, [, size]) => n + size, 0);
  if (rest) visible.push(['Other', rest]);
  const rows = visible.map(([name, n]) => ({
    name,
    exact: (n * 100) / total,
    count: Math.floor((n * 100) / total),
  }));
  const left = 100 - rows.reduce((sum, r) => sum + r.count, 0);
  rows
    .slice()
    .sort((a, b) => b.exact - b.count - (a.exact - a.count))
    .slice(0, left)
    .forEach((r) => r.count++);
  return rows.filter((r) => r.count);
}

export function streak(days) {
  let run = 0,
    best = 0,
    last = -1,
    total = 0;
  days.forEach(([, n], i) => {
    total += n;
    run = n ? run + 1 : 0;
    if (run > best) {
      best = run;
      last = i;
    }
  });
  return { total, current: run, best, first: last - best + 1, last };
}
