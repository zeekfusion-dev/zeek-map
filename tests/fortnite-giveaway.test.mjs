import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {giveawayApi,giveawayEnabled} from '../server/gta-giveaway.mjs';

test('retired GTA campaign rejects unauthenticated requests even on legacy endpoint',async()=>{
 assert.equal(giveawayEnabled(),false);
 await assert.rejects(giveawayApi({method:'GET',query:{giveaway:'1',owner:'1'},headers:{}},{}),{status:401});
});
test('Fortnite OBS shows for 30 seconds every 15 minutes',()=>{
 const code=readFileSync(new URL('../public/fortnite-overlay.js',import.meta.url),'utf8');
 const popup={hidden:true};
 let show,hide;
 vm.runInNewContext(code,{document:{getElementById:id=>id==='popup'?popup:null},setTimeout(fn,ms){assert.equal(ms,30_000);hide=fn;},setInterval(fn,ms){assert.equal(ms,900_000);show=fn;}});
 assert.equal(popup.hidden,false);hide();assert.equal(popup.hidden,true);show();assert.equal(popup.hidden,false);
 const html=readFileSync(new URL('../public/fortnite-overlay.html',import.meta.url),'utf8');
 assert.match(html,/50% goes to viewers/);assert.match(html,/Entries not open/);
});
