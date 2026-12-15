import { districts, kst, weekdays, mon, alba, sites } from '../config.js';
import { blocks, roles } from './patterns.js';
import { createHash } from 'node:crypto';

const minimum = { 2026: 10320, 2027: 10700 };
const holidays = new Map();
for (const [month, first, last, label] of [
  ['2026-02', 16, 18, '설'], ['2026-09', 24, 26, '추석'],
  ['2027-02', 6, 9, '설'], ['2027-09', 14, 16, '추석']
]) {
  for (let d = first; d <= last; d++) holidays.set(month + '-' + pad(d), label + ' 연휴');
}

function pad(n) { return String(n).padStart(2, '0'); }
function minutes(s) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)) return NaN;
  return Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
}

export function workDay(date) {
  const d = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== date) return null;
  return holidays.has(date) ? 'holiday' : ['sun', null, null, null, null, null, 'sat'][d.getUTCDay()];
}

export function workDates(today) {
  const start = Date.parse(today);
  return Array.from({ length: 15 }, (_, i) => new Date(start + i * 86400000).toISOString().slice(0,10))
    .filter(workDay);
}

export function singleDate(period, today) {
  const parts = period.replace(/\s/g, '').match(/^(?:하루\(1일\)|1일)\(?(?:(20\d{2})[.년/-])?(\d{1,2})[./월-](\d{1,2})일?(?:\(([월화수목금토일])\))?\)?$/);
  if (!parts) return null;
  const [, yyyy, mm, dd, weekday] = parts;
  return workDates(today).find(day => (!yyyy || day.startsWith(yyyy)) &&
    day.slice(5) === pad(+mm)+'-'+pad(+dd) && (!weekday || weekday === weekdays[new Date(day).getUTCDay()]));
}

export function area(s) {
  if (/^(?:경기(?:도)?\s*)?성남시(?:\s|분당구|수정구|중원구|$)/.test(s)) return '성남시';
  const m = s.match(/^서울(?:특별시|시)?\s*([가-힣]+?구)(?:\s|$)/);
  return m && districts.includes(m[1]) ? m[1] : null;
}

function compact(s) { return s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9가-힣+]/g, ''); }
export function excluded(s) {
  const clean = compact(s);
  return blocks.some(re => re.test(clean)) || /(?:^|[^a-z])bar(?:$|[^a-z])/i.test(s);
}

export function identify(url) {
  const m = url.match(/^https:\/\/(?:www|m)\.albamon\.com\/jobs\/detail\/(\d+)$/);
  if (m) return { site: sites[0], url: mon + '/jobs/detail/' + m[1] };
  const a = url.match(/^https:\/\/www\.alba\.co\.kr\/job\/Detail\?adid=(\d+)$/);
  if (a) return { site: sites[1], url: alba + '/job/Detail?adid=' + a[1] };
  return null;
}

// Input consists only of public conditions, never contact details or full HTML.
export function filterJob(row, now = kst()) {
  const origin = identify(row.url);
  const district = area(row.address);
  const dayType = workDay(row.date);
  if (!origin || !district || !dayType || !row.business || !row.single || row.closed ||
      !row.title?.trim() || !row.employer?.trim()) return null;
  const terms = [row.title, row.description, row.employer, row.address, row.restrictions].join(' ');
  if (excluded(terms)) return null;
  const duties = compact(row.title + ' ' + row.description);
  const role = Object.keys(roles).find(key => roles[key].test(duties));
  if (!role) return null;

  const start = minutes(row.start), finish = minutes(row.finish);
  const rest = row.breakMinutes ?? 0;
  const net = finish - start - rest;
  if (finish - start >= 240 && row.breakMinutes == null) return null;
  if (!(start >= 360 && finish <= 1320 && net >= 30 && net <= 480) ||
      !Number.isInteger(rest) || rest < 0 || rest > 120) return null;
  const hourly = row.unit === '일급' ? row.amount * 60 / net : row.amount;
  if (!Number.isInteger(row.amount) || !['시급','일급'].includes(row.unit) ||
      !(hourly >= minimum[row.date.slice(0,4)] && hourly <= 20000)) return null;

  const deadline = row.deadline;
  const starts = row.date + 'T' + row.start;
  const closing = deadline === '상시모집' ? starts : deadline + 'T' + (row.endtime || '23:59');
  if (deadline !== '상시모집' && (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
      !Number.isFinite(Date.parse(deadline)) || new Date(deadline).toISOString().slice(0,10) !== deadline ||
      deadline > row.date || (row.endtime && !Number.isFinite(minutes(row.endtime))))) return null;
  const cutoff = closing < starts ? closing : starts;
  if (cutoff <= now) return null;
  // Preserve bookmark IDs from the earlier local version.
  const id = createHash('sha256').update(row.originalUrl || row.url).digest('hex').slice(0,16);
  return {
    ...origin, id, title: row.title, agency: row.employer, district, address: row.address, role,
    dayType, special: holidays.get(row.date) || '', weekday: weekdays[new Date(row.date).getUTCDay()],
    startDate: row.date, start: row.start, finish: row.finish, minutes: net, rest, deadline, cutoff,
    unit: row.unit, amount: row.amount, hourly: Math.round(hourly),
    total: row.unit === '시급' ? Math.round(row.amount * net / 60) : row.amount,
    questions: row.questions || 0, facts: row.notes || [], checked: row.checked,
    posted: row.posted || '', channel: row.channel || '원문에서 지원 방법 확인'
  };
}
