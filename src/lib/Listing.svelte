<script>
  import { won, roles, duration, md } from './config.js';
  import Icon from './Icon.svelte';
  let { job, saved, toggle, show } = $props();
</script>

<article class="job">
  <div class="when" class:sunday={job.weekday === '일' || job.special}>
    <b>{job.special || job.weekday+'요일'}</b>
    <strong>{+job.startDate.slice(5,7)}.{+job.startDate.slice(8)}</strong>
  </div>
  <div class="main">
    <div class="eyeline">
      <span><Icon name="pin" size={16} />{job.district === '성남시' ? job.address.match(/성남시\s*(?:분당구|중원구|수정구)?/)?.[0] : '서울 '+job.district}</span>
      <i></i>{roles[job.role]}
      {#if job.archived}<em>이전 확인</em>{/if}
    </div>
    <h3><button class="job-title" onclick={show}>{job.title}</button></h3>
    <div class="terms">
      <span><Icon name="time" size={17}/>{job.start}–{job.finish} <small>({duration(job.minutes)})</small></span>
      <span class="pay"><Icon name="won" size={17}/>{job.unit} <b>{won(job.amount)}</b></span>
    </div>
  </div>
  <button class="save" aria-label={job.title + (saved ? ' 저장 해제' : ' 저장')} aria-pressed={saved} onclick={toggle}>
    <Icon name="bookmark" size={23} filled={saved}/>
  </button>
  <div class="tail">
    <b>{job.site}</b><i></i><span class="agency">{job.agency}</span>
    <span class="deadline">{job.deadline === '상시모집' ? job.deadline : md(job.deadline)+' 마감'}</span>
  </div>
</article>

<style>
  .job{position:relative;display:grid;grid-template-columns:78px minmax(0,1fr) 28px;align-items:center;gap:0 23px;padding:23px 25px 14px;
    background:white;border:1px solid var(--line);border-radius:18px;transition:border-color .16s}
  .job:hover{border-color:#b2c8ed}
  .when{border-radius:13px;background:#edf4ff;color:#245ece;text-align:center;overflow:hidden;font-variant-numeric:tabular-nums}
  .when b{display:block;background:#dbeaff;font-size:13px;padding:7px 0}
  .when strong{display:block;font-size:23px;letter-spacing:-.05em;padding:9px 0 10px}
  .when.sunday{color:#b5452d;background:#fff3ef}
  .when.sunday b{background:#ffe3da}
  .eyeline,.eyeline span,.terms,.terms span,.tail{display:flex;align-items:center}
  .eyeline,.tail{gap:10px;font-weight:540;color:var(--muted);font-size:14px}
  .eyeline span{color:#314864;font-weight:640;gap:4px}
  .eyeline :global(svg){color:#6883a7}
  i{height:11px;width:1px;background:#d7e0ec;flex-shrink:0}
  em{font-size:12px;font-style:normal}
  .job-title{font-size:20px;font-weight:730;letter-spacing:-.037em;line-height:1.38;text-align:left;margin:6px 0 10px}
  .job-title:after{content:'';position:absolute;inset:0;border-radius:18px}
  .terms{gap:18px;flex-wrap:wrap;font-weight:530;color:#41546f;font-size:15px;font-variant-numeric:tabular-nums}
  .terms span{gap:5px}
  .terms :global(svg){color:#8393a9}
  small{font-size:14px;color:#60728a}
  .pay b{color:#175aca;font-weight:730}
  .save{position:relative;color:#8a9cb3;align-self:start;height:36px;margin-top:-6px}
  .save[aria-pressed="true"],.save:hover{color:var(--blue)}
  .tail{grid-column:1/-1;border-top:1px solid #ecf0f6;margin-top:19px;padding-top:12px;font-size:13px;gap:12px}
  .tail b{color:#4b5e78;font-weight:680;flex-shrink:0}
  .agency{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:auto}
  .deadline{flex-shrink:0}
  @media(max-width:900px){
    .job{gap:0 16px;grid-template-columns:65px minmax(0,1fr) 24px;padding:19px 18px 13px}
    .terms{gap:8px 12px;font-size:14px}.job-title{font-size:18px}.when strong{font-size:20px}
  }
  @media(max-width:570px){
    .job{display:block;padding:17px 15px 12px}
    .when,.when b,.when strong{display:inline-flex;align-items:center;background:transparent!important;gap:4px;font-size:13px;padding:0}
    .when{position:absolute;left:15px;top:15px;flex-direction:row-reverse;background:#edf4ff!important;padding:5px 8px;border-radius:7px}
    .when.sunday{background:#fff0eb!important}
    .eyeline{padding-left:96px;min-height:22px;font-size:12px;gap:6px;padding-right:20px;flex-wrap:wrap}
    .eyeline :global(svg),.eyeline em{display:none}
    .job-title{font-size:18px;margin:13px 18px 10px 0}
    .save{position:absolute;right:10px;top:15px;width:31px}
    .terms{gap:6px 12px}.terms small{display:none}
    .tail{gap:7px;margin-top:14px;padding-top:10px;font-size:12px}
  }
  @media(max-width:370px){.eyeline{padding-left:90px}.terms{font-size:13px;gap:6px}.terms :global(svg){display:none}}
</style>
