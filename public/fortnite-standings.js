(() => {
 const list=document.getElementById('fn-overlay-scores'),status=document.getElementById('fn-overlay-status');
 if(!list||!status)return;
 async function update(){
  try{
   const r=await fetch('/api/site?fortnite=1',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(5000)});
   if(!r.ok)throw new Error();
   const result=await r.json();
   status.textContent=result.status==='live'?'Leaderboard • zeekfusion.com/giveaway':result.status==='preview'?'Scoring hasn’t started':'Scoring paused';
   list.replaceChildren(...(result.entries??[]).slice(0,3).map(row=>{
    const li=document.createElement('li'),name=document.createElement('span'),xp=document.createElement('strong');
    name.textContent=row.rank+'. @'+row.username;xp.textContent=row.xp+' XP';li.append(name,xp);return li;
   }));
  }catch{status.textContent='Standings temporarily unavailable';}
 }
 update();setInterval(update,20_000);
})();
