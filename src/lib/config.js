export const sites = ['알바몬', '알바천국'];
export const districts = ['성남시', '강남구', '송파구', '강동구', '서초구', '광진구', '성동구', '동대문구', '중랑구', '성북구', '강북구', '도봉구', '노원구'];
export const roles = { guide: '행사·안내', store: '매장·계산', education: '교육·시험 보조', organize: '사무·가벼운 정리' };
export const days = { sat: '토요일', sun: '일요일', holiday: '설·추석 연휴' };
export const won = n => n.toLocaleString('ko-KR') + '원';
export const kst = (ms = Date.now()) => new Date(ms + 9 * 3600000).toISOString().slice(0, 16);
export const md = date => Number(date.slice(5, 7)) + '월 ' + Number(date.slice(8, 10)) + '일';
export const weekdays = '일월화수목금토';
export const duration = m => [m >= 60 ? Math.floor(m/60)+'시간' : '', m%60 ? m%60+'분' : ''].filter(Boolean).join(' ');
export const mon = 'https://www.albamon.com';
export const alba = 'https://www.alba.co.kr';
export const monList = (date, page = 1) => mon + '/jobs/short-term?' + new URLSearchParams({
  page, selectedWorkDays: date, workPeriodTypes: 'ONE_DAY', size: 50
});
export const albaList = (areas, page = 1) => alba + '/job/period/Short?' + new URLSearchParams({
  shortCategory: 'H01', hidSortCnt: 100, page,
  strAreaMulti: areas.map(a => (a.startsWith('성남시 ') ? '031' : '02') + '||' + a + '||').join(',')
});
export const seongnam = ['성남시 분당구', '성남시 수정구', '성남시 중원구'];
