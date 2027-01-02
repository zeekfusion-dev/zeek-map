export const questions = Object.freeze([
 ['troll','Biggest Chat Troll'],
 ['wholesome','Most Wholesome Viewer'],
 ['toxic','Most Toxic Chatter'],
 ['reliable','Most Reliable Viewer (Who Shows Up the Most)'],
 ['trustworthy','Most Trustworthy Viewer'],
 ['funniest','Funniest Chatter'],
 ['model','Most Likely to Be a Model IRL'],
 ['president','Most Likely to Become a Dictator'],
 ['missed','Most Missed Chatter'],
 ['mod','Most Likely to Get Mod Next'],
 ['favorite','Zeek’s Obvious and Offensively Blatantly Favorite Viewer'],
 ['side-character','Zeek’s Best IRL Side Character'],
 ['money','Mr. Money Bags'],
 ['crashout','Biggest Crashout'],
 ['double-life','Most Likely to Have a Secret Double Life'],
 ['smartest','Smartest Chatter'],
 ['dumbest','Dumbest Chatter'],
 ['up-and-coming','Biggest Chat Athlete'],
 ['emote','Top Emote Spammer'],
 ['collab','Favorite ZeekFusion Collab'],
 ['stream','Will Zeek Actually Do a Viewer Awards Stream?']
]);
export const previewNominees = Object.freeze(["Slippyvanfusion","Shvy3dollachapstickfusion","kenzie57","NoStreamFusion","Bamboletta","kingrockkid","glocksonmi","itdoesntmatterwho","ZRT_219","LuckNLoad","NutteryButtery","SRTMarcus","squeeze","412Klein","oskarisaw","ayeabed","DKNG_777","bigXeasy","Russian_Snow_Man","razzgo","GabeIsGiant","fredsgotwhatuneed","waiv3e","SoyberOugh","blackfrogi","BlakeBlade","Bred_Lord","I3eatCode","Jacob93","BurntToast_69","catslovecandy","ChatsFault","CRASHOUTCOURTNEY","qayful","Dado187","dario_petrovic","EyeTalian","FreezyAT","IgotKCIPloser","Jskidmore","KADOBELL","lucasbignose","ZeelFusion","n0srep","Nulty","Oshawnoffical","PassDayayo","PatrickKeller","Prizimz","qujc","Rocboys","SkittleLive","symbolys","0chill","ChaoticDisorder","SaulGoody","JoeTube","AustinCx","neonutsy","deeds1","krakadd1ct","Brett420420","HelloLarry","ygblur","Aldricc","LILFIN","bigjonfr","caden","Gamer278","ItzLeland","SosNate","JayWayh0e","231Tyler"]);
export const searchNominees=(roster, query)=>roster.filter(n=>n.toLowerCase().includes(query.trim().toLowerCase()));
export const WRITE_IN_PREFIX='__writein:';
export function makeWriteIn(value){const cleaned=String(value??'').trim().replace(/^@/,'').trim().replace(/ +/g,' ');return /^[A-Za-z0-9_ -]{2,40}$/.test(cleaned)&&/[A-Za-z0-9]/.test(cleaned)?WRITE_IN_PREFIX+cleaned:'';}
export function nomineeText(value){return value?.startsWith(WRITE_IN_PREFIX)?value.slice(WRITE_IN_PREFIX.length):value==='__skip'?'':value||'';}
// Preserve canonical roster capitalization when a typed name matches exactly;
 // otherwise store a validated write-in. No separate confirmation is needed.
export function resolveTypedNominee(roster,query){
 const typed=makeWriteIn(query);if(!typed)return '';
 return roster.find(n=>n.toLowerCase()===nomineeText(typed).toLowerCase())||typed;
}
export function validateBallot(answers,roster){
 if(!answers||typeof answers!=='object'||Array.isArray(answers))return false;
 const ids=new Set(questions.map(([id])=>id));
 return Object.keys(answers).length>0&&Object.entries(answers).every(([id,value])=>ids.has(id)&&typeof value==='string'&&(value==='__skip'||(id==='stream'?['Yes','No'].includes(value):id==='collab'?value.trim().length>0&&value.length<=80&&!/[\x00-\x1f\x7f]/.test(value):(roster.includes(value)||(value.startsWith(WRITE_IN_PREFIX)&&makeWriteIn(nomineeText(value))===value)))))&&Object.values(answers).some(v=>v!=='__skip');
}

// Self-votes are flagged for nominee questions only, not automatically removed.
export function isSelfVote(username,answer,kind){
 return kind==='nominee'&&typeof username==='string'&&!!username.trim()&&nomineeText(answer).trim().replace(/^@/,'').toLowerCase()===username.trim().replace(/^@/,'').toLowerCase();
}

export function canAnswerBallot(status,{busy=false,submitted=false,preview=false}={}){
 return (!!status?.me||(!preview&&status?.code?.state==='approved'))&&!busy&&!submitted&&(status.open===true||(!preview&&status.open===false&&status.isOwner===true));
}

// Mobile in-app browsers can lose their original ballot during the provider redirect.
export function shouldUseSeparateLoginTab(userAgent='',touchPoints=0){
 return /Android|iPhone|iPad|iPod|Discord|Mobile/i.test(userAgent)||(/Macintosh/i.test(userAgent)&&touchPoints>1);
}
