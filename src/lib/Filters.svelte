<script>
  import { districts, days, roles } from './config.js';
  import Icon from './Icon.svelte';
  let { filters = $bindable(), reset, jobs, mobile = false, pending = false } = $props();
  let expanded = $state(false);
  let all = $derived(expanded || filters.areas.some(d => districts.indexOf(d) >= 6));
  let areas = $derived(all ? districts : districts.slice(0,6));
</script>

<div class="filter-title">
  {#if !mobile}<h2><Icon name="sliders" />필터</h2>{/if}
  <button class="reset" onclick={reset}><Icon name="reset" size={15} />초기화</button>
</div>
<fieldset>
  <legend>근무일</legend>
  {#each Object.entries(days) as [value, label]}
    <label class="check"><input type="checkbox" {value} bind:group={filters.days} />{label}
      <small>{pending ? '…' : jobs.filter(j => j.dayType === value || j.special && (value === 'sun' && j.weekday === '일' || value === 'sat' && j.weekday === '토')).length}</small>
    </label>
  {/each}
</fieldset>
<fieldset>
  <legend>근무 지역</legend>
  <div class="areas">
    {#each areas as value}
      <label><input type="checkbox" {value} bind:group={filters.areas} /><span>{value}</span></label>
    {/each}
  </div>
  {#if !filters.areas.some(d => districts.indexOf(d) >= 6)}
    <button class="more" aria-expanded={expanded} onclick={() => expanded = !expanded}>
      {expanded ? '접기' : '서울 동부 7개 구 더 보기'}<Icon name="down" size={16} />
    </button>
  {/if}
</fieldset>
<fieldset>
  <legend>업무 분야</legend>
  {#each Object.entries(roles) as [value, label]}
    <label class="check"><input type="checkbox" {value} bind:group={filters.roles} />{label}
      <small>{pending ? '…' : jobs.filter(j => j.role === value).length}</small>
    </label>
  {/each}
</fieldset>

<style>
  .filter-title,h2,.check{display:flex;align-items:center}
  h2{gap:8px;font-size:19px}
  .reset{margin-left:auto;font-size:13px;color:#65758d}
  fieldset{padding:20px 0;margin-top:18px;border-top:1px solid var(--line);min-width:0}
  fieldset+fieldset{margin-top:0}
  fieldset:last-child{padding-bottom:0}
  legend{float:left;width:100%;font-weight:710;font-size:16px;margin-bottom:14px}
  legend+*{clear:both}
  .check{gap:10px;color:#394d68;font-weight:520;font-size:15px;padding:5px 0;cursor:pointer}
  .check+.check{margin-top:3px}
  input{width:17px;height:17px;margin:0;accent-color:var(--blue);cursor:pointer}
  small{font-size:13px;font-variant-numeric:tabular-nums;color:var(--muted);margin-left:auto}
  .areas{display:grid;grid-template-columns:repeat(2,1fr);gap:7px}
  .areas label{position:relative;cursor:pointer}
  .areas input{position:absolute;opacity:0}
  .areas span{display:block;text-align:center;color:#435671;font-weight:560;font-size:14px;border-radius:9px;border:1px solid #dbe2ed;padding:9px 2px}
  .areas input:checked+span,.areas label:hover span{border-color:var(--blue);color:var(--blue);background:#f1f6ff}
  .areas input:focus-visible+span{outline:3px solid #87b4ff}
  .more{font-size:13px;color:#566b85;margin:14px auto 0}
  .more[aria-expanded=true] :global(svg){transform:rotate(180deg)}
</style>
