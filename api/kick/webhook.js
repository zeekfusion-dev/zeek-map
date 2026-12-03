import {fortniteTrackingAllowed,observeFortniteStream,recordFortniteChat} from '../../server/fortnite-giveaway.mjs';
import {giveawayEnabled,observeGiveawayStream,recordGiveawayChat} from '../../server/gta-giveaway.mjs';
import {securityLog} from '../../server/security-log.mjs';
import {processChat} from '../../server/chat-commands.mjs';
import {db} from '../../server/db.mjs';
import {BROADCASTER} from '../../server/domain.mjs';
import {verifyKickWebhook} from '../../server/webhook-verifier.mjs';
import {flushOutbox} from '../../server/kick.mjs';
import {nativeRewardReceipt} from '../../server/native-reward.mjs';
export const config={api:{bodyParser:false},maxDuration:60};
export default async function handler(req,res){
 if(req.method==='GET')return res.json({ok:true,message:'ZeekFusion Kick webhook is online',version:'z-market-1'});
 if(req.method!=='POST')return res.status(405).end();
 try{const chunks=[];let size=0;for await(const chunk of req){const b=Buffer.from(chunk);size+=b.length;if(size>1048576)return res.status(413).end();chunks.push(b);}const raw=Buffer.concat(chunks);
 const id=req.headers['kick-event-message-id'],ts=req.headers['kick-event-message-timestamp'],sig=req.headers['kick-event-signature'],type=req.headers['kick-event-type'];
 if(!await verifyKickWebhook(id,ts,sig,raw)){securityLog('webhook_rejected',401);return res.status(401).json({error:'Invalid signature'});}
 let body;try{body=JSON.parse(raw.toString());}catch{return res.status(400).end();}
 if(Number(body.broadcaster?.user_id)!==BROADCASTER)return res.json({received:true,ignored:true});
 if(type!=='chat.message.sent')await db('z_runtime?id=eq.1',{method:'PATCH',body:{last_webhook_at:new Date().toISOString()}});
 const rewardReceipt=nativeRewardReceipt({type,version:String(req.headers['kick-event-version']||''),body});
 if(rewardReceipt)await db('z_webhook_receipts?on_conflict=id',{method:'POST',prefer:'resolution=ignore-duplicates',body:{id:rewardReceipt}});
 if(type==='chat.message.sent'&&body.sender?.user_id&&!body.sender.is_anonymous){
 const who=body.sender,content=String(body.content||'');let send=false;
 if(typeof id!=='string'||id.length>200||typeof body.message_id!=='string'||body.message_id.length>200||typeof who.username!=='string'||who.username.length>100||!Number.isSafeInteger(who.user_id)||who.user_id<=0||content.length>5000||!Number.isFinite(Date.parse(body.created_at)))return res.status(400).end();
 // Record before the existing idempotent chat processor. If recording fails,
 // return an error after the original handler so a Kick retry can recover it.
 let giveawayFailed=false;
 if(giveawayEnabled())try{await recordGiveawayChat(body);}catch{giveawayFailed=true;securityLog('giveaway_chat_failure',503);}
 if(fortniteTrackingAllowed())try{await recordFortniteChat(body);}catch{giveawayFailed=true;securityLog('giveaway_chat_failure',503);}
 send=await processChat({event:id,user:who.user_id,username:who.username,message:body.message_id,content,created:body.created_at});
 try{if(send)await flushOutbox();}catch(e){securityLog('delivery_failure',503);}
 if(giveawayFailed)return res.status(503).json({error:'Temporary chat tracking failure'});
 }
 if(fortniteTrackingAllowed()&&type==='livestream.status.updated'){
  await observeFortniteStream({live:body.is_live,start:body.started_at,ended:body.ended_at,observed:ts});
 }
 if(giveawayEnabled()&&type==='livestream.status.updated'){
  await observeGiveawayStream({live:body.is_live,start:body.started_at,ended:body.ended_at,observed:body.is_live?body.started_at:ts});
 }
 return res.json({received:true});
 }catch(e){securityLog('webhook_failure',500);return res.status(500).json({error:'Webhook processing failed'});}
}
