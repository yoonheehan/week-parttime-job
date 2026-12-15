import robotsParser from 'robots-parser';
import { setTimeout as pause } from 'node:timers/promises';
import notes from '../../../data/reviewed.json' with { type: 'json' };
import { mon, alba, sites, seongnam, districts, kst, monList, albaList } from '../config.js';
import { workDates, filterJob, identify } from './filter.js';
import { parseList, parseDetail } from './parse.js';

const agent = 'Harukok/2.0 (+personal weekend job finder)';
const ttl = 30 * 60 * 1000;
const cache = new Map();
const inFlight = new Map();

export function startingBoard(now = kst()) {
  const cached = sites.map(site => cache.get(site));
  if (cached.every(entry => entry && entry.until > Date.now() && entry.value.report.time.slice(0,10) === now.slice(0,10))) {
    return combine(cached.map(entry => entry.value), now);
  }
  return {
    dates: workDates(now.slice(0,10)),
    jobs: notes.map(row => filterJob(row, now)).filter(Boolean).map(j => ({ ...j, archived: true })),
    reports: []
  };
}

export function lists(site, dates) {
  if (site === sites[0]) return dates.map(d => page => monList(d, page));
  const batches = [seongnam, districts.slice(1,3), districts.slice(3,5), districts.slice(5,8),
    districts.slice(8,11), districts.slice(11)];
  return batches.map(areas => page => albaList(areas, page));
}

// No user-controlled remote paths, redirects, cookies or application requests.
function reader(base, signal) {
  let rules;
  let next = 0;
  return async url => {
    if (new URL(url).origin !== base) throw new Error('허용되지 않은 주소');
    if (rules && !rules.isAllowed(url, agent)) throw new Error('공개 접근 제한');
    await pause(Math.max(0, next - Date.now()), undefined, { signal });
    next = Date.now() + 480;
    const response = await fetch(url, {
      redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
      headers: { 'user-agent': agent, 'accept-language': 'ko-KR,ko;q=0.9' }
    });
    if ([403, 429].includes(response.status)) throw new Error('공개 접근 제한');
    if (!response.ok) throw new Error('원문 응답 실패');
    const html = await response.text();
    if (!rules) {
      if (url !== base + '/robots.txt' || !/user-agent:/i.test(html)) throw new Error('공개 범위 확인 실패');
      rules = robotsParser(url, html.replace(/\r/g,''));
    }
    return html;
  };
}

export async function scan(site, now, readPage) {
  const isMon = site === sites[0];
  const base = isMon ? mon : alba;
  const signal = AbortSignal.timeout(32000);
  const read = readPage || reader(base, signal);
  const listing = new Map();
  const candidates = new Map();
  const jobs = [];
  const report = { site, read: 0, checked: 0, matched: 0, pages: 0, errors: 0, limited: false, time: now };
  const dates = workDates(now.slice(0,10));
  const batches = lists(site, dates);
  function failure(err) {
    report.errors++;
    if (signal.aborted || err.message === '공개 접근 제한' || report.errors >= 4) throw err;
  }

  try {
    await read(base+'/robots.txt');
    // Recheck previously reviewed details, even if they slipped past the page cutoff.
    for (const row of notes) {
      const origin = identify(row.url);
      if (origin?.site === site && filterJob(row, now)) candidates.set(origin.url, row);
    }
    const pages = batches.map(make => ({ make, page: 1 }));
    for (const { make, page } of pages) {
      try {
        const { result, pages: count } = parseList(site, await read(make(page)));
        report.pages++;
        for (const item of result) listing.set(item.url, item);
        if (page < count && page < (isMon ? 3 : 2) && pages.length < 10) {
          pages.push({ make, page: page+1 });
        } else if (count > page) report.limited = true;
      } catch (err) { failure(err); }
    }
    const score = item => (['성남시','강남구','강동구'].includes(item.district) ? 1 : 0) +
      (/보조|안내|캐셔|접수|행사|시험|배포|진열|매장|계산|사무|채점|전단|주말/.test(item.summary) ? 2 : 0);
    const possible = [...listing.values()].filter(r => r.possible).sort((a,b) => score(b)-score(a));
    for (const { url } of possible) if (!candidates.has(url)) candidates.set(url, null);
    report.limited ||= candidates.size > 18;
    for (const [url, reviewed] of [...candidates].slice(0,18)) {
      try {
        const html = await read(url);
        report.checked++;
        const job = parseDetail(site, html, url, now, reviewed);
        if (job) jobs.push(job);
      } catch (err) { failure(err); }
    }
  } catch (err) {
    report.errors ||= 1;
    report.message = signal.aborted ? '조회 시간 초과' : err.message === '공개 접근 제한' ? err.message : '일부 페이지에 연결할 수 없어요';
  }
  report.read = listing.size;
  report.matched = jobs.length;
  if (report.errors && !report.pages && !jobs.length && isMon) {
    jobs.push(...startingBoard(now).jobs);
    report.fallback = jobs.length;
  }
  return { jobs, report };
}

function current(site, now) {
  const entry = cache.get(site);
  if (entry && entry.until > Date.now() && entry.value.report.time.slice(0,10) === now.slice(0,10)) {
    return entry.value;
  }
  if (!inFlight.has(site)) {
    inFlight.set(site, scan(site, now).then(value => {
      cache.set(site, { value, until: Date.now() + (value.report.errors ? 5 * 60000 : ttl) });
      return value;
    }).finally(() => inFlight.delete(site)));
  }
  return inFlight.get(site);
}

function combine(results, now) {
  const jobs = results.flatMap(r => r.jobs).filter(j => j.cutoff > now);
  const reports = results.map(({ report }) => ({ ...report,
    matched: jobs.filter(j => j.site === report.site && !j.archived).length
  }));
  return { jobs, dates: workDates(now.slice(0,10)), reports };
}

export async function board() {
  const now = kst();
  const results = await Promise.all(sites.map(site => current(site, now)));
  return combine(results, kst());
}
