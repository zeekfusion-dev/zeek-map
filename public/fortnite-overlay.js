(() => {
 const popup=document.getElementById('popup');
 if(!popup)return;
 function show(){
  popup.hidden=false;
  setTimeout(()=>{popup.hidden=true;},30_000);
 }
 show();
 setInterval(show,15*60_000);
})();
