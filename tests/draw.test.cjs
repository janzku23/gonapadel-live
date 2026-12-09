const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const p=require('../draw.js');
const d={name:'Cup',isFinished:true,groups:[],matches:[
  {id:'m1',section:'upper',round:1,number:1,roundTitle:'Finaali',a:'Anna <script>alert(1)</script>',b:'Laura & Jani',winner:'Laura & Jani',score:'12–8',complete:true},
  {id:'m2',section:'lower',round:1,number:2,roundTitle:'Finaali',a:'Mikko',b:'Matti',score:'10–10 · TB 9–7',complete:true},
],placements:[{id:'p1',rank:1,name:'Laura & Jani',section:'Yläkaavio'},{id:'p2',rank:2,name:'Anna <script>alert(1)</script>',section:'Yläkaavio'},
  {id:'p3',rank:1,name:'Mikko',section:'Alakaavio'},{id:'p4',rank:2,name:'Matti',section:'Alakaavio'}]};
test('placement trees render separately and every main or losing match appears exactly once',()=>{
  const game=(id,section,round,position,placementID)=>({id,section,round,position,placementID,number:1,roundTitle:'Sijoitusottelu',a:'A',b:'B'});
  const data={...d,placementBrackets:[{id:'five',section:'upper',firstRank:5,lastRank:8,title:'Sijat 5–8'},{id:'seven',section:'upper',firstRank:7,lastRank:8,title:'Sijat 7–8'},{id:'thirteen',section:'lower',firstRank:13,lastRank:16,title:'Sijat 13–16'},{id:'fifteen',section:'lower',firstRank:15,lastRank:16,title:'Sijat 15–16'}],
    matches:[...d.matches,game('5a','upper',1,0,'five'),game('5b','upper',1,1,'five'),game('5f','upper',2,0,'five'),game('7f','upper',1,0,'seven'),game('13a','lower',1,0,'thirteen'),game('13b','lower',1,1,'thirteen'),game('13f','lower',2,0,'thirteen'),game('15f','lower',1,0,'fifteen')]};
  const html=p.bracket(data);
  for(const match of data.matches)assert.equal(html.split(`data-match="${match.id}"`).length-1,1,match.id);
  for(const range of data.placementBrackets)assert.ok(html.includes(`aria-label="${range.title}, vieritettävä kaavio"`));
  assert.ok(html.includes('data-target="5f" data-sources="5a,5b"'));
  assert.ok(html.includes('data-target="13f" data-sources="13a,13b"'));
  assert.ok(!html.includes('data-target="5f" data-sources="13a'));
});
test('three entrants in a placement range use their own pool and overall place numbers',()=>{
  const range={id:'five',section:'upper',firstRank:5,lastRank:7,title:'Sijat 5–7'};
  const pool={id:'pool',name:range.title,section:'upper',placementID:'five',firstRank:5,rows:['A','B','C'].map(name=>({name,played:2,wins:1,difference:0,points:3}))};
  const data={...d,placementBrackets:[range],groups:[pool],matches:[...d.matches,...[1,2,3].map(i=>({id:`pool${i}`,section:'upper',placementID:'five',groupID:'pool',round:i,number:i,a:'A',b:'B',roundTitle:'Lohkokierros'}))]};
  const html=p.bracket(data);
  assert.equal((html.match(/<table/g)||[]).length,1);
  for(const rank of [5,6,7])assert.ok(html.includes(`<td class="rank"><span>${rank}</span>`));
  assert.ok(html.includes('Yläkaavio, vieritettävä kaavio'));
  assert.ok(html.includes('Sijat 5–7'));
  assert.ok(!html.includes('aria-label="Sijat 5–7, vieritettävä kaavio"'));
});
test('all public views escape player names and never interpolate markup',()=>{
  for(const tab of ['games','bracket','results']){
    const html=p.render(d,tab);assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('Laura &amp; Jani'));
  }
});
test('a bracket has one overall champion and consolation is part of the final ranking',()=>{
  const html=p.results(d);assert.equal((html.match(/class="champion"/g)||[]).length,1);
  assert.ok(html.includes('Lopputulokset'));assert.ok(!html.includes('<h2>Alakaavio'));
  assert.deepEqual(p.resultSets(d)[0].rows.map(p=>p.rank),[1,2,3,4]);
});
test('eight-entry legacy and current publications put the consolation winner fifth',()=>{
  const placements=Array.from({length:8},(_,i)=>({id:`p${i}`,rank:i%4+1,name:`Pari ${i+1}`,section:i<4?'Yläkaavio':'Alakaavio'}));
  for(const rows of [placements,placements.map((p,i)=>({...p,rank:i+1}))]) {
    const data={...d,placements:rows};
    assert.deepEqual(p.resultSets(data)[0].rows.map(p=>p.rank),[1,2,3,4,5,6,7,8]);
    const html=p.results(data);
    assert.equal((html.match(/class="champion"/g)||[]).length,1);
    assert.ok(html.includes('data-rank="5"><span class="place">05</span><span class="name">Pari 5'));
  }
});
test('separate initial groups retain their own standings and tied places retain every name',()=>{
  const groupData={...d,placements:[{...d.placements[0],section:'Lohko A'},{...d.placements[1],section:'Lohko A'},
    {...d.placements[2],section:'Lohko B'},{...d.placements[3],section:'Lohko B'}]};
  assert.equal(p.resultSets(groupData).length,2);
  const tied={...d,placements:[{id:'a',rank:1,name:'A',section:'Yläkaavio'},{id:'b',rank:3,name:'B',section:'Yläkaavio'},{id:'c',rank:3,name:'C',section:'Yläkaavio'}]};
  const html=p.results(tied);assert.ok(html.includes('<h3>B</h3>'));assert.ok(html.includes('<h3>C</h3>'));
});
test('bracket preserves independent point scores and deciding tie-break',()=>{
  const html=p.bracket(d);assert.ok(html.includes('12–8'));assert.ok(html.includes('10–10 · TB 9–7'));
  assert.ok(html.includes('data-scroll="upper"'));assert.ok(html.includes('data-scroll="lower"'));
});
test('ongoing draws do not announce a champion',()=>{
  const html=p.results({...d,isFinished:false});assert.ok(!html.includes('class="champion"'));assert.ok(html.includes('Turnaus kesken'));
});
test('a partial legacy ranking remains readable without inventing a champion',()=>{
  const html=p.results({...d,placements:[{id:'p',rank:4,name:'Anna <b>',section:'Lohko A'}]});
  assert.ok(html.includes('Anna &lt;b&gt;'));assert.ok(!html.includes('class="champion"'));
});
test('groups render standings, escaped content and round robin matches',()=>{
  const data={...d,groups:[{id:'group',name:'Lohko <A>',rows:[{name:'"Anna"',played:2,wins:1,difference:-4,points:3}]}],matches:[{...d.matches[0],groupID:'group'}]};
  const html=p.render(data,'groups');assert.ok(html.includes('Lohko &lt;A&gt;'));assert.ok(html.includes('&quot;Anna&quot;'));
  assert.ok(html.includes('-4'));assert.ok(html.includes('12–8'));assert.ok(!html.includes('<script>'));
});
test('byes and unresolved sources are visible without inventing results',()=>{
  const html=p.match({number:3,roundTitle:'Puolivälierät',a:'Ottelun 1 voittaja',b:'Vapaavuoro',complete:true});
  assert.ok(html.includes('Vapaavuoro'));assert.ok(!html.includes('class="score"'));
});
test('every bracket branch connects the two actual source matches to its parent',()=>{
  const games=[{id:'a',round:1,position:0},{id:'b',round:1,position:1},{id:'c',round:1,position:2},{id:'d',round:1,position:3},
    {id:'ab',round:2,position:0},{id:'cd',round:2,position:1},{id:'final',round:3,position:0}];
  assert.deepEqual(p.bracketConnections(games),[{target:'ab',sources:['a','b']},{target:'cd',sources:['c','d']},{target:'final',sources:['ab','cd']}]);
  const path=p.connectionPath([{x:240,y:100},{x:240,y:300}],{x:280,y:200});
  assert.equal(path,'M 240 100 H 260 M 240 300 H 260 M 260 100 V 300 M 260 200 H 280');
});
test('court names and schedule slots are shown safely on every match',()=>{
  const html=p.match({...d.matches[0],court:4,courtName:'Joe <Central>',slot:3});
  assert.ok(html.includes('Joe &lt;Central&gt;'));assert.ok(html.includes('Vuoro 3'));assert.ok(!html.includes('Joe <Central>'));
  assert.ok(p.match({...d.matches[0],court:2,slot:1}).includes('Kenttä 2'));
});
test('match waves are chronological, sorted by court and never assign a wave to a bye',()=>{
  const games=[{...d.matches[0],id:'late',slot:3,court:1},{...d.matches[1],id:'second',slot:1,court:2},
    {...d.matches[0],id:'first',slot:1,court:1},{id:'bye',complete:true,a:'Anna',b:'Vapaavuoro'}];
  const waves=p.matchWaves(games);
  assert.deepEqual(waves.map(w=>w.slot),[1,3,null]);assert.deepEqual(waves[0].matches.map(m=>m.id),['first','second']);
  assert.equal(waves[2].title,'Vapaavuorot');assert.deepEqual(p.matchWaves([]),[]);
  const html=p.render({...d,matches:games},'games');
  assert.ok(html.includes('<h2>Vuoro 1</h2>'));assert.ok(html.includes('<h2>Vuoro 3</h2>'));
  assert.equal((html.match(/data-match=/g)||[]).length,4);assert.ok(!html.includes('Vuoro 0'));
  assert.ok(html.indexOf('data-match="first"')<html.indexOf('data-match="second"'));
});
test('schedule is chronological, uses event timezone and excludes byes',()=>{
  const schedule={startAt:'2026-12-20T08:00:00Z',endAt:'2026-12-20T11:00:00Z',timeZone:'Europe/Helsinki',matchMinutes:20,changeoverMinutes:5,restMinutes:15};
  const data={...d,schedule,matches:[{...d.matches[0],id:'late',court:1,scheduledAt:'2026-12-20T09:00:00Z'},
    {...d.matches[1],id:'early',court:2,scheduledAt:schedule.startAt},{id:'bye',complete:true,a:'Anna',b:'Vapaavuoro'}]};
  const html=p.render(data,'schedule');
  assert.ok(html.includes('ARVIOITU PÄÄTTYMINEN'));assert.ok(html.includes('lepo vähintään 15 min'));
  assert.ok(html.includes('Europe/Helsinki'));assert.ok(html.indexOf('data-match="early"')<html.indexOf('data-match="late"'));
  assert.ok(!html.includes('data-match="bye"'));assert.ok(html.includes('data-tab="schedule"'));
  assert.match(p.scheduleTime(schedule.startAt,schedule,false),/10[.:]00/);
  assert.ok(!p.render(d,'games').includes('data-tab="schedule"'));
  assert.equal(p.scheduleTime('invalid',schedule),'');assert.equal(p.scheduleTime(schedule.startAt,{timeZone:'invalid'}),'');
});
test('walkovers and retirements highlight only the explicitly awarded winner',()=>{
  for(const [decision,score,label] of [['walkover','W.O.','Luovutus'],['retired','9–2 · RET','Keskeytys']]){
    const html=p.match({...d.matches[0],a:'Anna',b:'Laura',winner:'Laura',decision,score});
    assert.ok(html.includes(label));assert.ok(html.includes(score));assert.ok(html.includes('class="side winner">Laura'));
    assert.ok(!html.includes('class="side winner">Anna'));
  }
});
test('a double walkover has no winner and pending withdrawals are visible immediately',()=>{
  const double=p.match({...d.matches[0],a:'Anna',b:'Laura',winner:null,decision:'doubleWalkover',automatic:true,score:'W.O. · molemmat pois'});
  assert.ok(double.includes('Molemmat luovuttaneet'));assert.ok(!double.includes('side winner'));
  const pending=p.match({id:'pending',a:'Anna <b>',b:'Ottelun 2 häviäjä',aWithdrawn:true,complete:false});
  assert.ok(pending.includes('Luovuttanut'));assert.ok(pending.includes('Anna &lt;b&gt;'));assert.ok(!pending.includes('side winner'));
  assert.ok(p.match({...d.matches[0],decision:'walkover',automatic:true}).includes('Automaattinen luovutus'));
});
test('three-entry consolation renders as round robin with three games and no knockout tree',()=>{
  const data={...d,groups:[{id:'three',name:'Alakaavio · kolmen osallistujan lohko',section:'lower',rows:[]}],
    matches:[{...d.matches[1],id:'ab',groupID:'three',round:1},{...d.matches[1],id:'ac',groupID:'three',round:2},{...d.matches[1],id:'bc',groupID:'three',round:3}]};
  const html=p.bracket(data);
  assert.ok(html.includes('3 osallistujaa · 2 ottelua / osallistuja'));assert.ok(!html.includes('Vieritä sivulle'));
  assert.ok(!html.includes('tree-columns'));assert.equal((html.match(/data-match=/g)||[]).length,3);
  assert.ok(!p.render(data,'bracket').includes('data-tab="groups"'));
});
test('live viewer polls every 15 seconds and applies scores without reload, retaining navigation and scroll',async()=>{
  const timers=new Map(),events=new Map(),documentEvents=new Map();let sequence=0,requests=0;
  const scroll={dataset:{scroll:'upper'},scrollLeft:0};
  const detail={dataset:{detail:'group-a'},open:false};
  const nodes=new Map();let worldY=900,cardY=1100,focused;
  const card={dataset:{match:'m1'},getBoundingClientRect:()=>({top:cardY-worldY})};
  function element(id){
    if(!nodes.has(id)) nodes.set(id,{textContent:'',className:'',html:'',dataset:{},setAttribute(){},addEventListener(name,fn){this[name]=fn;},
      querySelector(selector){return selector==='[data-tab="games"]'?{focus:options=>{focused=options;}}:null;},
      querySelectorAll(selector){return selector==='details[open]'?(detail.open?[detail]:[]):selector==='details'?[detail]:selector==='[data-scroll]'?[scroll]:selector==='[data-match]'&&this.html?[card]:[];},
      set innerHTML(value){if(value.includes('18–2'))cardY+=50;this.html=value;scroll.scrollLeft=0;detail.open=false;},get innerHTML(){return this.html;}});
    return nodes.get(id);
  }
  const data={...d,isFinished:false,updatedAt:'2026-12-06T10:00:00.001Z'};
  const root=element('content'),connection=element('connection');
  const context=vm.createContext({console,URLSearchParams,AbortController,Date,
    location:{search:'?id=00000000-0000-4000-8000-000000000001'},innerHeight:800,
    get scrollY(){return worldY;},scrollBy:(x,y)=>{worldY+=y;},scrollTo:(x,y)=>{worldY=y;},
    addEventListener:(name,fn)=>events.set(name,fn),
    setTimeout:(fn,delay)=>{const id=++sequence;timers.set(id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id),
    requestAnimationFrame:fn=>fn(),ResizeObserver:class{observe(){}disconnect(){}},
    document:{hidden:false,fonts:{ready:Promise.resolve()},getElementById:element,querySelector:()=>element('hero'),
      addEventListener:(name,fn)=>documentEvents.set(name,fn),body:{classList:{toggle(){},add(){},remove(){}}}},
    fetch:async()=>{requests++;return {ok:true,status:200,json:async()=>JSON.parse(JSON.stringify(data))};},
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../draw.js'),'utf8'),context);
  const flush=()=>new Promise(resolve=>setImmediate(resolve));await flush();
  assert.equal(requests,1);assert.ok(connection.textContent.includes('Päivitetty'));
  const click={target:{closest:()=>({dataset:{tab:'games'}})}};root.click(click);
  assert.ok(root.innerHTML.includes('data-tab="games" aria-selected="true"'));
  scroll.scrollLeft=147;detail.open=true;
  context.document.activeElement={dataset:{tab:'games'}};
  const cardTop=card.getBoundingClientRect().top;
  data.matches=[{...data.matches[0],score:'18–2'}];
  // Even a server snapshot with the same timestamp must update changed scores.
  const timer=[...timers.values()].find(t=>t.delay===15000);assert.ok(timer);timer.fn();await flush();
  assert.equal(requests,2);assert.ok(root.innerHTML.includes('18–2'));
  assert.ok(root.innerHTML.includes('data-tab="games" aria-selected="true"'));
  assert.equal(scroll.scrollLeft,147);assert.equal(detail.open,true);
  assert.equal(card.getBoundingClientRect().top,cardTop);
  assert.equal(focused?.preventScroll,true);
  events.get('online')();await flush();assert.equal(requests,3);
  documentEvents.get('visibilitychange')();await flush();assert.equal(requests,4);
  const lastGoodHTML=root.innerHTML;
  const goodMatches=data.matches;
  data.matches=[null];events.get('online')();await flush();
  assert.equal(root.innerHTML,lastGoodHTML);
  assert.ok(connection.textContent.includes('Viimeisimmät tulokset näkyvät edelleen'));
  assert.ok(!connection.textContent.includes('TypeError'));
  data.matches=goodMatches;events.get('online')();await flush();
  assert.equal(connection.className,'');assert.equal(root.innerHTML,lastGoodHTML);
});
