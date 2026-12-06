(function (global) {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const sections = {upper:'Yläkaavio',lower:'Alakaavio',bronze:'Pronssiottelu',lowerBronze:'Alakaavion pronssi',group:'Alkulohko'};
  const trophy = '<svg class="trophy" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10v3h4v4a5 5 0 0 1-5 5h-.2a5 5 0 0 1-2.8 2.9V20h4v2H7v-2h4v-3.1A5 5 0 0 1 8.2 14H8a5 5 0 0 1-5-5V5h4V2zm0 5H5v2a3 3 0 0 0 2.1 2.9A8 8 0 0 1 7 11V7zm10 0v4c0 .3 0 .6-.1.9A3 3 0 0 0 19 9V7h-2z"/></svg>';
  function match(m) {
    const court=m.courtName||(m.court?`Kenttä ${m.court}`:'');
    return `<article class="match" data-match="${esc(m.id)}"><div class="match-meta"><span>#${esc(m.number)} · ${esc(m.roundTitle)}</span><span>${m.score ? '✓' : ''}</span></div>${court?`<div class="match-court">${esc(court)}${m.slot?` · vuoro ${esc(m.slot)}`:''}</div>`:''}<div class="side${m.winner === m.a ? ' winner' : ''}">${esc(m.a)}</div><div class="side${m.winner === m.b ? ' winner' : ''}">${esc(m.b)}</div>${m.score ? `<div class="score">${esc(m.score)}</div>` : m.complete ? '<p class="bye">Vapaavuoro</p>' : ''}</article>`;
  }
  function group(g, d) {
    return `<section class="panel"><h2>${esc(g.name)}</h2><table aria-label="${esc(g.name)} sijoitukset"><thead><tr><th>#</th><th>OSALLISTUJA</th><th>O</th><th>V</th><th>±</th><th>P</th></tr></thead><tbody>${g.rows.map((r,i) => `<tr><td class="rank"><span>${i+1}</span></td><td class="name">${esc(r.name)}</td><td>${esc(r.played)}</td><td>${esc(r.wins)}</td><td>${r.difference > 0 ? '+' : ''}${esc(r.difference)}</td><td class="total">${esc(r.points)}</td></tr>`).join('')}</tbody></table><details data-detail="${esc(g.id)}"><summary>Ottelut &amp; tulokset</summary><div class="group-matches">${d.matches.filter(m => m.groupID === g.id).map(match).join('')}</div></details></section>`;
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
  function bracket(d) {
    return `<p class="hint">Vieritä sivulle nähdäksesi jatkokierrokset. Jatkopaikat täyttyvät tulosten perusteella.</p>${['upper','lower'].map(section => {
      const pool=d.groups.find(g=>g.section===section);
      if(pool)return `<section><h2 class="section-title"><span class="section-tag ${section}">${sections[section]}</span></h2><p class="hint">Kolmen osallistujan minilohko: A–B, A–C ja B–C. Jokaiselle kaksi ottelua. Sijoitukset 1–3 ratkaistaan ilman erillistä finaalia tai vapaavuoroa. Voitto 3 p, tasapeli 1 p; tasapisteissä eräero, piste-ero, tehdyt pisteet ja alkuperäinen arvontajärjestys.</p>${group(pool,d)}</section>`;
      const games = d.matches.filter(m => m.section === section && !d.groups.some(g=>g.id===m.groupID));
      if (!games.length) return '';
      const rounds = [...new Set(games.map(m => m.round))].sort((a,b) => a-b);
      const height = Math.max(1,games.filter(m => m.round === rounds[0]).length)*190;
      const bronze = d.matches.find(m => m.section === (section === 'upper' ? 'bronze' : 'lowerBronze'));
      const connectors=bracketConnections(games).map(c=>`<path data-target="${esc(c.target)}" data-sources="${c.sources.map(esc).join(',')}"></path>`).join('');
      return `<section><h2 class="section-title"><span class="section-tag ${section}">${sections[section]}</span></h2><div class="tree" data-scroll="${section}" tabindex="0" role="region" aria-label="${sections[section]}, vieritettävä kaavio"><div class="tree-columns" style="--tree-height:${height}px"><svg class="tree-connectors" aria-hidden="true" focusable="false">${connectors}</svg>${rounds.map(round => {const rows=games.filter(m=>m.round===round);return `<div class="tree-col"><h3 class="round-name">${esc(rows[0].roundTitle)}</h3><div class="tree-slots">${rows.map(match).join('')}</div></div>`;}).join('')}</div></div>${bronze ? `<div class="bronze">${match(bronze)}</div>` : ''}</section>`;
    }).join('')}`;
  }
  function results(d) {
    if (!d.isFinished || !d.placements.length) return '<div class="empty"><h2>Voittajat selviävät kentällä.</h2><p>Lopullinen sijoitusjärjestys ilmestyy tähän,<br>kun kaikki ottelut on pelattu.</p></div>';
    const groups = [...new Set(d.placements.map(p => p.section))];
    return `<div class="results-grid">${groups.map(section => {
      const rows = d.placements.filter(p => p.section === section); const first = rows[0];
      return `<section class="result-section"><h2>${esc(section)}</h2><div class="champion">${trophy}<p class="winner-caption">VOITTAJA</p><h3>${esc(first.name)}</h3><div class="big-rank">01</div></div>${rows.slice(1).map(p=>`<div class="placement${p.rank<=3?' podium':''}"><span class="place">${String(p.rank).padStart(2,'0')}</span><span class="name">${esc(p.name)}</span>${p.rank<=3?'<span class="medal" aria-hidden="true">◆</span>':''}</div>`).join('')}</section>`;
    }).join('')}</div><p class="hint">${d.groups.length && !d.matches.some(m=>m.section==='upper') ? 'Jokaisella lohkolla on oma sijoitusjärjestyksensä.' : 'Ylä- ja alakaaviolla on omat sijoituksensa. Samalla kierroksella pudonneet jakavat sijoituksen.'}</p>`;
  }
  function render(d, tab) {
    let html;
    if(tab==='groups') html=`<div class="group-grid">${d.groups.map(g=>group(g,d)).join('')}</div><p class="hint">Voitto 3 p · tasapeli 1 p · tappio 0 p. Tasatilanteessa ratkaisevat eräero, piste-ero, tehdyt pisteet ja lopuksi alkuperäinen arvontajärjestys. O = ottelut, V = voitot, ± = piste-ero, P = sarjapisteet.</p>`;
    else if(tab==='bracket') html=bracket(d);
    else if(tab==='games') html=`<div class="all-matches">${d.matches.map(match).join('')}</div>`;
    else html=results(d);
    const tabs=[['games','Ottelut'],...(d.groups.length?[['groups','Lohkot']]:[]),...(d.matches.some(m=>m.section==='upper')?[['bracket','Kaaviot']]:[]),['results','Tulokset']];
    return `<div class="toolbar"><nav class="tabs" role="tablist" aria-label="Turnauksen näkymä">${tabs.map(([key,label])=>`<button role="tab" type="button" data-tab="${key}" aria-selected="${tab===key}" aria-controls="view">${label}</button>`).join('')}</nav><div class="actions">${tab==='bracket'?'<button type="button" data-action="compact">Tiiviimpi kaavio</button>':''}<button type="button" data-action="screenshot">Jakokuvanäkymä</button><button type="button" data-action="print">Tulosta / PDF</button></div></div><div id="view" role="tabpanel">${html}</div>`;
  }
  const api = {esc,match,group,bracket,results,render,bracketConnections,connectionPath};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  global.DrawPresentation=api;
  if(typeof document==='undefined') return;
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
  function update() {
    const open=new Set([...root.querySelectorAll('details[open]')].map(e=>e.dataset.detail));
    const scroll=new Map([...root.querySelectorAll('[data-scroll]')].map(e=>[e.dataset.scroll,e.scrollLeft]));
    root.innerHTML=render(data,tab);root.setAttribute('aria-busy','false');
    root.querySelectorAll('details').forEach(e=>{e.open=open.has(e.dataset.detail);});
    root.querySelectorAll('[data-scroll]').forEach(e=>{e.scrollLeft=scroll.get(e.dataset.scroll)||0;});
    layoutObserver.disconnect();
    root.querySelectorAll('.tree-columns').forEach(board=>layoutObserver.observe(board));
    requestAnimationFrame(drawConnections);
  }
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||!data) return;
    if(button.dataset.tab){tab=button.dataset.tab;update();return;}
    if(button.dataset.action==='compact') {document.body.classList.toggle('compact');requestAnimationFrame(drawConnections);}
    if(button.dataset.action==='screenshot') {document.body.classList.add('presentation');connection.textContent='Palaa normaalinäkymään Esc-näppäimellä tai napauttamalla otsikkoa.';}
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
      if(response.status===404) throw new Error('Turnausta ei löytynyt. Järjestäjän tulee julkaista katselulinkki sovelluksesta.');
      if(!response.ok) throw new Error('Verkkoyhteys katkesi. Yritetään pian uudelleen.');
      const next=await response.json();
      if(!Array.isArray(next.matches)||!Array.isArray(next.groups)||!Array.isArray(next.placements))throw new Error('Turnauksen tietoja ei voitu lukea.');
      data=next;failures=0;
      if(!tab) tab=data.isFinished?'results':data.groups.some(g=>!g.section)?'groups':'bracket';
      const signature=JSON.stringify(data);
      if(revision!==signature){revision=signature;update();}
      document.getElementById('title').textContent=data.name;
      document.title=`${data.name} · GonaPadel`;
      document.getElementById('description').textContent=`${data.format} · ${data.entryMode} · ${data.rules}`;
      document.getElementById('state').textContent=data.isFinished?'TURNAUS VALMIS':'● LIVE';
      connection.className='';connection.textContent=`Tulokset ${new Date(data.updatedAt).toLocaleString('fi-FI')} · Tarkistettu ${new Date().toLocaleTimeString('fi-FI')} · Automaattinen päivitys 15 s`;
    }catch(error){failures++;connection.className='error';connection.textContent=`${error.message}${data?' Viimeksi ladatut tulokset näkyvät edelleen.':''}`;root.setAttribute('aria-busy','false');}
    finally{clearTimeout(timeout);loading=false;schedule();}
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){clearTimeout(timer);load();}});
  global.addEventListener('online',()=>{clearTimeout(timer);load();});
  global.addEventListener('pageshow',event=>{if(event.persisted){clearTimeout(timer);load();}});
  if(!id||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)){
    connection.className='error';connection.textContent='Katselulinkistä puuttuu kelvollinen turnauksen tunniste. Avaa järjestäjän jakama koko linkki.';root.setAttribute('aria-busy','false');
  }else load();
})(typeof globalThis!=='undefined'?globalThis:this);
