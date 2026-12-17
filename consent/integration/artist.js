let current,mode;
fields={artist_signature:{label:'Artist signature'}};
function changed(){err.textContent='';}
signature($('#sign'),'artist_signature');
const call=(action,ref='',args={})=>new Promise((resolve,reject)=>{
  google.script.run.withFailureHandler(()=>reject(Error())).withSuccessHandler(v=>{
    if(!v||v.denied)return reject(Error());
    resolve(v);
  }).artistRequest(action,ref,args);
});
async function run(fn){
  if(sending)return;
  sending=true;
  form.querySelectorAll('button').forEach(b=>b.disabled=true);
  $('#status').textContent='Working…';changed();
  try{await fn();$('#status').textContent='';}
  catch{error('Could not confirm. Check the appointment, date and Drive before retrying.');$('#status').textContent='';}
  finally{sending=false;form.querySelectorAll('button').forEach(b=>b.disabled=false);}
}
function clearReview(){
  current=null;$('#review').hidden=true;$('#check').checked=false;
  inputs.artist_signature.resetPad();$('#folder').removeAttribute('href');
}
function message(text,share){
  $('#messageText').value=text;$('#message').hidden=false;
  $('#share').hidden=!share||mode||!navigator.share;
  $('#instructions').textContent=share?'Private invitation · copy now':'One-time PIN · valid ten minutes. Do not send with invitation.';
  $('#message').scrollIntoView();
  setTimeout(()=>{if($('#messageText').value===text){$('#messageText').value='';$('#message').hidden=true;}},60000);
}
$('#dismiss').onclick=()=>{$('#messageText').value='';$('#message').hidden=true;};
$('#share').onclick=async()=>{
  try{await navigator.share({text:$('#messageText').value});}catch{/* Cancel leaves the invitation available. */}
};
form.onsubmit=e=>{
  e.preventDefault();
  run(async()=>{
    const code=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    const result=await call('invite','',{code,email:$('#email').value.trim(),day:$('#day').value});
    message('LoveJoy Market ♡ Open https://lovejoymarket.co/tattoo-consent.html and choose Open private paperwork. Paste this private invitation within 48 hours. Ask Jessie for your separate code when ready.\n'+code+'\nReference '+result.ref,true);
    await refresh();
  });
};
async function refresh(){
  const {rows,today,test}=await call('list');
  mode=test;
  if(mode){$('#email').value='sample@example.org';$('#email').readOnly=true;$('h1').textContent='Practice review only ♡';}
  $('#day').min=today;if(!$('#day').value)$('#day').value=today;
  const list=$('#list');list.replaceChildren();
  for(const r of rows.reverse()){
    const section=make(list,'section');
    make(section,'p',r.day+' · '+r.state+' · '+r.ref+' '+r.notice+(r.revoked?' · access revoked':''));
    if(!r.revoked&&['invited','countersigned'].includes(r.state))button(section,r.state==='invited'?'New one-time PIN':'Final download PIN',()=>run(async()=>{
      let n;
      do{n=crypto.getRandomValues(new Uint32Array(1))[0];}while(n>=4200000000);
      const pin=String(n%100000000).padStart(8,'0');
      if(!mode&&!confirm('Verified the client independently by phone or in person? This replaces earlier access.'))return;
      await call(r.state==='invited'?'pin':'downloadPin',r.ref,{pin});message(pin,false);
    }));
    if(['pending','hold','signing'].includes(r.state))button(section,'Review record',()=>run(async()=>{
      clearReview();
      const v=await call('open',r.ref);
      current={ref:r.ref,digest:v.digest};
      $('#folder').href=v.link;$('#selected').textContent=r.day+' · '+r.ref;
      $('#review').hidden=false;$('#review').scrollIntoView();
    }));
    if(!r.revoked)button(section,'Revoke client access',()=>run(async()=>{
      if(!confirm('Revoke access for '+r.ref+'?'))return;
      await call('revoke',r.ref);clearReview();$('#dismiss').click();await refresh();
    }));
  }
}
$('#check').onchange=()=>inputs.artist_signature.resetPad();
for(const action of ['sign','hold']){
  $(action==='sign'?'#finish':'#hold').onclick=()=>run(async()=>{
    if(!current||action==='sign'&&(!$('#check').checked||!pads.artist_signature))throw Error();
    await call(action,current.ref,{digest:current.digest,checked:$('#check').checked,paths:pads.artist_signature||null});
    clearReview();await refresh();
  });
}
window.addEventListener('pagehide',()=>{form.reset();document.body.replaceChildren();});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
run(refresh);
