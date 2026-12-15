import { load } from 'cheerio';
import { sites, mon, alba } from '../config.js';
import { singleDate, area, excluded, filterJob } from './filter.js';

const text = el => el.text().trim().replace(/\s+/g, ' ');
const count = s => Number(s.replaceAll(',', ''));
const clockRange = /([01]?\d|2[0-3]):([0-5]\d)\s*[~∼～–-]\s*([01]?\d|2[0-3]):([0-5]\d)/g;
function times(s) {
  return [...s.matchAll(clockRange)].map(([, h, m, hh, mm]) =>
    [h.padStart(2,'0') + ':' + m, hh.padStart(2,'0') + ':' + mm]);
}

export function parseList(site, html) {
  const $ = load(html);
  const isMon = site === sites[0];
  const rows = $(isMon ? '.recruit-list-template__base-list-wrap li:has(a[href*="/jobs/detail/"])' :
    '#NormalInfo tr:has(td.title a[href*="adid="])');
  const result = [];
  rows.each((_, el) => {
    const row = $(el);
    const href = row.find(isMon ? 'a[href*="/jobs/detail/"]' : 'td.title a[href*="adid="]').first().attr('href');
    const id = href?.match(isMon ? /\/jobs\/detail\/(\d+)/ : /[?&]adid=(\d+)/i)?.[1];
    if (!id) return;
    const url = isMon ? mon + '/jobs/detail/' + id : alba + '/job/Detail?adid=' + id;
    const summary = text(row);
    const location = isMon ? summary.match(/근무지\s*(.+?)마감일/)?.[1] : text(row.find('td.local'));
    const district = area(location || '');
    const screening = isMon ? summary.replace(/기간\/요일하루\(1일\)주1일/, '') : summary;
    const range = times(isMon ? summary : text(row.find('td.data')))[0];
    const possible = Boolean(district && range && range[0] >= '06:00' && range[1] <= '22:00' &&
      range[0] < range[1] && !excluded(screening) && !/시간협의|익일\)|서빙|세척|심부름|부동산|설문|급식|세팅|보험|이사\/|모니터링/.test(summary));
    result.push({ url, possible, district, summary });
  });
  const total = text($('.list-header__item').first()).match(/총\s*([\d,]+)\s*건/);
  if (!result.length && !(/일치하는 알바가 없습니다|검색 결과가 없습니다|채용정보가 없습니다|검색결과가 없습니다/.test(text($('body'))) || total && count(total[1]) === 0)) {
    throw new Error('목록 형식 확인 필요');
  }
  return { result, pages: isMon && total ? Math.ceil(count(total[1])/50) : result.length >= 100 ? 2 : 1 };
}

function deadlineInfo(value) {
  if (/^상시모집/.test(value)) return { deadline: '상시모집' };
  const match = value.match(/(20\d\d)[./-](\d\d)[./-](\d\d)(?:\s+(\d\d:\d\d))?/);
  if (!match) return {};
  return { deadline: match.slice(1,4).join('-'), endtime: match[4] };
}

export function parseDetail(site, html, url, now, reviewed) {
  const $ = load(html);
  $('script, style, noscript, .tooltip-dl, .detail-recruit-base__title-end-time').remove();
  const isMon = site === sites[0];
  const first = selector => text($(selector).first());
  const title = first(isMon ? 'h1' : '.detail-primary__title');
  const employer = first(isMon ? '.detail-recruit-base__company' : '.detail-primary__company');
  const address = first(isMon ? '[class*="DetailRecruitArea_"] > p' : '.workplace-addr__text').replace(/\s*복사$/, '');
  const badge = isMon ? '.detail-recruit-base__header em' : '.detail-primary__tag';
  const business = $(badge).toArray().some(el => text($(el)) === '기업인증');
  const body = text($('body'));
  if (/마감된 공고|마감되었습니다|모집이 종료|모집완료|공고가 종료|마감된 채용|채용이 완료/.test(body)) return null;
  if (!title || !employer || !address) throw new Error('상세 형식 확인 필요');

  const fields = new Map();
  $(isMon ? 'dt' : '.detail-def__term').each((_, el) => {
    const label = text($(el));
    if (!fields.has(label)) fields.set(label, text($(el).parent().find('dd')));
  });
  const field = key => fields.get(key) || '';
  const date = singleDate(field('근무기간'), now.slice(0,10));
  const ranges = times(field('근무시간'));
  if (!date || !ranges.length || new Set(ranges.map(r => r.join())).size !== 1) return null;
  const [start, finish] = ranges[0];
  const breaks = field('근무시간').match(/휴게\s*(?:시간)?\s*[:：]?\s*(\d+)\s*분/);
  const wage = field('급여').replace(/\s/g,'').match(/^(시급|일급)([\d,]+)원(?![~∼～+-])/);
  if (!wage) return null;
  const unit = wage[1], amount = count(wage[2]);
  const same = reviewed && reviewed.date === date && reviewed.start === start &&
    reviewed.finish === finish && reviewed.amount === amount && reviewed.unit === unit &&
    reviewed.employer === employer && area(reviewed.address) === area(address);
  const days = field('근무요일');
  const ambiguousDay = /협의|선택|조율|미정/.test(days);
  // The reviewed store notice repeats its one fixed date despite the optional day tag.
  if (ambiguousDay && !(same && days.includes(date.slice(5).replace('-', '.')) && /하루 단기근무/.test(days))) return null;
  const restrictions = ['근무시간','급여','연령','성별','지원자격','기타조건','고용형태','모집분야','근무기간'].map(field).join(' ');
  if (excluded(title + ' ' + restrictions) || /(성인|19금|19세|미성년|주류|유흥|쿠팡|운반|상하차)/.test(field('우대사항') + field('우대조건'))) return null;
  const entries = [...title.matchAll(/(?:^|[^\d:])(\d{1,2})\s*(?:월\s*|[./])(\d{1,2})(?![\d만시원])/g)];
  if (entries.some(([, m, d]) => +m > 0 && +m <= 12 && +d > 0 && +d <= 31 &&
      (+m !== +date.slice(5,7) || +d !== +date.slice(8)))) return null;
  const posted = (isMon ? body : first('.detail-date')).match(/20\d\d[-.]\d\d[-.]\d\d/)?.[0].replaceAll('.', '-');
  const questions = Number(body.match(/사전질문\s*(\d+)\s*문항/)?.[1] || 0);
  return filterJob({
    title: same ? reviewed.title : title, employer, address, date, start, finish, business,
    url, originalUrl: reviewed?.url, single: true, amount, unit, ...deadlineInfo(field('모집마감')),
    description: [title,field('업직종'),field('모집직종'),field('모집분야')].join(' '),
    restrictions, breakMinutes: breaks ? Number(breaks[1]) : undefined,
    posted, checked: now.slice(0,10), questions: Math.min(questions,10),
    notes: same ? reviewed.notes : [],
    channel: same ? reviewed.channel : /온라인\s*지원/.test(body.split('지원방법')[1] || '') ? site+' 온라인 지원' : ''
  }, now);
}
