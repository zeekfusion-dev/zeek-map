import React,{useEffect,useRef,useState} from 'react';
import {questions,previewNominees,searchNominees,validateBallot,makeWriteIn,nomineeText,resolveTypedNominee,canAnswerBallot,shouldUseSeparateLoginTab,WRITE_IN_PREFIX} from '../data/viewer-rewards.mjs';
import './ViewerRewards.css';
const PREVIEW=import.meta.env.VITE_VIEWER_REWARDS_PREVIEW==='1';
const KEY=PREVIEW?'zf-awards-2026-preview-v4':'zf-awards-2026-draft';
function readDraft(){try{return JSON.parse(sessionStorage.getItem(KEY)||'{}')}catch{return {}}}
function Nominee({id,title,roster,value,onChange,onAdvance,disabled}){
 const [query,setQuery]=useState(nomineeText(value));
 const [open,setOpen]=useState(false),[active,setActive]=useState(-1);
 const wrap=useRef(null),advancing=useRef(false);
 const normalizedQuery=query.trim().replace(/^@/,'').trim();
 const matches=searchNominees(roster,normalizedQuery);
 const writeIn=makeWriteIn(query);
 const allowWriteIn=!!writeIn&&!roster.some(n=>n.toLowerCase()===nomineeText(writeIn).toLowerCase());
 const choices=disabled?roster:[...matches,...(allowWriteIn?[writeIn]:[]),'__skip'];
 const select=(n,advance=false)=>{if(disabled)return;onChange(n);setQuery(nomineeText(n));setOpen(false);setActive(-1);if(advance){advancing.current=true;try{onAdvance()}finally{advancing.current=false}}};
 const commitTyped=(advance=false)=>{if(disabled)return false;const chosen=resolveTypedNominee(roster,query);if(chosen){select(chosen,advance);return true}if(!query.trim()&&advance){select('__skip',true);return true}return false};

 useEffect(()=>{if(!open)setQuery(nomineeText(value))},[value,open]);
 useEffect(()=>{const click=e=>{if(!wrap.current?.contains(e.target))setOpen(false)};document.addEventListener('pointerdown',click);return()=>document.removeEventListener('pointerdown',click)},[]);
 return <div className="vr-combo" ref={wrap}>
 <input id={'vr-'+id} type="text" role="combobox" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" aria-autocomplete="list" aria-expanded={open} aria-controls={'vr-list-'+id} aria-activedescendant={open&&active>=0?'vr-'+id+'-option-'+active:undefined} aria-label={title} placeholder={value==='__skip'?'Not sure / Skip':'Enter a name…'} disabled={disabled} maxLength={80} value={query} onFocus={()=>{setOpen(true);setActive(-1)}} onBlur={e=>{if(!wrap.current?.contains(e.relatedTarget)){if(!advancing.current)commitTyped(false);setOpen(false)}}} onChange={e=>{setQuery(e.target.value);setOpen(true);setActive(-1);onChange('')}} onKeyDown={e=>{if(e.key==='Escape'){setQuery(nomineeText(value));setOpen(false);return}if(e.key==='Tab'){commitTyped(false);setOpen(false);return}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true);setActive(a=>Math.max(0,Math.min(choices.length-1,a+(e.key==='ArrowDown'?1:-1))));}if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();if(open&&active>=0)select(choices[active]||'__skip',true);else commitTyped(true);}}}/>
 {value&&!open&&!disabled?<button type="button" className="vr-clear" aria-label={'Clear '+title} onClick={()=>select('')} disabled={disabled}>×</button>:<button type="button" className="vr-chevron" aria-label={'Show choices for '+title} aria-expanded={open} aria-controls={'vr-list-'+id} onClick={()=>{setOpen(o=>!o);setQuery('');setActive(-1)}}>⌄</button>}
 {open&&<div id={'vr-list-'+id} role="listbox" className={'vr-options'+(disabled?' vr-preview-options':'')}>{choices.map((n,i)=><button id={'vr-'+id+'-option-'+i} key={n} type="button" role="option" disabled={disabled} aria-selected={!disabled&&n===value} className={(i===active?'is-active ':'')+(n.startsWith(WRITE_IN_PREFIX)?'vr-writein':'')} onMouseDown={e=>e.preventDefault()} onClick={()=>select(n,true)}>{n==='__skip'?'Not sure / Skip':nomineeText(n)}</button>)}{!disabled&&!matches.length&&!allowWriteIn&&<p>Type a valid name (letters, numbers, underscores, spaces or hyphens).</p>}</div>}

 </div>
}
export default function ViewerRewards(){
 const [answers,setAnswers]=useState(readDraft),[status,setStatus]=useState(PREVIEW?{open:true,roster:previewNominees,me:null}:null),[submitted,setSubmitted]=useState(false),[tested,setTested]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const heading=useRef(null),pollPending=useRef(false);
 const isCode=!status?.me&&status?.code?.state==='approved';
 const loginFailed=new URLSearchParams(location.hash.split('?')[1]||'').get('login')==='failed';
 const separateLoginTab=shouldUseSeparateLoginTab(navigator.userAgent,navigator.maxTouchPoints);
 useEffect(()=>{
 if(PREVIEW)return;
 let alive=true,inflight=false;
 async function refresh(initial=false){if(inflight||!alive)return;inflight=true;try{
 const r=await fetch('/api/site?viewerRewards=1',{credentials:'same-origin',cache:'no-store'});
 if(!r.ok)throw Error('Could not load voting.');
 const data=await r.json();
 if(alive){pollPending.current=data.code?.state==='pending';setStatus(data);setSubmitted(data.submitted||(!data.me&&data.code?.state==='used'));if(!data.me&&data.code?.test)setTested(true);if(initial)setError('');}
 }catch(e){if(alive&&initial)setError(e.message)}finally{inflight=false}}
 const onFocus=()=>refresh();
 const onVisible=()=>{if(document.visibilityState==='visible')refresh()};
 refresh(true);const timer=setInterval(()=>{if(pollPending.current)refresh()},15000);window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onVisible);
 return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVisible)};
 },[]);
 useEffect(()=>{try{sessionStorage.setItem(KEY,JSON.stringify(answers))}catch{}},[answers]);
 const roster=status?.roster||[], count=Object.values(answers).filter(x=>x&&x.trim()&&x!=='__skip').length;
 const ownerTest=!PREVIEW&&status?.open===false&&status?.isOwner===true;
 const canAnswer=canAnswerBallot(status,{busy,submitted,preview:PREVIEW});
 function advance(i){const next=questions[i+1]?.[0];if(!next)return;const target=document.getElementById('vr-'+next);const control=target?.matches('input,button')?target:target?.querySelector('button');if(control){control.focus({preventScroll:true});control.closest('.vr-question')?.scrollIntoView({block:'center',behavior:'instant'});}}
 function choose(id,value){if(!canAnswer)return;setAnswers(prev=>{const next={...prev};if(value)next[id]=value;else delete next[id];return next});setError('')}
 async function requestCode(){
 setBusy(true);setError('');
 try{const r=await fetch('/api/site?viewerRewards=1&code=request',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'}),code=await r.json();if(!r.ok)throw Error(code.error||'Could not request code.');pollPending.current=code.state==='pending';setStatus(prev=>({...prev,code}));}
 catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function submit(e){
 e.preventDefault();if(!canAnswer)return;
 if(!validateBallot(answers,roster)){setError('Choose at least one valid answer.');return}
 setBusy(true);setError('');
 try{if(!PREVIEW){const r=await fetch('/api/site?viewerRewards=1'+(ownerTest?'&test=1':isCode?'&code=submit':''),{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({answers})});const result=await r.json();if(!r.ok)throw Error(result.error||'Could not submit.');}
 setTested(PREVIEW||ownerTest||!!status?.code?.test);setSubmitted(true);setAnswers({});heading.current?.scrollIntoView({behavior:'smooth'});}
 catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <main className="vr-page" ref={heading}>
 <header className="vr-heading"><span className="vr-trophy" aria-hidden="true">🏆</span><h1>2026 Viewer Rewards</h1><p>One submission per voter.</p></header>
 {PREVIEW&&<div className="vr-test">Private preview · No real votes are recorded</div>}
 {!status&&!error&&<p className="vr-info">Loading ballot…</p>}
 {status&&!status.open&&!PREVIEW&&<div className="vr-test">{ownerTest?'Owner test mode · No real votes recorded':'Voting opens soon. Preview the questions below.'}</div>}
 {status&&!submitted&&<form onSubmit={submit}>
 <div className="vr-auth">{isCode?<span>{status.code.test?'Approved test code (no real vote)':'Approved voting code'}</span>:status.me?<span>Voting as <b>{status.me.username}</b></span>:<>{PREVIEW?<button className="vr-login" type="button" onClick={()=>setStatus(s=>({...s,me:{username:'Preview voter'}}))}>Sign in with Kick (test)</button>:<a href="/api/kick/login?returnTo=viewer-rewards" target={separateLoginTab?'_blank':undefined} rel={separateLoginTab?'noopener noreferrer':undefined} className="vr-login">Sign in with Kick to vote</a>}</>}<span className="vr-count">{count}/{questions.length} answered</span></div>
 {!status.me&&!isCode&&<><p className="vr-signin-notice">Browse the nominees below. {status.codesEnabled?'Sign in or request a voting code.':'Sign in with Kick to vote.'}</p>{!PREVIEW&&status.codesEnabled&&status.open&&(status.code?.state==='pending'?<div><p>Send this code to Zeek: <b>{status.code.code}</b></p><button type="button" onClick={()=>{navigator.clipboard?.writeText(status.code.code)?.catch(()=>setError('Press and hold the code to copy it.'))}}>Copy code</button><p>Keep this same browser open. Voting unlocks automatically when approved.</p></div>:<button className="vr-login" type="button" disabled={busy} onClick={requestCode}>Request voting code</button>)}{loginFailed&&<p className="vr-error" role="alert">Kick sign-in did not finish. Try again from your browser.</p>}<details className="vr-login-help"><summary>Trouble signing in?</summary><p>Open this voting page in Chrome or Safari rather than Discord or the Kick app. If Kick sends you to its homepage, return here and try Sign in with Kick again. A desktop browser works as an alternative.</p></details></>}
 <fieldset className="vr-fields" disabled={busy}><p className="vr-instructions">Type a name or select from the dropdown. Press Next to move on. Skip any questions you’re unsure about.</p><div className="vr-questions">{questions.map(([id,title],i)=><section className="vr-question" key={id}><label htmlFor={'vr-'+id}><span>{i+1}.</span> {title}</label>{id==='stream'?<div className="vr-yesno" id={'vr-'+id}>{['Yes','No','__skip'].map(v=><button type="button" key={v} aria-pressed={answers[id]===v} disabled={!canAnswer} onClick={()=>choose(id,v)}>{v==='__skip'?'Not sure':v}</button>)}</div>:id==='collab'?<div className="vr-combo"><input id={'vr-'+id} type="text" maxLength={80} enterKeyHint="next" placeholder="Type a name…" value={answers[id]||''} onChange={e=>choose(id,e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();advance(i)}}} disabled={!canAnswer}/></div>:<Nominee id={id} title={title} roster={roster} value={answers[id]} onChange={v=>choose(id,v)} onAdvance={()=>advance(i)} disabled={!canAnswer}/>}</section>)}</div>
 <footer className="vr-submit"><button type="submit" disabled={!canAnswer||!count}>{busy?'Submitting…':ownerTest?'Submit test ballot':!PREVIEW&&!status.open?'Voting opens soon':!status.me&&!isCode?(status.codesEnabled?'Sign in or request a code':'Sign in to vote'):'Submit votes'}</button></footer></fieldset>
 </form>}
 {submitted&&<div className="vr-done"><span>✓</span><h2>{tested?'Test ballot submitted!':'Your votes are in!'}</h2><p>{tested?'No real votes were recorded.':'Thanks for voting. One ballot per voter.'}</p>{tested&&!status?.code?.test&&<button type="button" onClick={()=>{setSubmitted(false);setTested(false);if(PREVIEW)setStatus(s=>({...s,me:null}));setAnswers({})}}>Test again</button>}</div>}
 {error&&<p role="alert" className="vr-error">{error}</p>}
 </main>
}
