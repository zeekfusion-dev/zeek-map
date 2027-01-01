import {db,rpc} from './db.mjs';
import {BROADCASTER} from './domain.mjs';
import {validateBallot} from '../data/viewer-rewards.mjs';
import {requireAdmin,requireUser,session,sameOrigin} from './auth.mjs';
import {limit,bodyObject,invalid} from './security.mjs';
const YEAR=2026;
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
 const owner=req.query.results==='1';
 if(owner){
  const admin=await requireAdmin(req);
  if(req.method==='POST'){
   sameOrigin(req);const b=bodyObject(req,1024);
   if(Object.keys(b).length!==1||typeof b.open!=='boolean')throw invalid('Specify whether voting is open.');
   await db(`z_viewer_awards_config?year=eq.${YEAR}`,{method:'PATCH',body:{voting_open:b.open}});
   return res.json({open:b.open});
  }
  const [cfg,rows,questions,ballots]=await Promise.all([db(`z_viewer_awards_config?year=eq.${YEAR}&select=voting_open`),db(`rpc/z_viewer_awards_results`,{method:'POST',body:{p_year:YEAR}}),db(`z_viewer_awards_questions?year=eq.${YEAR}&order=sort_order.asc&select=question_id,title,kind`),rpc('z_viewer_awards_ballot_details',{p_year:YEAR})]);
  return res.json({open:cfg[0]?.voting_open===true,results:rows,questions,ballots});
 }
 if(req.method==='POST'){
  sameOrigin(req);const user=await requireUser(req);await limit(req,'viewer-rewards-vote',10,600,user.kick_user_id);
  const b=bodyObject(req,8192);if(Object.keys(b).length!==1||!b.answers||typeof b.answers!=='object'||Array.isArray(b.answers))throw invalid('Invalid ballot.');
  const result=await rpc('z_viewer_awards_submit',{p_year:YEAR,p_user:user.kick_user_id,p_answers:b.answers});
  const errors={closed:'Voting is closed.',duplicate:'You have already submitted your ballot.',invalid:'Choose valid answers.',invalid_user:'Sign in with Kick first.'};
  if(result.error)throw invalid(errors[result.error]||'Unable to submit.',result.error==='duplicate'||result.error==='closed'?409:400);return res.json(result);
 }
 const user=await session(req);let [cfg,nominees,ballots]=await Promise.all([db(`z_viewer_awards_config?year=eq.${YEAR}&select=voting_open`),db(`z_viewer_awards_nominees?year=eq.${YEAR}&order=sort_order.asc&select=username`),user?db(`z_viewer_awards_ballots?year=eq.${YEAR}&kick_user_id=eq.${encodeURIComponent(user.kick_user_id)}&select=year`):[]]);
 return res.json({open:cfg[0]?.voting_open===true,roster:nominees.map(n=>n.username),me:user?{username:user.username}:null,isOwner:Number(user?.kick_user_id)===BROADCASTER,submitted:ballots.length>0});
}
