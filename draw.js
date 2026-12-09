(function (global) {
  'use strict';
  class ViewerError extends Error {}
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const trophy = '<svg class="trophy" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10v3h4v4a5 5 0 0 1-5 5h-.2a5 5 0 0 1-2.8 2.9V20h4v2H7v-2h4v-3.1A5 5 0 0 1 8.2 14H8a5 5 0 0 1-5-5V5h4V2zm0 5H5v2a3 3 0 0 0 2.1 2.9A8 8 0 0 1 7 11V7zm10 0v4c0 .3 0 .6-.1.9A3 3 0 0 0 19 9V7h-2z"/></svg>';
  // Isometric 20 × 10 m padel court: service lines 3 m from each back wall,
  // a centre service line, a raised net and the surrounding glass/mesh cage.
  const courtArt = `<svg class="padel-court" viewBox="0 0 370 280" fill="none" aria-hidden="true">
    <path d="m34 124 103-59 198 114-103 59z" fill="#78b6a1" fill-opacity=".32"/>
    <path d="M34 124V86l103-59 198 114v38L137 65Z" fill="#cce8df" fill-opacity=".09"/>
    <g stroke="#b9daca" stroke-width="1.3" stroke-linejoin="round">
      <path d="M34 124V86l103-59 198 114v38M137 27v38M34 86l198 114 103-59M232 200v38"/>
      <path d="M34 124 137 65l198 114-103 59L34 124Z" stroke="#e9f4e3" stroke-width="1.8"/>
      <path d="m63.7 141.1 103-59m35.6 138.8 103-59m-190.1-50.3 138.6 79.8" stroke="#edf4df" stroke-width="1.7"/>
    </g>
    <g stroke="#cce8df" stroke-width=".8" opacity=".55">
      <path d="M59.75 109.25v-38M85.5 94.5v-38M111.25 79.75v-38M257.75 223.25v-38M283.5 208.5v-38M309.25 193.75v-38"/>
      <path d="M73.6 146.8v-38M113.2 169.6v-38M152.8 192.4v-38M192.4 215.2v-38M176.6 87.8v-38M216.2 110.6v-38M255.8 133.4v-38M295.4 156.2v-38"/>
      <path d="m113.2 141.6 79.2 45.6m-79.2-9.6 79.2 45.6m23.8-122.6 79.2 45.6m-79.2-9.6 79.2 45.6" stroke-dasharray="2 3"/>
    </g>
    <path d="M34 86 232 200l103-59v38l-103 59L34 124Z" fill="#cce8df" fill-opacity=".035"/>
    <g stroke="#d5e4d7" stroke-linecap="round">
      <path d="M133 182v-20m103-39v-20" stroke-width="2.8"/>
      <path d="m133 167 103-59v14l-103 59Z" fill="#142c2b" fill-opacity=".5" stroke-width="1"/>
      <path d="m133 167 103-59" stroke="#fff0c8" stroke-width="2.4"/>
      <path d="m133 172 103-59m-103 64 103-59m-92.7 57.1v-14m10.3 8.1v-14m10.3 8.1v-14m10.3 8.1v-14m10.3 8.1v-14m10.3 8.1v-14m10.3 8.1v-14m10.3 8.1v-14m10.3 8.1v-14" stroke-width=".55" opacity=".7"/>
    </g>
  </svg>`;
  const dictionary=global.DrawI18n||(typeof require==='function'?require('./draw-i18n.js'):null);
  function createPresentation(language=dictionary.lang) {
    const {lang,locale,t,systemText,isParticipantPlaceholder}=dictionary.forLanguage(language);
    const sections=Object.fromEntries(Object.entries({upper:'Yläkaavio',lower:'Alakaavio',bronze:'Pronssiottelu',lowerBronze:'Alakaavion pronssi',group:'Alkulohko'}).map(([key,title])=>[key,t(title)]));
    // New documents explicitly distinguish actual names from unresolved sources.
    // For old publications, learn actual names from the original entries first.
    function prepareDocument(d) {
      const known=new Set(d.groups.filter(g=>!g.section).flatMap(g=>g.rows.map(r=>r.name)));
      const opening=d.matches.filter(m=>m.section==='upper'&&!m.placementID&&!m.groupID);
      const firstRound=Math.min(...opening.map(m=>m.round));
      for(const m of d.matches) {
        if(m.winner)known.add(m.winner);
        if(m.score&&!['Ei pelattavaa ottelua','No match to play'].includes(m.score)) {
          if(m.aPlaceholder!==true)known.add(m.a);
          if(m.bPlaceholder!==true)known.add(m.b);
        }
      }
      for(const m of opening.filter(m=>m.round===firstRound))for(const side of ['a','b']) {
        const name=m[side],other=m[side==='a'?'b':'a'];
        if(m[side+'Placeholder']===true)continue;
        if(m[side+'Placeholder']===false||!m.complete||m.score||!['Vapaavuoro','Bye'].includes(name)||name===other)known.add(name);
      }
      return {...d,matches:d.matches.map(m=>{
        const entry={...m};
        for(const side of ['a','b']) {
          const explicit=m[side+'Placeholder'];
          const placeholder=explicit===true||(explicit==null&&!known.has(m[side])&&isParticipantPlaceholder(m[side]));
          entry[side]=placeholder?systemText(m[side]):m[side];
          entry[side+'Placeholder']=placeholder;
        }
        // Previous app versions serialized their generated Finnish court names.
        // Explicit new placeholder fields identify new documents with custom names.
        if(m.aPlaceholder==null&&m.bPlaceholder==null&&['Kenttä '+m.court,'Court '+m.court].includes(m.courtName))entry.courtName=null;
        return entry;
      })};
    }
  function scheduleTime(value,schedule,includeDate=true) {
    const date=new Date(value);
    if(!value||!Number.isFinite(date.getTime()))return '';
    try {return new Intl.DateTimeFormat(locale,{timeZone:schedule?.timeZone||'Europe/Helsinki',...(includeDate?{day:'numeric',month:'numeric'}:{}),hour:'2-digit',minute:'2-digit'}).format(date);}
    catch{return '';}
  }
  function match(m,schedule,showsWave=true) {
    const court=m.courtName||(m.court?t('Kenttä %@',m.court):'');
    const time=scheduleTime(m.scheduledAt,schedule);
    const decision=m.decision==='doubleWalkover'?t('Molemmat luovuttaneet'):m.decision==='retired'?t('Keskeytys'):m.decision==='walkover'?t(m.automatic?'Automaattinen luovutus':'Luovutus'):'';
    const side=(name,out)=>`<div class="side${m.winner === name ? ' winner' : ''}">${esc(name)}${out?`<span class="withdrawn">${esc(t('Luovuttanut'))}</span>`:''}</div>`;
    return `<article class="match" data-match="${esc(m.id)}"><div class="match-meta"><span>#${esc(m.number)} · ${esc(systemText(m.roundTitle))}</span><span>${m.score ? '✓' : ''}</span></div>${court?`<div class="match-court"><span class="court-badge">${esc(court)}</span>${showsWave&&m.slot?`<span class="wave-badge">${esc(t('Vuoro %@',m.slot))}</span>`:''}${showsWave&&time?`<span class="match-time">${esc(time)}</span>`:''}</div>`:''}${side(m.aPlaceholder===true?systemText(m.a):m.a,m.aWithdrawn)}${side(m.bPlaceholder===true?systemText(m.b):m.b,m.bWithdrawn)}${m.score ? `<div class="score">${esc(systemText(m.score))}</div>${decision?`<span class="match-decision">${decision}</span>`:''}` : m.complete ? `<p class="bye">${esc(t('Vapaavuoro'))}</p>` : ''}</article>`;
  }
  function matchWaves(matches) {
    const groups=new Map();
    for(const m of matches){const slot=Number.isInteger(m.slot)&&m.slot>0?m.slot:null;if(!groups.has(slot))groups.set(slot,[]);groups.get(slot).push(m);}
    return [...groups].sort(([a],[b])=>(a??Infinity)-(b??Infinity)).map(([slot,games])=>({slot,
      title:slot?t('Vuoro %@',slot):t(games.every(m=>m.bye||m.complete&&!m.score)?'Vapaavuorot':'Muut ottelut'),
      matches:[...games].sort((a,b)=>(a.court??Infinity)-(b.court??Infinity)||(a.number||0)-(b.number||0))}));
  }
  function waveHeader(title,time,count) {
    return `<header class="wave-header"><div><h2>${esc(title)}</h2>${time?`<p>${esc(time)}</p>`:''}</div><span>${esc(count===1?t('1 ottelu'):t('%@ ottelua',count))}</span></header>`;
  }
  function waveList(d,matches=d.matches) {
    return `<div class="match-waves">${matchWaves(matches).map(w=>`<section class="wave-group" data-wave="${w.slot??0}" aria-label="${esc(w.title)}">${waveHeader(w.title,scheduleTime(w.matches[0]?.scheduledAt,d.schedule),w.matches.length)}<div class="all-matches">${w.matches.map(m=>match(m,d.schedule,false)).join('')}</div></section>`).join('')}</div>`;
  }
  function group(g, d) {
    return `<section class="panel"><h2>${esc(systemText(g.name))}</h2><table aria-label="${esc(systemText(g.name))} ${esc(t('sijoitukset'))}"><thead><tr><th>#</th><th>${esc(t('OSALLISTUJA'))}</th><th>${esc(t('O'))}</th><th>${esc(t('V'))}</th><th>±</th><th>${esc(t('P'))}</th></tr></thead><tbody>${g.rows.map((r,i) => `<tr><td class="rank"><span>${esc((g.firstRank??1)+i)}</span></td><td class="name">${esc(r.name)}</td><td>${esc(r.played)}</td><td>${esc(r.wins)}</td><td>${r.difference > 0 ? '+' : ''}${esc(r.difference)}</td><td class="total">${esc(r.points)}</td></tr>`).join('')}</tbody></table><details data-detail="${esc(g.id)}"><summary>${esc(t('Ottelut & tulokset'))}</summary><div class="group-matches">${waveList(d,d.matches.filter(m => m.groupID === g.id))}</div></details></section>`;
  }
  function bracketConnections(games) {
    return games.filter(m=>m.round>1).map(target=>({
      target:target.id,
      sources:games.filter(m=>m.round===target.round-1&&(m.position===target.position*2||m.position===target.position*2+1)).map(m=>m.id),
    })).filter(connection=>connection.sources.length);
  }
  function connectionPath(sources,target) {
    if(!sources.length) return '';
    const bridge=(Math.max(...sources.map(s=>s.x))+target.x)/2;
    const ys=[...sources.map(s=>s.y),target.y];
    return sources.map(s=>`M ${s.x} ${s.y} H ${bridge}`).join(' ')+
      ` M ${bridge} ${Math.min(...ys)} V ${Math.max(...ys)} M ${bridge} ${target.y} H ${target.x}`;
  }
  function bracketNode(d,section,placement=null) {
      const placementID=placement?.id??null;
      const title=placement?systemText(placement.title):sections[section];
      const pool=d.groups.find(g=>g.section===section&&(g.placementID??null)===placementID);
      if(pool)return `<section><h2 class="section-title"><span class="section-tag ${section}">${esc(title)}</span><span class="pool-format">${esc(t('3 osallistujaa · 2 ottelua / osallistuja'))}</span></h2>${group(pool,d)}</section>`;
      const games = d.matches.filter(m => m.section === section && (m.placementID??null)===placementID && !d.groups.some(g=>g.id===m.groupID));
      if (!games.length) return '';
      const rounds = [...new Set(games.map(m => m.round))].sort((a,b) => a-b);
      const height = Math.max(1,games.filter(m => m.round === rounds[0]).length)*190;
      const bronze = placement ? null : d.matches.find(m => m.section === (section === 'upper' ? 'bronze' : 'lowerBronze'));
      const connectors=bracketConnections(games).map(c=>`<path data-target="${esc(c.target)}" data-sources="${c.sources.map(esc).join(',')}"></path>`).join('');
      return `<section${placement?` data-placement="${esc(placement.id)}"`:''}><h2 class="section-title"><span class="section-tag ${section}">${esc(title)}</span></h2><div class="tree" data-scroll="${esc(placementID??section)}" tabindex="0" role="region" aria-label="${esc(title)}, ${esc(t('vieritettävä kaavio'))}"><div class="tree-columns" style="--tree-height:${height}px"><svg class="tree-connectors" aria-hidden="true" focusable="false">${connectors}</svg>${rounds.map(round => {const rows=games.filter(m=>m.round===round);return `<div class="tree-col"><h3 class="round-name">${esc(systemText(rows[0].roundTitle))}</h3><div class="tree-slots">${rows.map(m=>match(m,d.schedule)).join('')}</div></div>`;}).join('')}</div></div>${bronze ? `<div class="bronze">${match(bronze,d.schedule)}</div>` : ''}</section>`;
  }
  function bracket(d) {
    return ['upper','lower'].map(section => bracketNode(d,section)+(d.placementBrackets??[]).filter(p=>p.section===section).sort((a,b)=>a.firstRank-b.firstRank).map(p=>bracketNode(d,section,p)).join('')).join('');
  }
  function resultSets(d) {
    const upper=d.placements.filter(p=>['Yläkaavio','Main draw'].includes(p.section));
    const lower=d.placements.filter(p=>['Alakaavio','Consolation draw'].includes(p.section));
    if(upper.length) {
      // Old published documents numbered both sections from one. Display the
      // overall places without requiring their organiser to publish them again.
      const offset=lower.some(p=>p.rank===1)?upper.length:0;
      return [{title:t('Lopputulokset'),rows:[...upper,...lower.map(p=>({...p,rank:p.rank+offset}))].sort((a,b)=>a.rank-b.rank)}];
    }
    return [...new Set(d.placements.map(p=>p.section))].map(section=>({title:systemText(section),rows:d.placements.filter(p=>p.section===section)}));
  }
  function results(d) {
    if (!d.isFinished || !d.placements.length) return `<div class="empty"><h2>${esc(t('Turnaus kesken'))}</h2></div>`;
    const sets=resultSets(d);
    return `<div class="results-grid${sets.length>1?' group-results':''}">${sets.map(({title,rows}) => {
      const first=rows.find(p=>p.rank===1);
      if(!first)return `<section class="result-section"><div class="result-heading"><h2>${esc(title)}</h2></div>${rows.map(p=>`<div class="placement"><span class="place">${esc(p.rank)}</span><span class="name">${esc(p.name)}</span></div>`).join('')}</section>`;
      const podium=rows.filter(p=>p.rank===2||p.rank===3);
      const rest=rows.filter(p=>p.rank>3);
      const names=String(first.name).split(' / ').map(n=>`<span>${esc(n)}</span>`).join('<span class="winner-plus" aria-hidden="true">&amp;</span>');
      return `<section class="result-section"><div class="result-heading"><h2>${esc(title)}</h2><span>${esc(t(['1 vastaan 1','1 vs 1','Singles'].includes(d.entryMode)?'%@ pelaajaa':'%@ paria',rows.length))}</span></div><div class="champion"><div class="winner-decoration" aria-hidden="true"><div class="winner-orbit"></div><div class="winner-court">${courtArt}</div>${Array.from({length:8},(_,i)=>`<i class="spark spark-${i}"></i>`).join('')}</div><div class="winner-copy"><div class="winner-badge"><span class="winner-seal">${trophy}</span><span class="winner-caption">${esc(t('VOITTAJA'))}<span>01</span></span></div><h3>${names}</h3></div><div class="winner-emblem" aria-hidden="true">${trophy}</div></div>${podium.length?`<div class="podium-grid">${podium.map(p=>`<article class="podium-card ${p.rank===2?'silver':'podium-bronze'}"><div class="podium-top"><span class="podium-rank">${String(p.rank).padStart(2,'0')}</span><span class="podium-label">${esc(t(p.rank===2?'HOPEA':'PRONSSI'))}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 2 5 7 5-7h4l-6 10H9L3 2h4zm5 9a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 3-1 2-2 .3 1.5 1.5-.4 2.2 1.9-1 1.9 1-.4-2.2 1.5-1.5-2-.3-1-2z"/></svg></span></div><h3>${esc(p.name)}</h3></article>`).join('')}</div>`:''}${rest.length?`<div class="remaining-placements">${rest.map(p=>`<div class="placement" data-rank="${p.rank}"><span class="place">${String(p.rank).padStart(2,'0')}</span><span class="name">${esc(p.name)}</span></div>`).join('')}</div>`:''}</section>`;
    }).join('')}</div>`;
  }
  function scheduleView(d) {
    if(!d.schedule)return '';
    const s=d.schedule;
    const games=d.matches.filter(m=>m.scheduledAt&&scheduleTime(m.scheduledAt,s)).sort((a,b)=>Date.parse(a.scheduledAt)-Date.parse(b.scheduledAt)||(a.court||0)-(b.court||0));
    const waves=[...new Set(games.map(m=>m.scheduledAt))];
    return `<section class="schedule-summary"><div><span>${esc(t('ALKAA'))}</span><strong>${esc(scheduleTime(s.startAt,s))}</strong></div><div><span>${esc(t('ARVIOITU PÄÄTTYMINEN'))}</span><strong>${esc(scheduleTime(s.endAt,s))}</strong></div><p>${esc(t('Ottelu %@ min · vaihto %@ min · lepo vähintään %@ min',s.matchMinutes,s.changeoverMinutes,s.restMinutes))}<br>${esc(s.timeZone)}</p></section><div class="match-waves">${waves.map(at=>{const rows=games.filter(m=>m.scheduledAt===at);const slot=rows.find(m=>m.slot)?.slot;return `<section class="wave-group">${waveHeader(slot?t('Vuoro %@',slot):t('Pelivuoro'),scheduleTime(at,s),rows.length)}<div class="all-matches">${rows.map(m=>match(m,s,false)).join('')}</div></section>`;}).join('')}</div>`;
  }
  function render(d, tab) {
    let html;
    const initialGroups=d.groups.filter(g=>!g.section);
    if(tab==='groups') html=`<div class="group-grid">${initialGroups.map(g=>group(g,d)).join('')}</div>`;
    else if(tab==='bracket') html=bracket(d);
    else if(tab==='games') html=waveList(d);
    else if(tab==='schedule') html=scheduleView(d);
    else html=results(d);
    const tabs=[['games','Ottelut'],...(d.schedule?[['schedule','Aikataulu']]:[]),...(initialGroups.length?[['groups','Lohkot']]:[]),...(d.matches.some(m=>m.section==='upper')?[['bracket','Kaaviot']]:[]),['results','Tulokset']];
    return `<div class="toolbar"><nav class="tabs" role="tablist" aria-label="${esc(t('Turnauksen näkymä'))}">${tabs.map(([key,label])=>`<button role="tab" type="button" data-tab="${key}" aria-selected="${tab===key}" aria-controls="view">${esc(t(label))}</button>`).join('')}</nav><div class="actions">${tab==='bracket'?`<button type="button" data-action="compact">${esc(t('Tiiviimpi kaavio'))}</button>`:''}<button type="button" data-action="screenshot">${esc(t('Jakokuvanäkymä'))}</button><button type="button" data-action="print">${esc(t('Tulosta / PDF'))}</button></div></div><div id="view" role="tabpanel">${html}</div>`;
  }
    return {lang,locale,t,systemText,esc,match,matchWaves,scheduleTime,bracketConnections,connectionPath,
      group:(g,d)=>group(g,prepareDocument(d)),
      bracket:d=>bracket(prepareDocument(d)),results:d=>results(prepareDocument(d)),resultSets,
      render:(d,tab)=>render(prepareDocument(d),tab),schedule:d=>scheduleView(prepareDocument(d)),
      waveList:(d,matches)=>{const copy=prepareDocument(d);return waveList(copy,matches?matches.map(m=>copy.matches.find(row=>row.id===m.id)||m):copy.matches);}
    };
  }
  const api={...createPresentation(),forLanguage:createPresentation};
  const {render,connectionPath,t,systemText,locale}=api;
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  global.DrawPresentation=api;
  if(typeof document==='undefined') return;
  document.documentElement.lang=api.lang;
  document.getElementById('title').textContent=t('Turnaus');
  document.getElementById('state').textContent=t('LADATAAN');
  document.getElementById('connection').textContent=t('Ladataan turnausta…');
  document.getElementById('hero-court').innerHTML=courtArt;
  const id=new URLSearchParams(location.search).get('id');
  const root=document.getElementById('content'), connection=document.getElementById('connection');
  let data,tab,loading=false,revision,failures=0,timer;
  function drawConnections(){
    root.querySelectorAll('.tree-columns').forEach(board=>{
      const svg=board.querySelector('.tree-connectors');if(!svg)return;
      const origin=board.getBoundingClientRect();
      svg.setAttribute('viewBox',`0 0 ${origin.width} ${origin.height}`);
      const cards=new Map([...board.querySelectorAll('[data-match]')].map(card=>[card.dataset.match,card.getBoundingClientRect()]));
      svg.querySelectorAll('path').forEach(path=>{
        const target=cards.get(path.dataset.target);
        const sources=path.dataset.sources.split(',').map(id=>cards.get(id)).filter(Boolean);
        if(!target||!sources.length)return;
        path.setAttribute('d',connectionPath(sources.map(r=>({x:r.right-origin.left,y:r.top+r.height/2-origin.top})),
          {x:target.left-origin.left,y:target.top+target.height/2-origin.top}));
      });
    });
  }
  const layoutObserver=new ResizeObserver(()=>requestAnimationFrame(drawConnections));
  if(document.fonts)document.fonts.ready.then(drawConnections);
  function update(next=data,nextTab=tab) {
    const html=render(next,nextTab);
    const open=new Set([...root.querySelectorAll('details[open]')].map(e=>e.dataset.detail));
    const scroll=new Map([...root.querySelectorAll('[data-scroll]')].map(e=>[e.dataset.scroll,e.scrollLeft]));
    const focusedTab=document.activeElement?.dataset?.tab;
    const cards=[...root.querySelectorAll('[data-match]')];
    const anchor=cards.map(card=>({id:card.dataset.match,top:card.getBoundingClientRect().top})).find(card=>card.top>=0&&card.top<(global.innerHeight||0));
    const previousY=global.scrollY;
    root.innerHTML=html;root.setAttribute('aria-busy','false');
    data=next;tab=nextTab;
    document.body.classList.toggle('showing-results',tab==='results'&&data.isFinished);
    root.querySelectorAll('details').forEach(e=>{e.open=open.has(e.dataset.detail);});
    root.querySelectorAll('[data-scroll]').forEach(e=>{e.scrollLeft=scroll.get(e.dataset.scroll)||0;});
    if(focusedTab) root.querySelector?.(`[data-tab="${focusedTab}"]`)?.focus({preventScroll:true});
    layoutObserver.disconnect();
    root.querySelectorAll('.tree-columns').forEach(board=>layoutObserver.observe(board));
    requestAnimationFrame(()=>{
      drawConnections();
      const card=anchor&&[...root.querySelectorAll('[data-match]')].find(card=>card.dataset.match===anchor.id);
      if(card&&typeof global.scrollBy==='function') global.scrollBy(0,card.getBoundingClientRect().top-anchor.top);
      else if(typeof previousY==='number'&&typeof global.scrollTo==='function') global.scrollTo(0,previousY);
    });
  }
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||!data) return;
    if(button.dataset.tab){update(data,button.dataset.tab);return;}
    if(button.dataset.action==='compact') {document.body.classList.toggle('compact');requestAnimationFrame(drawConnections);}
    if(button.dataset.action==='screenshot') document.body.classList.add('presentation');
    if(button.dataset.action==='print') global.print();
  });
  document.querySelector('.hero').addEventListener('click',()=>document.body.classList.remove('presentation'));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('presentation');});
  function schedule(){clearTimeout(timer);timer=setTimeout(load,Math.min(60000,15000*(failures+1)));}
  async function load(){
    if(loading||document.hidden){schedule();return;}loading=true;
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch(`https://bxklcpvwtaeklormsdsk.supabase.co/functions/v1/tournament-draw?id=${encodeURIComponent(id)}`,{signal:controller.signal,cache:'no-store'});
      if(response.status===404) throw new ViewerError(t('Turnausta ei löytynyt.'));
      if(!response.ok) throw new ViewerError(t('Yhteys katkesi. Yritetään uudelleen.'));
      const next=await response.json();
      if(!Array.isArray(next.matches)||!Array.isArray(next.groups)||!Array.isArray(next.placements))throw new ViewerError(t('Turnauksen tietoja ei voitu lukea.'));
      const nextTab=tab==='schedule'&&!next.schedule?'games':tab||(next.isFinished?'results':next.groups.some(g=>!g.section)?'groups':'bracket');
      const signature=JSON.stringify(next);
      if(revision!==signature){update(next,nextTab);revision=signature;}
      failures=0;
      document.getElementById('title').textContent=data.name;
      document.title=`GonaPadel – ${data.name}`;
      document.getElementById('description').textContent=[data.format,data.entryMode,data.rules].map(systemText).join(' · ');
      document.getElementById('state').textContent=t(data.isFinished?'TURNAUS VALMIS':'● LIVE');
      connection.className='';connection.textContent=t('Päivitetty %@',new Date(data.updatedAt).toLocaleString(locale,{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}));
    }catch(error){failures++;connection.className='error';connection.textContent=`${error instanceof ViewerError?error.message:t('Lataus epäonnistui. Yritetään uudelleen.')}${data?' '+t('Viimeisimmät tulokset näkyvät edelleen.'):''}`;root.setAttribute('aria-busy','false');}
    finally{clearTimeout(timeout);loading=false;schedule();}
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){clearTimeout(timer);load();}});
  global.addEventListener('online',()=>{clearTimeout(timer);load();});
  global.addEventListener('pageshow',event=>{if(event.persisted){clearTimeout(timer);load();}});
  if(!id||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)){
    connection.className='error';connection.textContent=t('Virheellinen katselulinkki.');root.setAttribute('aria-busy','false');
  }else load();
})(typeof globalThis!=='undefined'?globalThis:this);
