function api(action,extra={}){
  if(action==='submit')$('#status').textContent='Saving your signed paperwork…';
  return new Promise((resolve,reject)=>{
    google.script.run.withFailureHandler(()=>reject(0)).withSuccessHandler(value=>{
      if(!value||value.denied)return reject(403);
      if(action==='copy'){
        try{
          if(typeof value!=='string'||!value.startsWith('JVBER'))throw Error();
          value=new Blob([Uint8Array.from(atob(value),c=>c.charCodeAt(0))],{type:'application/pdf'});
        }catch{return reject(0);}
      }
      resolve(value);
    }).clientRequest(action,token,action==='verify'?$('#pin').value.trim():session.session,
      extra.data||extra.receipt||null);
  });
}
$('#begin').disabled=true;
google.script.url.getLocation(location=>{
  if(!/^[a-f0-9]{64}$/.test(location.hash)){
    $('#start').hidden=true;error('Open the complete private link from Jessie.');return;
  }
  token=location.hash;$('#begin').disabled=false;
});
$('#begin').onclick=async()=>{
  $('#begin').disabled=true;
  try{

    session=await api('verify');
    $('#pin').value='';
    $('#start').hidden=true;
    $('#practice').hidden=!session.test;
    if(session.download){
      receipt=session.receipt;
      $('#receipt').textContent='Final copy · '+session.ref;
      $('#done').hidden=false;
      setTimeout(()=>{receipt=session=token=null;$('#download').disabled=true;},900000);
      return;
    }
    build();
    if(session.test){
      $('h1').textContent='Practice only ♡';
      const example={...sampleAnswers,appointment_date:session.day,client_date:session.today};
      inputs.dob.value=example.dob;form.elements.med_0.value='yes';changed();
      for(const [k,v] of Object.entries(example)){
        const i=inputs[k];
        if(i.type==='radio')form.elements[k].value=v;
        else if(i.type!=='checkbox')i.value=v;
      }
      changed();
    }
    setTimeout(()=>{if(!receipt)location.reload();},3600000);
  }catch{
    error('Check the code or ask Jessie for a new one.');$('#begin').disabled=false;
  }
};
window.addEventListener('pagehide',()=>{
  form.reset();session=token=receipt=null;
  for(const m of [files,pads,inputs,nodes,groups])for(const k of Object.keys(m))delete m[k];
  document.body.replaceChildren();
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
