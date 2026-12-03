import {rpc} from './db.mjs';
import {limit} from './security.mjs';
import {recordGiveawayChat,observeGiveawayStream} from './gta-giveaway.mjs';

export const currentFortniteBroadcast='2026-12-03T23:09:14.000Z';
export function fortniteTrackingAllowed(now=Date.now()){
 return now>=Date.parse(currentFortniteBroadcast)&&now<Date.parse('2026-12-04T12:00:00.000Z');
}
const fnRpc=(name,args,call=rpc)=>call(name.replace(/^gta_/,'fn_'),args);
export const recordFortniteChat=(body,call=rpc)=>recordGiveawayChat(body,(name,args)=>fnRpc(name,args,call));
const kickTime=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(t)?t.replace(' ','T')+'Z':t;
export const observeFortniteStream=(state,call=rpc)=>observeGiveawayStream({...state,start:kickTime(state.start)},(name,args)=>fnRpc(name,args,call));
export async function fortniteGiveawayApi(req,res){
 if(req.method!=='GET')return res.status(405).end();
 await limit(req,'fn-standings',120);
 return res.json(await rpc('fn_standings'));
}
