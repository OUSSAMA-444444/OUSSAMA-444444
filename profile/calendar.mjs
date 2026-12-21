// Read only the signed-out graph. Never request repository activity, titles,
// links or a breakdown of which days include private contributions.
const dayMs = 86400000;
export function publicCalendar(html, end) {
  const headline = html.match(/([\d,]+)\s+contributions?\s+in the last year/i);
  const total = Number(headline?.[1].replaceAll(',', ''));
  const counts = new Map();
  for (const [, attrs, number] of html.matchAll(
    /<tool-tip\b([^>]*)>\s*(No|[\d,]+) contributions? on [^<]+<\/tool-tip>/gi,
  )) {
    const id = attrs.match(/\bfor="(contribution-day-component-\d+-\d+)"/)?.[1];
    if (id) counts.set(id, number === 'No' ? 0 : Number(number.replaceAll(',', '')));
  }
  const days = [];
  for (const [cell] of html.matchAll(/<td\b[^>]+>/gi)) {
    const date = cell.match(/\bdata-date="(\d{4}-\d\d-\d\d)"/)?.[1];
    const id = cell.match(/\bid="(contribution-day-component-\d+-\d+)"/)?.[1];
    if (date && id) days.push([date, counts.get(id)]);
  }
  days.sort(([a], [b]) => a.localeCompare(b));
  // GitHub starts on Sunday, including the leading days of the first week.
  if (
    days.length < 365 ||
    days.length > 371 ||
    days.at(-1)[0] !== end ||
    new Date(days[0][0]).getUTCDay() !== 0 ||
    days.some(
      ([date, n], i) =>
        !Number.isSafeInteger(n) || n < 0 || Date.parse(date) !== Date.parse(days[0][0]) + i * dayMs,
    ) ||
    days.reduce((sum, [, n]) => sum + n, 0) !== total
  )
    throw Error('Incomplete public calendar');
  return { kind: 'contributions', days, start: days[0][0] };
}

export async function profileCalendar(login, end) {
  const response = await fetch(
    'https://github.com/users/' + encodeURIComponent(login) + '/contributions',
    {
      headers: { 'Accept-Language': 'en-US', 'User-Agent': 'profile-cards' },
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
    },
  );
  if (!response.ok) throw Error('Calendar request failed');
  return publicCalendar(await response.text(), end);
}
