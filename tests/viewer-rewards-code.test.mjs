import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {viewerRewards} from '../server/viewer-rewards.mjs';
import {canAnswerBallot} from '../data/viewer-rewards.mjs';

test('approval only by authenticated owner, browser cookie not public code, status & one-time submit',async t=>{
 process.env.SUPABASE_URL='https://mock.invalid';process.env.SUPABASE_SECRET_KEY='mock';process.env.KICK_CLIENT_SECRET='mock';process.env.KICK_REDIRECT_URI='https://mock-site.invalid/api/kick/callback';
 let enabled=false;const records=new Map(), owner=crypto.randomBytes(32).toString('base64url'), guest=crypto.randomBytes(32).toString('base64url');const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
 t.mock.method(globalThis,'fetch',async (url,options)=>{
  assert(url.startsWith('https://mock.invalid/rest/v1/'));
  const path=url.split('/rest/v1/')[1], b=options.body?JSON.parse(options.body):{};
  let out;
  if(path.startsWith('rpc/z_rate_limit'))out=true;
  else if(path.startsWith('z_sessions?'))out=path.includes(digest(owner))?[{kick_user_id:20306616,username:'Owner'}]:path.includes(digest(guest))?[{kick_user_id:17,username:'Guest'}]:[];
  else if(path.startsWith('z_viewer_awards_config?'))out=[{voting_open:true,codes_enabled:enabled}];
  else if(path.startsWith('z_viewer_awards_ballots?'))out=[];
  else if(path==='rpc/z_viewer_awards_submit')out={submitted:true};
  else if(path.startsWith('z_viewer_awards_nominees?'))out=[{username:'ExampleViewer'}];
  else if(path.startsWith('rpc/z_viewer_awards_request_code')){
   assert.match(b.p_code,/^[A-F0-9]{10}$/);assert.match(b.p_hash,/^[a-f0-9]{64}$/);
   records.set(b.p_hash,{code:b.p_code,state:'pending'});out=records.get(b.p_hash);
  }else if(path.startsWith('rpc/z_viewer_awards_code_status'))out=records.get(b.p_hash)||{state:'none'};
  else if(path.startsWith('rpc/z_viewer_awards_approve_code')){
   const row=[...records.values()].find(r=>r.code===b.p_code);
   assert.match(b.p_identity,/^[a-f0-9]{64}$/);
   if(row?.state==='pending'){row.state='approved';out={approved:true}}else out={error:'unavailable'};
  }else if(path.startsWith('rpc/z_viewer_awards_submit_code')){
   const row=records.get(b.p_hash);if(row?.state==='approved'){row.state='used';delete row.code;out={submitted:true}}else out={error:'unavailable'};
  }else throw Error(path);
  return new Response(JSON.stringify(out));
 });
 async function call(code,body,cookie='',method='POST'){
  const req={method,query:code?{viewerRewards:'1',code}:{viewerRewards:'1'},body,headers:{cookie,origin:'https://mock-site.invalid'},socket:{remoteAddress:'127.0.0.1'}};
  const res={headers:{},setHeader(k,v){this.headers[k]=v},json(j){this.body=j;return this},status(s){this.code=s;return this},end(){}};
  await viewerRewards(req,res);return res;
 }
 const disabled=(await call(null,null,'','GET')).body;
 assert.equal(disabled.codesEnabled,false);
 assert.equal(disabled.open,true);
 await assert.rejects(call('request',{}),{status:404});
 assert((await call(null,{answers:{troll:'ExampleViewer'}},'z_session='+guest)).body.submitted);
 enabled=true;
 const start=await call('request',{}), browserCookie=start.headers['Set-Cookie'].split(';')[0], code=start.body.code;
 assert.match(start.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Lax/);
 assert.equal(start.body.state,'pending');
 assert.equal((await call('request',{},browserCookie)).body.code,code);
 await assert.rejects(call('approve',{code}),{status:401});
 await assert.rejects(call('approve',{code},'z_session='+guest),{status:403});
 await assert.rejects(call('submit',{answers:{troll:'ExampleViewer'}},browserCookie),{status:409});
 assert((await call('approve',{code},'z_session='+owner)).body.approved);
 const approved=(await call(null,null,browserCookie,'GET')).body;
 assert(canAnswerBallot(approved));
 assert(!canAnswerBallot((await call(null,null,'','GET')).body));
 await assert.rejects(call('submit',{answers:{troll:'ExampleViewer'}},'z_awards_code='+code),{status:401});
 const both=await Promise.allSettled([call('submit',{answers:{troll:'ExampleViewer'}},browserCookie),call('submit',{answers:{troll:'ExampleViewer'}},browserCookie)]);
 assert.equal(both.filter(r=>r.status==='fulfilled').length,1);
 assert.equal((await call(null,null,browserCookie,'GET')).body.code.state,'used');
 assert(!canAnswerBallot((await call(null,null,browserCookie,'GET')).body));
});
