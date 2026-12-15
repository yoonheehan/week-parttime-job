<script>
  import { onMount, tick, untrack } from 'svelte';
  import Icon from '#lib/Icon.svelte';
  import Filters from '#lib/Filters.svelte';
  import Listing from '#lib/Listing.svelte';
  import JobLoading from '#lib/JobLoading.svelte';
  import { sites, roles, districts, days, won, kst, duration, md, monList, albaList, seongnam } from '#lib/config.js';
  import './style.css';

  let { data } = $props();
  let feed = $state(untrack(() => data.initial));
  let now = $state(untrack(() => data.now));
  let filters = $state({ days: [], roles: [], areas: [] });
  let saved = $state([]);
  let query = $state('');
  let site = $state('');
  let sort = $state('time');
  let mode = $state('browse');
  let loading = $state(untrack(() => !data.initial.reports.length));
  let error = $state('');
  let message = $state('');
  let current = $state(null);
  let panel = $state('');
  let dialog, timer, results;
  const titles = { detail: '공고 상세', rules: '선별 기준', status: '공고 수집 현황', filters: '필터' };
  const filterKey = 'harukok:day-filters';
  const savedKey = 'harukok:bookmarks:v2';

  // Reviewed fallback entries are not the result of an in-progress search.
  const firstLoad = $derived(loading && !feed.reports.length);
  const jobs = $derived(firstLoad ? [] : feed.jobs.filter(j => j.cutoff > now));
  const kept = $derived(jobs.filter(j => saved.includes(j.id)));
  const list = $derived(mode === 'saved' ? kept : jobs);
  const normalize = text => text.toLowerCase().replace(/\s/g,'');
  const hits = $derived(list.filter(j =>
    (!filters.areas.length || filters.areas.includes(j.district)) &&
    (!filters.roles.length || filters.roles.includes(j.role)) &&
    (!filters.days.length || filters.days.includes(j.dayType) || j.weekday === '토' && filters.days.includes('sat') || j.weekday === '일' && filters.days.includes('sun')) &&
    normalize([j.title,j.address,j.agency,j.site,j.district,roles[j.role],days[j.dayType],j.special,md(j.startDate)].join(' ')).includes(normalize(query))
  ));
  const visible = $derived(hits.filter(j => !site || site === j.site).sort((a,b) => {
    const first = { time: a.minutes - b.minutes, new: b.posted.localeCompare(a.posted), soon: a.cutoff.localeCompare(b.cutoff),
      close: Number(b.district === '성남시') - Number(a.district === '성남시'), pay: b.total-a.total }[sort];
    return first || a.startDate.localeCompare(b.startDate) || a.start.localeCompare(b.start);
  }));
  const selected = $derived([...filters.days, ...filters.areas, ...filters.roles]);
  const incomplete = $derived(feed.reports.some(r => r.errors || r.limited));
  const unavailable = $derived(incomplete && feed.reports.every(r => r.errors && !r.pages));
  const noResultsYet = $derived(firstLoad || (!jobs.length && (Boolean(error) || unavailable)));
  const total = $derived(feed.reports.reduce((s,r) => s + r.read, 0));
  const stamp = $derived(feed.reports[0]?.time?.slice(11) || '');
  const areas = $derived(filters.areas.length ? filters.areas.flatMap(d => d === '성남시' ? seongnam : [d]) : ['강남구','송파구','강동구']);

  function notify(text) {
    message = text;
    clearTimeout(timer);
    timer = setTimeout(() => message = '', 2800);
  }
  async function refresh(manual = false) {
    loading = true;
    error = '';
    try {
      const r = await fetch('/api/jobs', { cache: 'no-store', signal: AbortSignal.timeout(41000) });
      if (!r.ok) throw new Error();
      const updated = await r.json();
      feed = updated;
      now = kst();
      if (manual) notify(incomplete ? '수집 현황에서 누락된 범위를 확인하세요.' : '30분간 보관되는 수집 결과를 확인했어요.');
    } catch (err) {
      error = err.name === 'TimeoutError' ? '공고를 불러오는 시간이 길어져 조회를 멈췄어요.' : '새 공고를 불러오지 못했어요.';
    }
    finally { loading = false; }
  }
  function toggle(j) {
    const remove = saved.includes(j.id);
    saved = remove ? saved.filter(id => id !== j.id) : [...saved,j.id];
    try {
      localStorage.setItem(savedKey,JSON.stringify(saved));
      notify(remove ? '저장을 해제했어요.' : '이 브라우저에 공고를 저장했어요.');
    } catch { notify('저장 공간을 확인해 주세요.'); }
  }
  function reset() { filters = { days: [], roles: [], areas: [] }; query = ''; site = ''; }
  function navigate(to) { mode = to; reset(); }
  function clearOne(value) {
    for (const k of Object.keys(filters)) filters[k] = filters[k].filter(v => v !== value);
  }
  function search(e) { e.preventDefault(); results.scrollIntoView({block: 'start'}); }
  async function open(which, job = null) {
    current = job;
    panel = which;
    await tick();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  let ready = $state(false);
  onMount(() => {
    try {
      const old = JSON.parse(localStorage.getItem('harukok:saved') || '{}');
      const ids = JSON.parse(localStorage.getItem(savedKey) || 'null');
      saved = Array.isArray(ids) ? ids : Object.values(old).filter(j => sites.includes(j.site)).map(j => j.id);
      const values = JSON.parse(localStorage.getItem(filterKey) || '{}');
      const pick = (arr, allowed) => Array.isArray(arr) ? arr.filter(v => allowed.includes(v)) : [];
      filters = { days: pick(values.days || values.durations, Object.keys(days)),
        roles: pick(values.roles || values.categories, Object.keys(roles)), areas: pick(values.areas, districts) };
    } catch {}
    ready = true;
    if (loading) refresh();
    const pulse = setInterval(() => now = kst(), 15000);
    const update = setInterval(() => { if (!loading && !document.hidden) refresh(); }, 30*60*1000);
    const sync = () => {
      now = kst();
      if (!document.hidden && !loading && (!feed.reports[0] ||
          Date.parse(now+'+09:00')-Date.parse(feed.reports[0].time+'+09:00') >= 1800000)) refresh();
    };
    document.addEventListener('visibilitychange',sync);
    return () => { clearInterval(pulse); clearInterval(update); clearTimeout(timer); document.removeEventListener('visibilitychange',sync); };
  });
  $effect(() => {
    if (ready) {
      try { localStorage.setItem(filterKey, JSON.stringify(filters)); } catch {}
    }
  });
</script>

<svelte:head>
  <title>하루콕 — 성남·강남·서울 동부 주말 하루알바</title>
</svelte:head>

<header>
  <div class="wrap top">
    <a href="/" class="logo" onclick={() => navigate('browse')}><img src="/mark.svg" width="36" height="36" alt=""/>하루콕</a>
    <nav aria-label="메인 메뉴">
      <button class:active={mode === 'browse'} onclick={() => navigate('browse')}>주말 하루알바</button>
      <button class:active={mode === 'saved'} onclick={() => navigate('saved')}><Icon name="bookmark" size={18}/>저장한 공고 <b>{noResultsYet ? '…' : kept.length}</b></button>
    </nav>
    <div class="sync">
      <button onclick={() => open('status')}><i class:warn={incomplete || error} class:pending={loading}></i>
        {loading ? '공고 확인 중' : error ? '조회 오류' : incomplete ? '일부 조회' : stamp+' 업데이트'}<Icon name="down" size={16}/>
      </button>
      <button aria-label="공고 새로고침" title="수집 결과 새로고침" class="refresh" disabled={loading} onclick={() => refresh(true)}><Icon name="refresh" size={18}/></button>
    </div>
  </div>
</header>

<main class="wrap">
  <section class="hero">
    <h1>{mode === 'saved' ? '저장한 공고' : '주말 하루알바 찾기'}</h1>
    <p>성남시와 강남·강동 등 서울 동부 12개 구에서 딱 하루만.</p>
    <form role="search" onsubmit={search}>
      <Icon name="search" size={23}/>
      <input type="search" bind:value={query} placeholder="업무, 근무지, 업체명으로 검색" aria-label="공고 검색" />
      <button class="primary">검색</button>
    </form>
  </section>

  <div class="layout">
    <aside aria-label="공고 필터"><Filters bind:filters {reset} jobs={list} pending={noResultsYet}/></aside>
    <section class="results" bind:this={results}>
      <div class="list-head">
        <h2>{mode === 'saved' ? '저장한 공고' : '맞춤 공고'} <strong aria-live="polite">{noResultsYet ? '' : visible.length+'건'}</strong></h2>
        <button class="criteria" onclick={() => open('rules')}>선별 기준<Icon name="arrow" size={15}/></button>
        <button class="mobile filter-btn" onclick={() => open('filters')}><Icon name="sliders" size={17}/>필터{selected.length ? ' '+selected.length : ''}</button>
        <div class="sort"><select aria-label="공고 정렬" bind:value={sort}>
          <option value="time">짧은 근무순</option><option value="soon">마감순</option>
          <option value="close">성남 우선</option><option value="new">최신순</option><option value="pay">하루 급여순</option>
        </select><Icon name="down" size={17}/></div>
      </div>
      <div class="source-row">
        {#each ['', ...sites] as s}
          <button class="pill" aria-pressed={site === s} onclick={() => site = s}>{s || '전체'} <span>{noResultsYet ? '…' : hits.filter(j => !s || j.site === s).length}</span></button>
        {/each}
        <button class="coverage" onclick={() => open('status')}>
          {loading || error || unavailable ? '수집 현황' : total+'건 조회'} <Icon name="down" size={15}/>
        </button>
      </div>
      {#if selected.length}
        <div class="selected">
          {#each selected as value}
            <button onclick={() => clearOne(value)}>{days[value] || roles[value] || value}<Icon name="close" size={14}/></button>
          {/each}
        </div>
      {/if}
      {#if loading}
        <JobLoading initial={firstLoad}/>
      {:else if error}
        <div class="alert" role="alert">
          <span>{error}{jobs.length ? ' 이전에 확인한 공고를 표시하고 있어요.' : ''}</span>
          <button class="retry" onclick={() => refresh(true)}><Icon name="refresh" size={16}/>다시 시도</button>
        </div>
      {:else if incomplete || feed.jobs.some(j => j.archived)}
        <button class="alert" onclick={() => open('status')}>{unavailable ? '두 사이트에 연결하지 못했어요. 수집 현황을 확인하세요.' : '일부 공고를 확인하지 못했어요. 수집 범위와 이전 확인 날짜를 확인하세요.'}<Icon name="arrow" size={17}/></button>
      {/if}
      <div class="cards" aria-busy={loading}>
        {#each visible as job (job.id)}
          <Listing {job} saved={saved.includes(job.id)} toggle={() => toggle(job)} show={() => open('detail',job)}/>
        {/each}
        {#if !visible.length && !loading && !noResultsYet}
          <div class="empty">
            <Icon name={mode === 'saved' ? 'bookmark' : 'calendar'} size={35}/>
            {#if mode === 'saved' && !kept.length}
              <h3>지금 볼 수 있는 저장 공고가 없어요.</h3><p>현재 목록에서 모집 중인 공고만 여기에 보여요.</p>
              <button class="secondary" onclick={() => navigate('browse')}>공고 보러 가기</button>
            {:else}
              <h3>{site || '현재 목록'}에서 조건에 맞는 공고가 없어요.</h3>
              <p>선별 기준과 조회 범위는 수집 현황에서 볼 수 있어요.</p>
              <button class="secondary" onclick={() => (selected.length || site || query) ? reset() : open('status')}>{selected.length || site || query ? '검색과 필터 초기화' : '수집 현황 보기'}</button>
            {/if}
          </div>
        {/if}
      </div>
      <section class="links">
        <h3>원문에서 더 찾아보기</h3>
        <p>외부 검색에는 하루콕의 선별 기준이 적용되지 않아요.</p>
        <div>
          <a href={monList(feed.dates[0])} rel="noopener noreferrer" target="_blank">알바몬 {md(feed.dates[0])} <Icon name="out" size={15}/></a>
          <a href={albaList(areas.slice(0,5))} rel="noopener noreferrer" target="_blank">알바천국 {areas[0]}{areas.length > 1 ? ' 외 '+(Math.min(areas.length,5)-1)+'곳' : ''} <Icon name="out" size={15}/></a>
        </div>
      </section>
    </section>
  </div>
  <footer><button onclick={() => open('status')}><Icon name="database" size={16}/>공고 수집 현황</button>
    <p>지원 전 원문에서 근무 조건과 모집 여부를 확인하세요.</p></footer>
</main>

<dialog bind:this={dialog} aria-labelledby="panel-title" onclose={() => { panel = ''; current = null; }}>
  <div class="dialog-head"><h2 id="panel-title">{titles[panel]}</h2>
    <button aria-label="닫기" onclick={() => dialog.close()}><Icon name="close" size={23}/></button>
  </div>
  {#if panel === 'filters'}
    <Filters bind:filters {reset} jobs={list} pending={noResultsYet} mobile/>
    <div class="actions"><button class="primary" onclick={() => dialog.close()}>{noResultsYet ? '필터 적용' : visible.length+'건 보기'}</button></div>
  {:else if panel === 'detail' && current}
    {@const j = current}
    <p class="source-label">{j.site} · {j.agency}</p>
    <h3 class="detail-title">{j.title}</h3>
    <dl>
      <dt>근무일</dt><dd>{md(j.startDate)} ({j.weekday}) {j.special} 하루</dd>
      <dt>근무시간</dt><dd>{j.start}–{j.finish} · 실근무 {duration(j.minutes)}{j.rest ? ' · 휴게 '+j.rest+'분' : ''}</dd>
      <dt>근무지</dt><dd>{j.address}</dd>
      <dt>급여</dt><dd>{j.unit} {won(j.amount)} · {j.unit === '시급' ? '예상 일급 '+won(j.total) : '시간당 약 '+won(j.hourly)}</dd>
      <dt>접수 마감</dt><dd>{j.deadline === '상시모집' ? '상시모집 · 조기 마감 가능' : j.deadline}</dd>
      <dt>지원 방식</dt><dd>{j.channel}{j.questions ? ' · 사전질문 '+j.questions+'개' : ''}</dd>
      <dt>확인 날짜</dt><dd>{j.checked}{j.archived ? ' · 이전 확인 기록' : ''}</dd>
    </dl>
    {#each j.facts as line}<p class="note">{line}</p>{/each}
    <p class="notice">기업인증 표시를 확인했어요. 업무 강도와 이미지 속 세부 조건은 원문을 확인하세요.</p>
    <div class="actions">
      <a class="primary" href={j.url} target="_blank" rel="noopener noreferrer">{j.site} 원문 보기 <Icon name="out" size={16}/></a>
    </div>
  {:else if panel === 'rules'}
    <ul>
      <li>성남시 3개 구와 강남구·강동구를 포함한 서울 동부 12개 구에서 찾아요.</li>
      <li>토·일요일이나 설·추석 연휴 중 하루로 날짜와 시간이 정해진 공고만 골라요. 상시모집은 근무일이 확정된 경우에만 포함해요.</li>
      <li>오전 6시부터 밤 10시 사이에 실근무 30분~8시간이에요. 시작부터 종료까지 4시간 이상이면 휴게시간도 확인해요.</li>
      <li>일급은 실근무시간으로 환산하고, 일하는 해의 최저시급부터 20,000원까지 골라요. 2026년은 10,320원, 2027년은 10,700원부터예요.</li>
      <li>기업인증 표시와 단순 업무 문구를 확인하고 19세 제한·성인 업종, 쿠팡·상하차·운반, 비용이나 민감정보를 요구하는 문구를 걸러요.</li>
    </ul>
    <p class="notice">사진, 별도 모집 요강, 로그인 뒤에 나오는 내용은 검사하지 못해요. 고용주와 현장 업무 강도를 보장하지 않아요.</p>
    <a class="text-link" href="https://www.minimumwage.go.kr/minWage/policy/decisionMain.do" rel="noopener noreferrer" target="_blank">최저임금위원회 <Icon name="out" size={16}/></a>
  {:else if panel === 'status'}
    {#if loading}<p class="notice">두 사이트의 공개 목록과 상세 조건을 확인하고 있어요.</p>{/if}
    {#if error}<p class="alert">{error}</p>{/if}
    {#each feed.reports as r}
      <div class="report">
        <h3>{r.site}<small>{r.time.replace('T',' ')} 확인</small></h3>
        <p>목록 {r.pages}쪽 · 중복 제외 {r.read}건 · 상세 확인 {r.checked}건</p>
        <strong>조건 통과 {r.matched}건</strong>
        {#if r.errors}<p class="warning">{r.message || '일부 페이지 확인 실패'} ({r.errors}건)</p>{/if}
        {#if r.limited}<p class="warning">조회 한도에 도달해 일부 공고를 확인하지 못했어요.</p>{/if}
        {#if r.fallback}<p>이전 확인 기록 {r.fallback}건을 별도로 표시하고 있어요.</p>{/if}
      </div>
    {/each}
    <p class="note">알바몬은 날짜별 전국 목록에서 근무지를 거르고, 알바천국은 성남과 서울 12개 구의 하루 공고를 조회해요. 사이트별로 목록은 최대 10쪽, 상세는 최대 18건을 확인해요.</p>
    <p class="note">오늘부터 15일 안의 주말과 명절을 확인해요. 서버는 같은 조회 결과를 최대 30분 동안 보관해요. 집계는 전체 채용 시장의 공고 수와 다를 수 있어요.</p>
    <div class="day-links">
      {#each feed.dates as date}<a href={monList(date)} rel="noopener noreferrer" target="_blank">알바몬 {md(date)}<Icon name="out" size={14}/></a>{/each}
      <a href={albaList(seongnam)} rel="noopener noreferrer" target="_blank">알바천국 성남시<Icon name="out" size={14}/></a>
      <a href={albaList(['강남구'])} rel="noopener noreferrer" target="_blank">알바천국 강남구<Icon name="out" size={14}/></a>
    </div>
    <button class="text-link" onclick={() => open('rules')}>선별 기준 보기 <Icon name="arrow" size={16}/></button>
  {/if}
</dialog>

{#if message}<div role="status" class="toast">{message}</div>{/if}
