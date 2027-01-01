import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {isSelfVote,nomineeText} from '../data/viewer-rewards.mjs';
import './ViewerRewards.css';
const endpoint='/api/site?viewerRewards=1&results=1';
export default function ViewerRewardsResults(){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[view,setView]=useState('totals'),[search,setSearch]=useState('');
 async function load(){setError('');try{const r=await fetch(endpoint,{credentials:'same-origin',cache:'no-store'}),j=await r.json();if(!r.ok)throw Error(j.error||'Could not load results.');setData(j);}catch(e){setError(e.message);setData(null)}}
 useEffect(()=>{load()},[]);
 async function setOpen(open){if(!window.confirm(open?'Open voting to all Kick users?':'Close voting now?'))return;setBusy(true);setError('');try{const r=await fetch(endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({open})}),j=await r.json();if(!r.ok)throw Error(j.error||'Could not update voting.');await load()}catch(e){setError(e.message)}finally{setBusy(false)}}
 const ballots=data?.ballots||[],questions=data?.questions||[];
 const countSelf=b=>questions.filter(q=>isSelfVote(b.username,b.answers?.[q.question_id],q.kind)).length;
 const selfCount=ballots.reduce((sum,b)=>sum+countSelf(b),0);
 const matching=ballots.filter(b=>(b.username||b.account).toLowerCase().includes(search.trim().toLowerCase()));
 return <main className="vr-page"><header className="vr-heading"><span className="vr-trophy">🏆</span><h1>2026 Viewer Rewards Results</h1><p>Private creator view</p></header>
 {error&&<p role="alert" className="vr-error">{error}</p>}
 {!data&&!error?<p>Loading results…</p>:data&&<>
 <p className="vr-results-status">{data.open?'Voting open':'Voting closed'} · {data.results.ballots} submissions</p>
 <div className="vr-results-actions"><button type="button" disabled={busy} onClick={()=>setOpen(!data.open)}>{data.open?'Close voting':'Open voting'}</button><button type="button" disabled={busy} onClick={load}>Refresh results</button></div>
 <div className="vr-results-tabs"><button type="button" aria-pressed={view==='totals'} onClick={()=>setView('totals')}>Vote totals</button><button type="button" aria-pressed={view==='ballots'} onClick={()=>setView('ballots')}>Individual ballots ({ballots.length})</button></div>
 <p className="vr-muted">{selfCount} detected self-votes · included in totals</p>
 {view==='totals'?questions.map(q=>{const rows=data.results.counts.filter(r=>r.question_id===q.question_id);return <section className="vr-results-card" key={q.question_id}><h2>{q.title}</h2>{rows.length?rows.map(r=>{const self=ballots.filter(b=>isSelfVote(b.username,b.answers?.[q.question_id],q.kind)&&nomineeText(b.answers?.[q.question_id]).toLowerCase()===r.nominee.toLowerCase()).length;return <div className="vr-results-row" key={r.nominee}><span>{r.nominee}{r.writein&&<small> (write-in, review spelling)</small>}{self>0&&<small className="vr-self-tag"> · {self} self-vote{self===1?'':'s'}</small>}</span><b>{r.votes}</b></div>}):<p>No votes yet</p>}</section>}):<>
 <label className="vr-results-search">Search voter <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Enter a Kick username"/></label>
 {matching.length?matching.map(b=><details className="vr-ballot" key={b.account}><summary><span>{b.username||'Kick account #'+b.account}</span><small>{Object.keys(b.answers||{}).length} answers{countSelf(b)>0?' · '+countSelf(b)+' self-vote(s)':''}</small></summary><p className="vr-muted">{new Date(b.submitted_at).toLocaleString()}</p>
 {questions.map(q=>{const answer=b.answers?.[q.question_id];return <div className="vr-results-row" key={q.question_id}><span>{q.title}</span><b>{answer?nomineeText(answer):'Skipped'}{isSelfVote(b.username,answer,q.kind)&&<small className="vr-self-tag"> · Self-vote</small>}</b></div>})}</details>):<p className="vr-muted">{ballots.length?'No matching voter.':'No submissions yet.'}</p>}
 </>}
 </>}<p><Link to="/admin">Back to creator admin</Link></p></main>
}
