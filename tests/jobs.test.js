import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sites, mon, alba, districts, seongnam, kst } from '../src/lib/config.js';
import { filterJob, workDates, singleDate, area, identify } from '../src/lib/server/filter.js';
import { parseList, parseDetail } from '../src/lib/server/parse.js';
import { scan, lists, startingBoard } from '../src/lib/server/feed.js';
import notes from '../data/reviewed.json' with { type:'json' };

const now = '2026-12-15T21:00';
const input = notes[0];
const monUrl = mon+'/jobs/detail/101';
const albaUrl = alba+'/job/Detail?adid=202';
const monRow = '<div class="recruit-list-template__base-list-wrap"><div class="list-header__item">총 1건</div><li><a href="/jobs/detail/101?sc=2">시험 보조</a>시급 11,000원 09:00~12:00 기간/요일하루(1일)주1일12/19 접수방법 온라인지원 근무지 서울 강남구 수서동 마감일 12/18</li></div>';
const albaRow = '<table id="NormalInfo"><tr><td class="title"><a href="/job/Detail?adid=202&listmenucd=SHORT">사무보조</a></td><td class="local">서울 강남구</td><td class="data">09:00~12:00</td></tr></table>';
const details = (isMon) => (isMon ?
  '<div class="detail-recruit-base__header"><h1>시험 보조<span class="detail-recruit-base__title-end-time">~12/18</span></h1><div class="detail-recruit-base__company">테스트</div><em>기업인증</em></div><div class="DetailRecruitArea_test"><p>서울 강남구 일원동 복사</p></div>' :
  '<div class="detail-primary__company">테스트</div><h2 class="detail-primary__title">사무보조</h2><span class="detail-primary__tag">기업인증</span><p class="workplace-addr__text">경기도 성남시 분당구</p>') +
  Object.entries({근무기간:isMon?'하루(1일) 12.19(토)':'1일 (12월 19일)',근무시간:'09:00~12:00',근무요일:'토',급여:'시급 11,000원',모집마감:isMon?'2026-12-18':'상시모집'})
  .map(([k,v]) => '<dl><dt class="detail-def__term">'+k+'</dt><dd>'+v+'</dd></dl>').join('');

test('Korean calendar accepts one explicit weekend or holiday shift across years', () => {
  assert.deepEqual(workDates('2026-12-15'), ['2026-12-19','2026-12-20','2026-12-26','2026-12-27']);
  assert.equal(singleDate('1일 (2월 9일)','2027-02-01'),'2027-02-09');
  assert.equal(singleDate('하루(1일) 1.2(토)','2026-12-25'),'2027-01-02');
  for (const p of ['1일 (12월 16일)','하루(1일)12.19(일)','12월 19~20일','주말','하루(1일) 12.19(토) 협의가능']) assert.ok(!singleDate(p,now.slice(0,10)));
  assert.equal(kst(Date.parse('2026-12-18T15:00:00Z')), '2026-12-19T00:00');
});
test('regions include Gangnam, eastern Seoul and each Seongnam district', () => {
  const urls = lists(sites[1],[]).map(fn => new URL(fn(1)).searchParams.get('strAreaMulti')).join(',');
  for (const d of [...seongnam, ...districts.slice(1)]) assert.ok(urls.includes('||'+d+'||'));
  assert.equal(area('서울특별시 강남구 광평로'), '강남구');
  assert.ok(!area('서울 강서구 강남구 사무소'));
  assert.ok(!area('부산 강서구'));
  assert.ok(!identify('https://www.albamon.com.evil.invalid/jobs/detail/1'));
  assert.ok(!identify(mon+'/jobs/apply/1'));
});
test('exclude sensitive, adult, unsafe, heavy, variable and unverified offers', () => {
  for (const title of ['만 19세 이상','쿠 팡','상·하차','입금대행','홀덤','계좌대여','선입금','근무 협의','미성년자 불가','운반','19+','야간']) {
    assert.equal(filterJob({...input, title},now), null, title);
  }
  for (const patch of [{business:false},{closed:true},{single:false},{amount:40000},{amount:9000},{finish:'12:00'},{start:'05:00'},{deadline:'2026-12-11'}]) {
    assert.equal(filterJob({...input, ...patch},now),null);
  }
  assert.equal(filterJob(notes[1],now).total,82560);
  assert.equal(filterJob(input,now).hourly,16667);
  assert.equal(filterJob(input,'2026-12-19T07:00'),null);
  assert.equal(filterJob({...input,date:'2027-02-09',deadline:'2027-02-09',amount:10320,unit:'시급'},'2027-02-01T10:00'),null);
});
test('both public layouts produce actionable results without transmitting data', async () => {
  for (const [index, list, url] of [[0,monRow,monUrl],[1,albaRow,albaUrl]]) {
    const site = sites[index];
    const detail = details(!index);
    assert.equal(parseList(site,list).result[0].url,url);
    const result = await scan(site,now,async requested => {
      if (requested.endsWith('robots.txt')) return '';
      if (requested === url) return detail;
      if (requested.includes('/detail/')) return '마감된 공고';
      return list;
    });
    assert.equal(result.report.read,1);
    assert.equal(result.report.errors,0);
    assert.equal(result.jobs.length,1);
    assert.equal(result.jobs[0].total,33000);
    assert.equal(result.jobs[0].site,site);
    assert.equal(result.jobs[0].district,index ? '성남시':'강남구');
    for(const bad of [detail.replace('기업인증',''), detail.replace('09:00','시간협의 09:00'), detail.replace('테스트','쿠팡'), detail.replace('12:00','15:00'),detail+'마감되었습니다']) {
      assert.equal(parseDetail(site,bad,url,now),null);
    }
  }
});
test('failures differ from zero results, old reviews expire', async () => {
  assert.throws(() => parseList(sites[0],'<h1>차단</h1>'));
  const fail = await scan(sites[1],now,async () => { throw Error('bad response'); });
  assert.equal(fail.report.errors,1);
  assert.equal(startingBoard('2027-01-01T00:00').jobs.length,0);
});
