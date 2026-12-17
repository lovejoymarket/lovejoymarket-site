// Local-only practice UI. No Drive service, tokens, email or network requests.
const guardian=new URLSearchParams(location.search).get('guardian')==='1';
$('#switch').href=guardian?'?adult=1':'?guardian=1';
$('#switch').textContent=guardian?'Try adult sample':'Try guardian sample';
fields=FIELDS_;
session={day:'DAY_FIXTURE',today:'TODAY_FIXTURE',minorAllowed:guardian};
const fixture=guardian?GUARDIAN_:ADULT_;
build();
inputs.dob.value=fixture.dob;
form.elements.med_0.value='yes';
changed();
for(const [k,v] of Object.entries(fixture)){
  const i=inputs[k];
  if(i.type==='radio')form.elements[k].value=v;
  else if(i.type==='checkbox')i.checked=v;
  else i.value=v;
}
changed();
form.onsubmit=e=>e.preventDefault();
$('#example').onclick=()=>{
  const img=TEST_PHOTO_;
  for(const who of guardian?['client','guardian']:['client']){
    const key=who+'_id';
    inputs[key].resetPhoto();
    const c=nodes[key].querySelector('canvas');
    c.width=img.width;c.height=img.height;c.hidden=false;
    const ctx=c.getContext('2d'),data=ctx.createImageData(img.width,img.height);
    for(let i=0,j=0;i<img.hex.length;i+=6){
      for(let k=0;k<6;k+=2)data.data[j++]=parseInt(img.hex.slice(i+k,i+k+2),16);
      data.data[j++]=255;
    }
    ctx.putImageData(data,0,0);
    files[key]=img;
  }
  for(const who of guardian?['client','guardian']:['client']){
    const key=who+'_signature',pad=inputs[key];
    pad.resetPad();
    pads[key]=who==='client'?TEST_STROKES_:[[[15,100],[45,35],[35,130],[167,96],[228,128],[381,80]]];
    const ctx=pad.getContext('2d');
    for(const path of pads[key]){
      ctx.beginPath();
      path.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.stroke();
    }
  }
  inputs.intent.checked=true;
  if(guardian)inputs.guardian_intent.checked=true;
  changed();
  $('#status').textContent='Practice sample ready.';
  $('#review').scrollIntoView();
};
function savePractice(artist){
  if($('#summary').hidden)return;
  const d=collect();
  if(!d)return;
  try{
    const pdf=pdf_(d,session.day,session.today,'offline-sample',guardian,artist);
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));
    a.download=artist?'Artist-sample.pdf':'Client-sample.pdf';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }catch{error('Check the practice names, photo sizes and signatures. Some writing systems are not supported yet.');}
}
$('#save').onclick=()=>savePractice(true);
$('#client').onclick=()=>savePractice(false);
window.addEventListener('pagehide',()=>{form.reset();document.body.replaceChildren();});
