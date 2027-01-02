import crypto from 'node:crypto';
import {db,rpc} from './db.mjs';
import {BROADCASTER} from './domain.mjs';
import {validateBallot} from '../data/viewer-rewards.mjs';
import {requireAdmin,requireUser,session,sameOrigin,cookie,setCookie,hash} from './auth.mjs';
import {limit,bodyObject,invalid} from './security.mjs';
const YEAR=2026;
const CODE_COOKIE='z_awards_code';
function codeToken(req){const token=cookie(req,CODE_COOKIE);return token&&/^[-_A-Za-z0-9]{43}$/.test(token)?token:null;}
function codeError(result){if(!result?.error)return;throw invalid(({closed:'Voting is closed.',unavailable:'This code is pending, expired, used or invalid.',duplicate:'This verified voter already voted or has an approved code.',invalid:'Choose valid answers.'})[result.error]||'Unable to complete this request.',result.error==='invalid'?400:409);}

export async function viewerRewards(req,res){
 if(!['GET','POST'].includes(req.method))return res.status(405).end();
 res.setHeader('Cache-Control','no-store');
 await limit(req,'viewer-rewards',60);
 if(req.query.test==='1'){
  if(req.method!=='POST')return res.status(405).end();
  sameOrigin(req);const user=await requireAdmin(req);await limit(req,'viewer-rewards-test',20,60,user.kick_user_id);
  const b=bodyObject(req,8192);const [cfg,nominees]=await Promise.all([db(`z_viewer_awards_config?year=eq.${YEAR}&select=voting_open`),db(`z_viewer_awards_nominees?year=eq.${YEAR}&order=sort_order.asc&select=username`)]);
  if(cfg[0]?.voting_open!==false)throw invalid('Test voting is available only before voting opens.',409);
  if(Object.keys(b).length!==1||!validateBallot(b.answers,nominees.map(n=>n.username)))throw invalid('Choose valid answers.');
  return res.json({submitted:true,test:true});
 }
 const codeAction=req.query.code;
 if(codeAction){
  const config=await db(`z_viewer_awards_config?year=eq.${YEAR}&select=*`);
  if(config[0]?.codes_enabled!==true)throw invalid('Voting codes are not enabled.',404);
  if(req.method!=='POST')return res.status(405).end();
  sameOrigin(req);
  const b=bodyObject(req,8192);
  if(codeAction==='request'){
   if(Object.keys(b).length)throw invalid();
   const current=codeToken(req);
   if(current){
    const status=await rpc('z_viewer_awards_code_status',{p_year:YEAR,p_hash:hash(current)});
    if(['pending','approved','used'].includes(status.state))return res.json(status);
   }
   await limit(req,'awards-code-request',5,3600);
   await limit(req,'awards-code-global-requests',150,3600,'global');
   const token=crypto.randomBytes(32).toString('base64url');
   const result=await rpc('z_viewer_awards_request_code',{p_year:YEAR,p_code:crypto.randomBytes(5).toString('hex').toUpperCase(),p_hash:hash(token)});
   codeError(result);setCookie(res,CODE_COOKIE,token,7*86400);return res.json(result);
  }
  if(codeAction==='approve'){
   const admin=await requireAdmin(req);await limit(req,'awards-code-approve',30,60,admin.kick_user_id);
   if(Object.keys(b).some(k=>!['code','identity','kickId','test'].includes(k))||typeof b.code!=='string'||!/^[A-Fa-f0-9]{10}$/.test(b.code)||('identity' in b&&(typeof b.identity!=='string'||!b.identity.trim()||b.identity.length>128))||('kickId' in b&&(typeof b.kickId!=='string'||!/^[1-9][0-9]{0,17}$/.test(b.kickId))))throw invalid();
   if(('test' in b&&typeof b.test!=='boolean')||(b.test&&b.kickId))throw invalid();
   if(!process.env.KICK_CLIENT_SECRET)throw new Error('Owner connection not configured.');
   // Identity is optional; a code-only approval cannot identify duplicate people across methods.
   const identity=crypto.createHmac('sha256',process.env.KICK_CLIENT_SECRET).update('viewer-awards:'+YEAR+':'+(b.test?'test:'+b.code.toUpperCase():b.identity?'dm:'+b.identity.trim().toLowerCase():'code:'+b.code.toUpperCase())).digest('hex');
   const result=await rpc('z_viewer_awards_approve_code',{p_year:YEAR,p_code:b.code.toUpperCase(),p_identity:identity,p_kick:b.kickId||null,p_test:b.test===true});codeError(result);return res.json(result);
  }
  if(codeAction==='submit'){
   const token=codeToken(req);if(!token)throw invalid('Request and approve a voting code first.',401);
   await limit(req,'awards-code-vote',10,600,hash(token));
   if(Object.keys(b).length!==1||!b.answers||typeof b.answers!=='object'||Array.isArray(b.answers))throw invalid('Invalid ballot.');
   const result=await rpc('z_viewer_awards_submit_code',{p_year:YEAR,p_hash:hash(token),p_answers:b.answers});codeError(result);return res.json(result);
  }
  throw invalid();
 }
 const owner=req.query.results==='1';
 if(owner){
  const admin=await requireAdmin(req);
  if(req.method==='POST'){
   sameOrigin(req);const b=bodyObject(req,1024);
   if(Object.keys(b).length!==1||typeof b.open!=='boolean')throw invalid('Specify whether voting is open.');
   await db(`z_viewer_awards_config?year=eq.${YEAR}`,{method:'PATCH',body:{voting_open:b.open}});
   return res.json({open:b.open});
  }
  const [cfg,rows,questions,ballots]=await Promise.all([db(`z_viewer_awards_config?year=eq.${YEAR}&select=*`),db(`rpc/z_viewer_awards_results`,{method:'POST',body:{p_year:YEAR}}),db(`z_viewer_awards_questions?year=eq.${YEAR}&order=sort_order.asc&select=question_id,title,kind`),rpc('z_viewer_awards_ballot_details',{p_year:YEAR})]);
  return res.json({codesEnabled:cfg[0]?.codes_enabled===true,open:cfg[0]?.voting_open===true,results:rows,questions,ballots});
 }
 if(req.method==='POST'){
  sameOrigin(req);const user=await requireUser(req);await limit(req,'viewer-rewards-vote',10,600,user.kick_user_id);
  const b=bodyObject(req,8192);if(Object.keys(b).length!==1||!b.answers||typeof b.answers!=='object'||Array.isArray(b.answers))throw invalid('Invalid ballot.');
  const result=await rpc('z_viewer_awards_submit',{p_year:YEAR,p_user:user.kick_user_id,p_answers:b.answers});
  const errors={closed:'Voting is closed.',duplicate:'You have already submitted your ballot.',invalid:'Choose valid answers.',invalid_user:'Sign in with Kick first.'};
  if(result.error)throw invalid(errors[result.error]||'Unable to submit.',result.error==='duplicate'||result.error==='closed'?409:400);return res.json(result);
 }
 const user=await session(req);let [cfg,nominees,ballots]=await Promise.all([db(`z_viewer_awards_config?year=eq.${YEAR}&select=*`),db(`z_viewer_awards_nominees?year=eq.${YEAR}&order=sort_order.asc&select=username`),user?db(`z_viewer_awards_ballots?year=eq.${YEAR}&kick_user_id=eq.${encodeURIComponent(user.kick_user_id)}&select=year`):[]]);
 const codesEnabled=cfg[0]?.codes_enabled===true;const token=codeToken(req);const code=codesEnabled&&token?await rpc('z_viewer_awards_code_status',{p_year:YEAR,p_hash:hash(token)}):{state:'none'};
 return res.json({codesEnabled,code,open:cfg[0]?.voting_open===true,roster:nominees.map(n=>n.username),me:user?{username:user.username}:null,isOwner:Number(user?.kick_user_id)===BROADCASTER,submitted:ballots.length>0});
}
