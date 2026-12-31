import test from 'node:test';import assert from 'node:assert/strict';
import {parseChatCommand,processChat} from '../server/chat-commands.mjs';
import {globeProjection,regionCamera} from '../components/globe-viewport.mjs';
test('Balance aliases and purchase names parse without changing punctuation or multiword names',()=>{assert.deepEqual(parseChatCommand('!z'),{command:'balance',argument:''});assert.deepEqual(parseChatCommand(' !ZS '),{command:'balance',argument:''});assert.deepEqual(parseChatCommand('!BuY Scary Sound'),{command:'buy',argument:'Scary Sound'});assert.deepEqual(parseChatCommand('!buy Airhorn!'),{command:'buy',argument:'Airhorn!'});assert.deepEqual(parseChatCommand('!buy'),{command:'buy',argument:''});for(const s of ['!buyer Sound','buy Sound','!zebra','hello !buy Airhorn','!toString','!constructor','!__proto__'])assert.equal(parseChatCommand(s),null)});
test('Verified chatter identity and message IDs flow to one command dispatcher; trivia stays unchanged',async()=>{const payload={event:'evt',user:123,username:'Viewer',message:'message',content:'!buy Scary Sound',created:'2026-09-17T00:00:00Z'};let called;const call=async(name,args)=>{called={name,args};return true};assert.equal(await processChat(payload,call),true);assert.equal(called.name,'z_process_command');assert.equal(called.args.p_user,123);assert.equal(called.args.p_message,'message');assert.equal(called.args.p_argument,'Scary Sound');await processChat({...payload,content:'!z'},call);assert.equal(called.args.p_command,'balance');await processChat({...payload,content:'PARIS!'},call);assert.equal(called.name,'z_process_chat');assert.equal(called.args.p_answer,'paris');assert.equal(called.args.p_balance,false)});
test('Globe canvas fits measured stage and geographic framing scales with aspect ratio',()=>{
  for(const stage of [{width:320,height:380},{width:375,height:600},{width:700,height:500},{width:1280,height:420},{width:1920,height:740},{width:2500,height:1000}]){
    const p=globeProjection(stage);
    assert.equal(p.width,stage.width);assert.equal(p.height,stage.height);
    assert.equal(p.offsetX,0);assert.equal(p.offsetY,0);
    const world=regionCamera('world',p), usa=regionCamera('usa',p), fl=regionCamera('florida',p);
    assert.ok(world.altitude>usa.altitude);assert.ok(usa.altitude>fl.altitude);
    assert.equal(fl.lat,27.9);assert.equal(fl.lng,-83.7);
    const tangent=Math.tan(25*Math.PI/180)*Math.min(1,p.width/p.height);
    for (const [camera, angle, radius] of [[usa,29,1.04],[fl,5.8,1.012]]) {
      const rad=angle*Math.PI/180;
      assert.ok(radius*Math.sin(rad)/(camera.altitude+1-radius*Math.cos(rad)) <= tangent);
    }
  }
});

test('Help lists the actual registry and dispatches both help spellings through the same receipt handler',async()=>{const {COMMANDS,commandHelp,MARKET_URL}=await import('../server/chat-commands.mjs');const {readFile}=await import('node:fs/promises');const help=commandHelp();assert.ok(help.length<=490);assert.equal(MARKET_URL,'https://www.zeekfusion.com/#/market');assert.ok(help.includes(MARKET_URL));assert.ok((await readFile(new URL('../App.jsx',import.meta.url),'utf8')).includes('path="/market"'));for(const c of COMMANDS){assert.ok(help.includes(c.usage));for(const a of c.aliases)assert.ok(help.includes('!'+a));}for(const content of ['!zcommand','!ZCOMMANDS']){await processChat({event:'e',user:1,username:'test',message:'m',content,created:new Date().toISOString()},async(name,args)=>{assert.equal(name,'z_process_command');assert.equal(args.p_command,'help');assert.equal(args.p_argument,help);});}});


test('Market command uses the existing deduplicated reply path and exact requested copy',async()=>{const {MARKET_REPLY}=await import('../server/chat-commands.mjs');assert.equal(MARKET_REPLY,'Answer questions to earn Zs, gamble them to earn more, and spend them on rewards: zeekfusion.com/market');await processChat({event:'market-event',user:123,username:'Viewer',message:'market-message',content:'!ZMARKET',created:new Date().toISOString()},async(name,args)=>{assert.equal(name,'z_process_command');assert.equal(args.p_command,'help');assert.equal(args.p_argument,MARKET_REPLY);assert.equal(args.p_message,'market-message');});});
test('Trivia retains a complete clickable Market URL within the chat limit',async()=>{const {triviaMessage,MARKET_URL}=await import('../server/chat-commands.mjs');const question='⚡ Z QUESTION: What is the capital of Austria?';assert.equal(triviaMessage(question),'What is the capital of Austria? '+MARKET_URL);for(const content of [question,'x'.repeat(700),question+' '+MARKET_URL]){const output=triviaMessage(content);assert.ok(output.length<=490);assert.ok(output.endsWith(' '+MARKET_URL));assert.equal(output.split(MARKET_URL).length,2);}});

test('Trivia displays only the question, actual reward, and Market link',async()=>{const {triviaMessage,MARKET_URL}=await import('../server/chat-commands.mjs');assert.equal(triviaMessage('⚡ Z QUESTION: What is 17 + 8? | First correct answer wins 100 Zs. You have 60 seconds!'),'What is 17 + 8? First correct answer wins 100 Zs. '+MARKET_URL);assert.equal(triviaMessage('⚡ Z QUESTION: What is 6 times 7? | First correct answer wins 1 Z. You have 90 seconds!'),'What is 6 times 7? First correct answer wins 1 Z. '+MARKET_URL);});
