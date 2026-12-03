import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {giveawayApi,giveawayEnabled} from '../server/gta-giveaway.mjs';

test('retired GTA campaign rejects unauthenticated requests even on legacy endpoint',async()=>{
 assert.equal(giveawayEnabled(),false);
 await assert.rejects(giveawayApi({method:'GET',query:{giveaway:'1',owner:'1'},headers:{}},{}),{status:401});
});
test('Fortnite OBS stays visible without a hide timer',()=>{
 const html=readFileSync(new URL('../public/fortnite-overlay.html',import.meta.url),'utf8');
 assert.match(html,/<main class="card" id="popup">/);
 assert.doesNotMatch(html,/id="popup" hidden|setTimeout|setInterval/);
 assert.match(html,/fortnite-standings\.js/);
 assert.match(html,/If Zeek earns Fortnite prize money, <strong>50% of his share goes to viewers\.<\/strong>/);
 assert.match(html,/fn-overlay-scores/);
});
