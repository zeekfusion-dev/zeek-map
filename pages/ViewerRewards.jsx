import React,{useEffect,useRef,useState} from 'react';
import {questions,previewNominees,searchNominees,validateBallot} from '../data/viewer-rewards.mjs';
import './ViewerRewards.css';
const PREVIEW=import.meta.env.VITE_VIEWER_REWARDS_PREVIEW==='1';
const KEY=PREVIEW?'zf-awards-2026-preview-v4':'zf-awards-2026-draft';
function readDraft(){try{return JSON.parse(sessionStorage.getItem(KEY)||'{}')}catch{return {}}}
function Nominee({id,title,roster,value,onChange,disabled}){
 const [query,setQuery]=useState(value&&value!=='__skip'?value:'');
 const [open,setOpen]=useState(false),[active,setActive]=useState(-1);
 const wrap=useRef(null);
 const matches=searchNominees(roster,query);
 const select=n=>{onChange(n);setQuery(n==='__skip'?'':n);setOpen(false);setActive(-1)};
 useEffect(()=>{if(!open)setQuery(value&&value!=='__skip'?value:'')},[value,open]);
 useEffect(()=>{const click=e=>{if(!wrap.current?.contains(e.target))setOpen(false)};document.addEventListener('pointerdown',click);return()=>document.removeEventListener('pointerdown',click)},[]);
 return <div className="vr-combo" ref={wrap}>
 <input id={'vr-'+id} type="text" role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open} aria-controls={'vr-list-'+id} aria-activedescendant={open&&active>=0?'vr-'+id+'-option-'+active:undefined} aria-label={title} placeholder={value==='__skip'?'Not sure / Skip':'Enter a name…'} disabled={disabled} value={query} onFocus={()=>{setOpen(true);setActive(-1);if(value&&value!=='__skip')setQuery('')}} onChange={e=>{setQuery(e.target.value);setOpen(true);setActive(-1);onChange('')}} onKeyDown={e=>{if(e.key==='Escape'||e.key==='Tab'){setOpen(false);return}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true);setActive(a=>Math.max(0,Math.min(matches.length,a+(e.key==='ArrowDown'?1:-1))));}if(e.key==='Enter'&&open){e.preventDefault();if(active>=0)select(matches[active]||'__skip');}}}/>
 {value&&!open?<button type="button" className="vr-clear" aria-label={'Clear '+title} onClick={()=>select('')} disabled={disabled}>×</button>:<button type="button" className="vr-chevron" aria-label={'Show choices for '+title} disabled={disabled} onClick={()=>{setOpen(o=>!o);setQuery('');setActive(-1)}}>⌄</button>}
 {open&&<div id={'vr-list-'+id} role="listbox" className="vr-options">{matches.map((n,i)=><button id={'vr-'+id+'-option-'+i} key={n} type="button" role="option" aria-selected={n===value} className={i===active?'is-active':''} onMouseDown={e=>e.preventDefault()} onClick={()=>select(n)}>{n}</button>)}{!matches.length&&<p>No matching chatter</p>}<button id={'vr-'+id+'-option-'+matches.length} type="button" role="option" aria-selected={value==='__skip'} className={active===matches.length?'is-active':''} onClick={()=>select('__skip')}>Not sure / Skip</button></div>}
 </div>
}
export default function ViewerRewards(){
 const [answers,setAnswers]=useState(readDraft),[status,setStatus]=useState(PREVIEW?{open:true,roster:previewNominees,me:null}:null),[submitted,setSubmitted]=useState(false),[tested,setTested]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const heading=useRef(null);
 useEffect(()=>{if(PREVIEW)return;fetch('/api/site?viewerRewards=1',{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('Could not load voting.');const data=await r.json();setStatus(data);setSubmitted(data.submitted)}).catch(e=>setError(e.message));},[]);
 useEffect(()=>{try{sessionStorage.setItem(KEY,JSON.stringify(answers))}catch{}},[answers]);
 const roster=status?.roster||[], count=Object.values(answers).filter(x=>x&&x.trim()&&x!=='__skip').length;
 const ownerTest=!PREVIEW&&status?.open===false&&status?.isOwner===true;
 function choose(id,value){setAnswers(prev=>{const next={...prev};if(value)next[id]=value;else delete next[id];return next});setError('')}
 async function submit(e){
 e.preventDefault();if(busy||submitted||(!PREVIEW&&!status?.open&&!ownerTest))return;
 if(!validateBallot(answers,roster)){setError('Choose at least one valid answer.');return}
 if(!status?.me&&!PREVIEW){location.assign('/api/kick/login?returnTo=viewer-rewards');return}
 setBusy(true);setError('');
 try{if(!PREVIEW){const r=await fetch('/api/site?viewerRewards=1'+(ownerTest?'&test=1':''),{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({answers})});const result=await r.json();if(!r.ok)throw Error(result.error||'Could not submit.');}
 setTested(PREVIEW||ownerTest);setSubmitted(true);setAnswers({});heading.current?.scrollIntoView({behavior:'smooth'});}
 catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <main className="vr-page" ref={heading}>
 <header className="vr-heading"><span className="vr-trophy" aria-hidden="true">🏆</span><h1>2026 Viewer Rewards</h1><p>One submission per Kick account.</p></header>
 {PREVIEW&&<div className="vr-test">Private preview · No real votes are recorded</div>}
 {!status&&!error&&<p className="vr-info">Loading ballot…</p>}
 {status&&!status.open&&!PREVIEW&&<div className="vr-test">{ownerTest?'Owner test mode · No real votes recorded':'Voting opens soon. Preview the questions below.'}</div>}
 {status&&!submitted&&<form onSubmit={submit}>
 <div className="vr-auth">{status.me?<span>Voting as <b>{status.me.username}</b></span>:<>{PREVIEW?<button className="vr-login" type="button" onClick={()=>setStatus(s=>({...s,me:{username:'Preview voter'}}))}>Sign in with Kick (test)</button>:<a href="/api/kick/login?returnTo=viewer-rewards" className="vr-login">Sign in with Kick</a>}</>}<span className="vr-count">{count}/{questions.length} answered</span></div>
 <p className="vr-instructions">Type a name or select from the dropdown. Skip any questions you’re unsure about.</p><div className="vr-questions">{questions.map(([id,title],i)=><section className="vr-question" key={id}><label htmlFor={'vr-'+id}><span>{i+1}.</span> {title}</label>{id==='stream'?<div className="vr-yesno" id={'vr-'+id}>{['Yes','No','__skip'].map(v=><button type="button" key={v} aria-pressed={answers[id]===v} onClick={()=>choose(id,v)}>{v==='__skip'?'Not sure':v}</button>)}</div>:id==='collab'?<div className="vr-combo"><input id={'vr-'+id} type="text" maxLength={80} placeholder="Type a name…" value={answers[id]||''} onChange={e=>choose(id,e.target.value)} disabled={busy}/></div>:<Nominee id={id} title={title} roster={roster} value={answers[id]} onChange={v=>choose(id,v)} disabled={busy}/>}</section>)}</div>
 <footer className="vr-submit"><button type="submit" disabled={busy||!count||(!PREVIEW&&!status.open&&!ownerTest)}>{busy?'Submitting…':ownerTest?'Submit test ballot':!PREVIEW&&!status.open?'Voting opens soon':!status.me&&!PREVIEW?'Sign in & submit':'Submit votes'}</button></footer>
 </form>}
 {submitted&&<div className="vr-done"><span>✓</span><h2>{tested?'Test ballot submitted!':'Your votes are in!'}</h2><p>{tested?'No real votes were recorded.':'Thanks for voting. One ballot per Kick account.'}</p>{tested&&<button type="button" onClick={()=>{setSubmitted(false);setTested(false);if(PREVIEW)setStatus(s=>({...s,me:null}));setAnswers({})}}>Test again</button>}</div>}
 {error&&<p role="alert" className="vr-error">{error}</p>}
 </main>
}
