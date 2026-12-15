<script>
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';

  let { initial } = $props();
  let elapsed = $state(0);
  let showRefresh = $state(false);

  onMount(() => {
    const start = performance.now();
    // A cache hit should not push the existing list down for a single frame.
    const delay = setTimeout(() => showRefresh = true, 300);
    const timer = setInterval(() => elapsed = Math.floor((performance.now() - start) / 1000), 1000);
    return () => { clearTimeout(delay); clearInterval(timer); };
  });
</script>

{#if initial || showRefresh}
  <div class="loading-note" role="status">
    <div class="calendar" aria-hidden="true"><Icon name="calendar" size={23}/></div>
    <div class="copy">
      <strong>{initial ? '주말 공고를 찾고 있어요' : '새 공고를 확인하고 있어요'}</strong>
      <p>{elapsed >= 15 ? '조금 더 걸리고 있어요. 확인이 끝나면 목록이 바뀌어요.' :
        initial ? '알바몬과 알바천국에서 근무일과 급여를 확인해요.' : '기존 공고는 계속 볼 수 있어요.'}</p>
    </div>
    <span aria-hidden="true">{elapsed}초</span>
  </div>
{/if}

{#if initial}
  <div class="placeholders" aria-hidden="true">
    {#each [68, 53, 61] as width}
      <div class="skeleton">
        <div class="date"></div>
        <div class="lines">
          <i></i><i style:width={width + '%'}></i><i></i>
        </div>
        <div class="bottom"><i></i><i></i></div>
      </div>
    {/each}
  </div>
{/if}

<style>
  .loading-note{display:flex;align-items:center;gap:14px;padding:16px 20px;margin-bottom:14px;
    color:#203e69;border-radius:16px;background:#eaf2ff}
  .calendar{display:grid;place-items:center;position:relative;flex:none;width:42px;height:42px;color:var(--blue)}
  .calendar::after{content:'';position:absolute;inset:0;border:2px solid #c6dbff;border-top-color:var(--blue);
    border-right-color:var(--blue);border-radius:50%;animation:searching 1.35s linear infinite}
  .copy{line-height:1.45}
  strong{font-size:17px;font-weight:710}
  p{color:#4d6688;margin-top:2px;font-size:14px}
  span{margin-left:auto;flex:none;font-weight:650;color:#245ac0;font-variant-numeric:tabular-nums;font-size:15px}
  .placeholders{display:grid;gap:14px}
  .skeleton{display:grid;grid-template-columns:78px minmax(0,1fr);gap:19px 23px;position:relative;
    overflow:hidden;padding:24px 25px 16px;border:1px solid var(--line);border-radius:18px;background:white}
  .skeleton::before{content:'';position:absolute;inset:0;background:linear-gradient(105deg,transparent 30%,#ffffffc9 50%,transparent 70%);
    animation:shine 2s ease-in-out infinite}
  .date,i{background:#e9eef6;border-radius:6px;display:block;height:13px}
  .date{height:76px;border-radius:13px;background:linear-gradient(#e0eafa 35%,#edf3fc 35%)}
  .lines{display:grid;align-content:space-between;padding:2px 0}
  .lines i:first-child{width:27%}
  .lines i:nth-child(2){height:20px;background:#e0e8f3}
  .lines i:last-child{width:46%}
  .bottom{grid-column:1/-1;border-top:1px solid #ecf0f6;padding-top:14px;display:flex;justify-content:space-between}
  .bottom i{width:23%}
  .bottom i:last-child{width:12%}
  @keyframes searching{to{transform:rotate(360deg)}}
  @keyframes shine{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
  @media(max-width:570px){
    .loading-note{position:relative;gap:10px;padding:14px 12px;margin-bottom:11px;border-radius:14px}
    .calendar{width:34px;height:34px}
    .calendar :global(svg){width:18px}
    strong{display:block;font-size:15px;padding-right:34px}
    span{position:absolute;top:16px;right:13px;font-size:13px}
    p{font-size:13px}
    .placeholders{gap:11px}
    .skeleton{grid-template-columns:82px 1fr;padding:17px 15px 13px;gap:14px 10px}
    .date{height:22px;border-radius:7px}
    .lines{display:contents}
    .lines i:first-child{align-self:center;width:70%}
    .lines i:nth-child(2),.lines i:last-child{grid-column:1/-1}
    .lines i:last-child{width:72%}
    .bottom i{width:36%}
    .bottom i:last-child{width:22%}
  }
  @media(prefers-reduced-motion:reduce){.calendar::after,.skeleton::before{animation:none}.skeleton::before{display:none}}
</style>
