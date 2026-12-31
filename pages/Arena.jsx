import RankingList from '../components/RankingList';
import {translate as tr} from '../localization/language.mjs';
import React,{useState,useEffect,useRef,useLayoutEffect} from 'react';
import {plinkoPoint} from '../server/plinko-path.mjs';
import {amountZ as az,unitZ} from '../server/z-format.mjs';
const fmt=n=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(Number(n||0));
const icons={coin:'◐',plinko:'⠿',trivia:'ϟ',rank:'↗',streak:'★',redemption:'◇',earning:'+',dice:'⚄',higher:'♠',mines:'◇',blackjack:'♠',rps:'✊'};
export function TopPlayers({players=[],onFull}){return <section className="ranking-preview" aria-label={tr('Top Players Currently')}><div className="v-row"><div><h2>{tr('Top Players Currently')}</h2></div></div><RankingList players={players.slice(0,10)}/>{!players.length&&<p>{tr('The first spot is waiting. Win a question in chat to get started.')}</p>}<button className="v-primary market-leaderboard-link" onClick={onFull}>{tr('View Full Leaderboard ↗')}</button></section>}
export function Dashboard({me,personal,onArcade,onActivity,onConversion}){
  return <section className="market-start-guide">
    <header className="market-column-heading"><h2>{tr('Your Zs')}</h2><button onClick={onActivity}>{tr('View Activity')}</button></header>
    <div className="market-personal">
      <strong className="market-balance">{me?az(me.zs_balance):'—'}</strong>
      <p>{tr('Your Rank')} <b>{me?(personal?.rank?'#'+personal.rank:tr('Unranked')):'—'}</b></p>
      {!me&&<a className="market-login" href="/api/kick/login">{tr('Log in to view your Z Points')} ↗</a>}
    </div>
    <section className="market-steps market-simple-steps">
      <h2>{tr('How Zs Work')}</h2>
      <ol className="market-steps-list">
        <li><span aria-hidden="true">1</span><div><h3>{tr('Earn Zs')}</h3><p>{tr('Answer trivia correctly in chat.')}</p></div></li>
        <li><span aria-hidden="true">2</span><div><h3>{tr('Use Zs')}</h3><p>{tr('Redeem Zs for rewards and stream interactions.')}</p></div></li>
        <li><span aria-hidden="true">3</span><div><h3>{tr('Play in the Arcade')}</h3><p>{tr('Explore the community games.')}</p><button className="market-step-link" onClick={onArcade}>{tr('Open Arcade →')}</button></div></li>
      </ol>
      <aside className="market-conversion market-conversion-compact" aria-label={tr('Convert BotRix Points to Zs')}><h3>{tr('Convert BotRix Points to Zs')}</h3><p>{tr('Use your existing BotRix points.')}</p><strong>{tr('1 BotRix Point = 1 Z')}</strong><button onClick={onConversion}>{tr('Request a Conversion →')}</button></aside>
    </section>
  </section>;
}
export function CommunityFeed({items=[],filter,setFilter,limit=Infinity,onFull}){const shown=filter==='All'?items:items.filter(e=>filter==='Games'?['coin','plinko','dice','rps','higher','mines','blackjack','streak'].includes(e.kind):filter==='Trivia'?e.kind==='trivia':e.kind==='redemption');return <article className="v-card a-community"><div className="v-row"><div><div className="v-eyebrow">{tr("THE COMMUNITY IN MOTION")}</div><h2>{tr("THE LIVE FEED")}<span className="a-pulse"/></h2></div><span className="v-muted">{tr("Updates every 15 seconds")}</span></div><div className="a-filters" aria-label="Activity filters">{['All','Games','Trivia','Redemptions'].map(t=><button key={t} aria-pressed={filter===t} onClick={()=>setFilter(t)}>{tr(t)}</button>)}</div>{shown.length?shown.slice(0,limit).map(e=><div className={`a-event a-event-${e.kind}`} key={e.id}><span className="a-event-icon" aria-hidden="true">{icons[e.kind]||'ϟ'}</span><div><strong>@{e.username}</strong><p>{e.title}</p><time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString()}</time></div>{e.amount!==null&&<b className={Number(e.amount)<0?'a-negative':''}>{Number(e.amount)>0?'+':''}{az(e.amount)}</b>}</div>):<div className="a-empty"><span>ϟ</span><h3>THE NEXT BIG MOMENT IS YOURS.</h3><p>Real wins, trivia results, streaks, rank climbs, and redemptions appear here as they happen.</p></div>}{onFull&&<button className="p-how-link" onClick={onFull}>{tr("View All Activity →")}</button>}</article>}
export function Leaderboard(){
  const [mode,setMode]=useState('current'),[players,setPlayers]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setError('');setPlayers([]);
    async function loadAll(){
      const seen=new Set();let offset=0;
      try {
        while(!controller.signal.aborted){
          const r=await fetch('/api/arcade?leaderboardOffset='+offset+'&ranking='+mode,{signal:controller.signal});
          const j=await r.json();
          if(!r.ok)throw Error(j.error||'Could not load rankings.');
          if(controller.signal.aborted)return;
          const page=j.leaders||[];
          const fresh=page.filter(player=>{if(seen.has(player.username))return false;seen.add(player.username);return true});
          setPlayers(old=>[...old,...fresh]);
          if(page.length<100)break;
          if(!fresh.length)throw Error('Rankings changed while loading. Please retry.');
          offset+=page.length;
        }
      }catch(e){if(!controller.signal.aborted)setError(e.message)}
      finally{if(!controller.signal.aborted)setLoading(false)}
    }
    loadAll();
    return()=>controller.abort();
  },[mode,attempt]);
  const field=mode==='current'?'zs_balance':'lifetime_zs';
  return <section>
    <div className="v-section-heading"><div className="v-eyebrow">{tr('EARN YOUR PLACE')}</div><h2>{tr('THE LEADERBOARD')}</h2>
      <div className="a-filters" aria-label="Leaderboard ranking">{[['current','Current Zs'],['lifetime','Lifetime Earned']].map(([key,label])=><button key={key} aria-pressed={mode===key} onClick={()=>setMode(key)}>{tr(label)}</button>)}</div>
      <p>{tr(mode==='current'?'Who has the most Zs available right now. Zs locked in challenges are excluded.':'All Zs earned, ever. Arcade profits count; returned stakes do not.')}</p>
    </div>
    <RankingList players={players} field={field}/>
    {!players.length&&!loading&&!error&&<p>{tr('The first spot is waiting. Win a question in chat to get started.')}</p>}
    {loading&&<p role="status">{tr('Loading rankings…')}</p>}
    {error&&<p role="alert">{error} <button onClick={()=>setAttempt(n=>n+1)}>{tr('Retry')}</button></p>}
  </section>;
}
const multipliers=[8,2,1.5,.75,.5,.75,1.5,2,8];
export function Board({result,sequence,animate=true}){const ball=useRef(null);const path=result?.result?.path;useLayoutEffect(()=>{if(!path||!ball.current)return;let frame;const start=performance.now();const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const tick=now=>{const progress=animate&&!reduced?Math.min(1,(now-start)/2500):1;const p=plinkoPoint(path,progress);ball.current?.setAttribute('cx',p.x);ball.current?.setAttribute('cy',p.y);if(progress<1)frame=requestAnimationFrame(tick)};tick(start);return()=>cancelAnimationFrame(frame)},[sequence,animate,path]);return <div className="a-board"><svg viewBox="0 0 360 330" role="img" aria-label="Eight-row Plinko board with multipliers from 0.5 to 8 times"><defs><radialGradient id="peg"><stop stopColor="#fff"/><stop offset="1" stopColor="#008cff"/></radialGradient></defs>{Array.from({length:8},(_,r)=>Array.from({length:r+1},(_,c)=><circle key={`${r}-${c}`} cx={180+(c-r/2)*36} cy={48+r*30} r="3.5" fill="url(#peg)"/>))}{multipliers.map((m,i)=><g key={i}><rect x={20+i*36} y="294" width="33" height="26" rx="5" fill={i===0||i===8?'#008cff':i===4?'#17273a':'#07406d'} stroke={!animate&&path&&result.result.slot===i?'#b9f6ff':'transparent'} strokeWidth="2"/><text x={36+i*36} y="311" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">{m}×</text></g>)}<circle ref={ball} cx="180" cy="12" r="8" fill="#fff" className="a-ball"/></svg></div>}

export function AllActivity(){const [items,setItems]=useState([]),[filter,setFilter]=useState('All'),[busy,setBusy]=useState(false),[end,setEnd]=useState(false),[error,setError]=useState('');const cursor=useRef(null);async function more(reset=false){setBusy(true);try{const response=await fetch('/api/arcade?activity=1'+(!reset&&cursor.current?'&before='+cursor.current:''));const data=await response.json();if(!response.ok)throw Error(data.error);setItems(old=>reset?data.feed:[...old,...data.feed.filter(x=>!old.some(y=>y.id===x.id))]);cursor.current=data.feed.at(-1)?.id;setEnd(data.feed.length<50);setError('')}catch(e){setError(e.message)}finally{setBusy(false)}}useEffect(()=>{more(true)},[]);return <section><CommunityFeed items={items} filter={filter} setFilter={setFilter}/>{error&&<p role="alert">{error}</p>}<button disabled={busy} onClick={()=>more(true)}>Refresh activity ↻</button>{!end&&<button disabled={busy} onClick={()=>more()}>{tr(busy?'Loading…':'Older activity ↓')}</button>}</section>}
