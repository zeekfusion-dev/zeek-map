import React,{useEffect,useState} from 'react';
import './FortniteGiveaway.css';

function DropZone(){
 return <div className="fn-drop-zone" aria-hidden="true">
  <svg viewBox="0 0 520 520" fill="none" className="fn-map">
   <defs><radialGradient id="fn-glow"><stop stopColor="#71ffe6" stopOpacity=".36"/><stop offset="1" stopColor="#71ffe6" stopOpacity="0"/></radialGradient><linearGradient id="fn-land" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#4e45b1"/><stop offset="1" stopColor="#26255b"/></linearGradient></defs>
   <circle cx="260" cy="260" r="255" fill="url(#fn-glow)"/>
   <path d="M61 293l18-85 63-34 10-61 75-29 46 26 79-22 31 50 62 24 22 62-35 47 18 69-45 64-69 1-54 40-51-27-81 16-26-62-62-24z" fill="url(#fn-land)" stroke="#9d91ff" strokeOpacity=".7" strokeWidth="2"/>
   <g stroke="#adb5ff" strokeOpacity=".32" strokeWidth="2"><path d="M79 208l58 28 12 43 58 32 42-44 79 30 72-27 32 1M124 372l25-93 62-69 30-48 32-52m55 187 32 38 45 69M149 279l-40 24 12 52m31-242 44 38 45 11 56 45 39 4 47-73"/><path d="M185 374l26-39 58 17 23 40-10 53m88-198 43-35 54 12M211 210l53 22 33-25 31 90"/></g>
   <g className="fn-storm" stroke="#86ffe9"><circle cx="260" cy="260" r="215" strokeOpacity=".32" strokeDasharray="2 7"/><circle cx="260" cy="260" r="174" strokeOpacity=".52" strokeDasharray="29 10 2 10"/><circle cx="260" cy="260" r="133" strokeWidth="2" strokeOpacity=".8"/><path d="M260 34v32m0 388v32M34 260h32m388 0h32" strokeWidth="2" strokeOpacity=".75"/></g>
   <path d="M396 157l16 29h-32z" fill="#fff277" stroke="#161735" strokeWidth="3"/>
   <circle cx="134" cy="350" r="5" fill="#86ffe9"/><circle cx="409" cy="321" r="5" fill="#86ffe9"/>
  </svg>
  <div className="fn-prize-mark"><b>50<span>%</span></b><span>TO VIEWERS</span></div>
  <span className="fn-map-tag">◈ &nbsp; DROP ZONE</span>
 </div>;
}

export default function FortniteGiveaway(){
 const [board,setBoard]=useState(null);
 useEffect(()=>{
  const controller=new AbortController();
  async function refresh(){
   try{
    const r=await fetch('/api/site?fortnite=1',{signal:controller.signal,cache:'no-store'});
    if(r.ok)setBoard(await r.json());
   }catch{}
  }
  refresh();const timer=setInterval(refresh,20_000);
  return()=>{controller.abort();clearInterval(timer);};
 },[]);
 const status=board?.status;
 return <main className="fn-giveaway">
  <div className="fn-hero">
   <div className="fn-copy">
    <p className="fn-overline"><span/> ZEEKFUSION • FORTNITE</p>
    <h1>Fortnite<br/><em>Giveaway</em></h1>
    <p className="fn-promise">If Zeek wins cash in a featured Fortnite tournament, <strong>50% of his prize money goes to viewers.</strong></p>
    <a className="fn-watch" href="https://kick.com/zeekfusion"><span aria-hidden="true">▶</span> Watch on Kick</a>
   </div>
   <DropZone/>
  </div>
  <section className="fn-details" aria-label="Fortnite leaderboard">
   <div className="fn-status" aria-hidden="true">{status==='live'?'LIVE XP':status==='preview'||!status?'STANDBY':'PAUSED'}</div>
   <div className="fn-standings"><h2>Fortnite Leaderboard</h2>
   <p>Earn 1 XP if you chat before the check-in in a 30-minute block. Extra messages don’t earn extra XP. No purchase or paid subscription needed.</p>
   {!status||status==='preview'?<p>Scoring hasn’t started.</p>:status!=='live'?<p>Scoring is paused. Confirmed XP below.</p>:null}
   {board?.entries?.length?<table><thead><tr><th>Rank</th><th>Kick handle</th><th>XP</th></tr></thead><tbody>{board.entries.map(row=><tr key={row.username}><td>{row.rank}</td><td>@{row.username}</td><td>{row.xp}</td></tr>)}</tbody></table>:<p>No confirmed XP yet.</p>}
   <p className="fn-note">XP tracks chat activity, not watch time. Prize eligibility and payout details are not yet confirmed. Not sponsored by Epic Games or Kick.</p></div>
  </section>
 </main>;
}
