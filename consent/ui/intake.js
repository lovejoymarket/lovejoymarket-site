'use strict';
const $=s=>document.querySelector(s), form=$('form'), err=$('#error');
const nodes={}, files={}, pads={}, groups={}, inputs={};
let fields, session, token, receipt, sending=false;
const make=(parent,tag,text='')=>{
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
};
function error(text){
  err.textContent=text;
  err.focus();
}
function api(action,extra={}){
  return new Promise((resolve,reject)=>{
    const req=new XMLHttpRequest();
    req.open('POST','/api/'+action);
    req.timeout=120000;
    req.setRequestHeader('Content-Type','application/json');
    req.responseType=action==='copy'?'blob':'json';
    req.upload.onprogress=e=>{
      if(action==='submit'&&e.lengthComputable)$('#status').textContent=e.loaded===e.total?
        'Saving your signed paperwork…':'Uploading '+Math.floor(100*e.loaded/e.total)+'%';
    };
    req.onload=()=>req.status===200&&req.response?resolve(req.response):reject(req.status);
    req.onerror=req.ontimeout=()=>reject(0);
    req.send(JSON.stringify({token,...extra}));
  });
}
function button(parent,title,action){
  const b=make(parent,'button',title);
  b.type='button';
  b.onclick=action;
  return b;
}
function signature(node,key){
  const pad=make(node,'canvas');
  pad.width=900; pad.height=240;
  pad.setAttribute('aria-label',fields[key].label+' drawing area');
  const ctx=pad.getContext('2d'), label=make(node,'span');
  ctx.lineCap='round';ctx.lineWidth=5;ctx.strokeStyle='#07182c';
  let pointer,left,right,top,bottom;
  function clear(){
    ctx.clearRect(0,0,900,240);
    delete pads[key];
    left=900;right=0;top=240;bottom=0;
    label.textContent='Draw your signature above. ';
    changed();
  }
  function point(e){
    const r=pad.getBoundingClientRect();
    const x=Math.min(900,Math.max(0,(e.clientX-r.left)*900/r.width));
    const y=Math.min(240,Math.max(0,(e.clientY-r.top)*240/r.height));
    left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
    return [x,y];
  }
  pad.onpointerdown=e=>{
    if(sending||pointer!=null)return;
    pointer=e.pointerId;pad.setPointerCapture(pointer);
    ctx.beginPath();ctx.moveTo(...point(e));
    delete pads[key];changed();
  };
  pad.onpointermove=e=>{
    if(e.pointerId===pointer){ctx.lineTo(...point(e));ctx.stroke();}
  };
  pad.onlostpointercapture=()=>{
    pointer=null;
    if(right-left>24&&bottom-top>6){
      pads[key]=pad.toDataURL();
      label.textContent='Signature captured ♡ ';
    }
    changed();
  };
  button(node,'Clear signature',clear);
  inputs[key]=pad;
  pad.tabIndex=0;
  pad.resetPad=clear;
  left=900;right=0;top=240;bottom=0;
}
function upload(node,key){
  make(node,'p','Select a photo or take one with your camera. JPEG, PNG or PDF (1–2 pages), up to 5 MB. Use a clear, well-lit image. Convert HEIC to JPEG first.');
  const label=make(node,'label',fields[key].label);
  const input=inputs[key]=make(label,'input');
  input.type='file';input.accept='image/jpeg,image/png,application/pdf';input.required=true;
  const preview=make(node,'img'), feedback=make(node,'span');
  preview.hidden=true;preview.alt='Selected identification preview';
  feedback.setAttribute('role','status');
  const remove=()=>{
    if(files[key])invalidateSignatures();
    input.value='';delete files[key];preview.removeAttribute('src');preview.hidden=true;
    feedback.textContent='';changed();
  };
  button(node,'Remove file',remove);
  input.onchange=()=>{
    const file=input.files[0];
    delete files[key];preview.hidden=true;changed();
    if(!file)return remove();
    if(!['image/jpeg','image/png','application/pdf'].includes(file.type)||file.size>5000000){
      remove();feedback.textContent='Please choose a JPEG, PNG or PDF up to 5 MB.';return;
    }
    feedback.textContent='Reading…';
    const reader=new FileReader();
    reader.onerror=()=>{remove();feedback.textContent='Unable to read this file.';};
    reader.onload=()=>{
      if(input.files[0]!==file)return;
      files[key]=reader.result;
      feedback.textContent=file.name+' selected. ';
      if(file.type!=='application/pdf'){
        preview.src=reader.result;preview.hidden=false;
      }else{
        const b=button(feedback,'Preview PDF',()=>{
          const url=URL.createObjectURL(file);
          window.open(url,'_blank','noopener,noreferrer');
          setTimeout(()=>URL.revokeObjectURL(url),60000);
        });
        b.disabled=false;
      }
      changed();
    };
    reader.readAsDataURL(file);
  };
}
function section(k){
  if(['guardian_signature','guardian_date','guardian_intent'].includes(k))return '7 · Sign your name';
  if(k.startsWith('guardian')||['authority','contact','relationship'].includes(k))return '3 · Parent or legal guardian';
  if(k==='client_id'||k.startsWith('id_'))return '2 · Identification';
  if(/^(med|screen)/.test(k))return '4 · Medical conditions and health screening';
  if(k.startsWith('initial')||k==='release')return '5 · Tattoo consent and release';
  if(k==='photo')return '6 · Photo and social media release';
  if(['intent','client_signature','printed_name','client_date'].includes(k))return '7 · Sign your name';
  return '1 · Client and appointment';
}
function build(){
  for(const key of ['dob','first','last','booking',...Object.keys(fields).filter(k=>!['dob','first','last','booking','intent','release'].includes(k)),'release']){
    if(key==='client_signature')add('intent');
    add(key);
  }
  function add(key){
    const f=fields[key], k=f.source||key;
    if(['artist only','computed'].includes(f.when)||nodes[k])return;
    const title=section(k);
    if(!groups[title]){
      const group=groups[title]=make($('#sections'),'details');
      make(group,'summary',title);
      group.open=true;
      if(title.startsWith('1'))make(group,'p').id='age';
      if(title.startsWith('7'))make(group,'p','Changing an answer clears signatures. Please sign after reviewing your answers.');
      if(title.startsWith('3'))make(group,'p','Remote consent alone does not authorize tattooing a minor. Bring your ID and proof of guardianship and attend in person.');
      if(title.startsWith('4'))make(group,'p','Please answer each question. Jessie reviews any concerns privately.');
      if(title.startsWith('5'))make(group,'p','Contact Jessie before initialing anything you don’t understand. Initial each statement separately.');
    }
    const node=nodes[k]=make(groups[title],'div');
    node.dataset.when=f.when;
    if(f.type==='signature'){make(node,'strong',f.label);signature(node,k);return;}
    if(f.type==='file')return upload(node,k);
    if(f.type==='radio'){
      const set=make(node,'fieldset');
      make(set,'legend',k==='photo'?'Choose either option. Permission is optional.':f.label);
      for(const value of ['yes','no']){
        const label=make(set,'label'), r=make(label,'input');
        r.type='radio';r.name=k;r.value=value;r.required=true;
        label.append(' '+(k==='photo'?fields['photo_'+value].label:value==='yes'?'Yes':'No'));
        inputs[k]??=r;
      }
      return;
    }
    const label=make(node,'label');
    let titleText=(k==='session_total'?'Total sessions':f.label)+(f.when==='optional'&&!/optional|different/i.test(f.label)?' (optional)':'');
    if(f.type!=='check')label.append(titleText+(f.type==='initials'?' · Your initials':''));
    const input=inputs[k]=make(label,f.type==='textarea'?'textarea':'input');
    if(f.type==='check'){input.type='checkbox';label.append(' '+titleText);}
    else if(f.type!=='textarea')input.type=f.type==='initials'?'text':f.type;
    input.required=!['optional'].includes(f.when);
    input.maxLength=f.limit;
    input.autocomplete=({first:'given-name',last:'family-name',phone:'tel',email:'email',street:'street-address',dob:'bday'})[k]||'off';
    if(k==='appointment_date'){input.value=session.day;input.readOnly=true;}
    if(k==='dob')input.max=session.today;
    if(k==='client_date'||k==='guardian_date')label.append('Sign today using Eastern time ('+session.today+').');
    if(k==='id_expiration')input.min=session.day;
    if(f.type==='number'){input.min=1;input.max=999;}
    if(['client_date','guardian_date'].includes(k))input.min=input.max=session.today;
    if(f.type==='initials')input.pattern='\\p{L}{1,4}';
  }
  for(const title of Object.keys(groups).sort())$('#sections').append(groups[title]);
  form.hidden=false;changed();
}
function age(day){
  const dob=inputs.dob.value;
  return dob&&dob<session.today?Number(day.slice(0,4))-Number(dob.slice(0,4))-(day.slice(5)<dob.slice(5)):null;
}
function value(k){
  const i=inputs[k];
  if(i.type==='radio')return form.elements[k].value;
  if(i.type==='checkbox')return i.checked;
  return pads[k]||files[k]||i.value?.trim();
}
function changed(){
  if(form.hidden)return;
  $('#summary').hidden=true;
  $('dl').replaceChildren();
  err.textContent='';
  const years=age(session.day), minor=years!==null&&years<18;
  const now=age(session.today);
  const message=now===null||now>120?'Enter your date of birth to continue.':
    now<18&&!minor?'Please sign on or after your 18th birthday. Ask Jessie for a new code if needed.':
    minor&&!session.minorAllowed?'Please contact Jessie with your parent or legal guardian before completing paperwork.':'';
  $('#age').setAttribute('role','status');
  $('#age').textContent=message||'Age at appointment · '+years;
  for(const [title,group] of Object.entries(groups)){
    group.hidden=!title.startsWith('1')&&(!!message||(title.startsWith('3')&&!minor));
  }
  $('#review').disabled=!!message;
  const follow=Object.keys(nodes).some(k=>/^(med_|screen_)/.test(k)&&value(k)==='yes');
  let n=0,total=0;
  for(const [k,node] of Object.entries(nodes)){
    const hide=({'minor':!minor,adult:minor,'any yes':!follow})[node.dataset.when]||false;
    if(hide&&!node.hidden){
      const i=inputs[k];
      if(i.resetPad){node.hidden=true;i.resetPad();}
      else if(i.type==='file'){node.hidden=true;node.querySelector('button').click();}
      else if(i.type==='checkbox')i.checked=false;
      else i.value='';
    }
    node.hidden=hide;
    if(!hide&&node.dataset.when!=='optional'){total++;if(value(k))n++;}
  }

  $('progress').value=Math.floor(100*n/total);
  $('#percent').textContent=$('progress').value+'%';
}
function invalidateSignatures(){
  if(!Object.keys(pads).length)return;
  for(const key of Object.keys(pads))inputs[key].resetPad();
  inputs.intent.checked=inputs.guardian_intent.checked=false;
  $('#status').textContent='Answers changed. Please review and sign again.';
}
form.oninput=e=>{
  if(![inputs.intent,inputs.guardian_intent,inputs.client_date,inputs.guardian_date].includes(e.target))invalidateSignatures();
  changed();
};
function collect(){
  if($('#review').disabled)return;
  const data={},bad=[];
  for(const [k,node] of Object.entries(nodes)){
    if(node.hidden)continue;
    const i=inputs[k],v=data[k]=value(k);
    const missing=!v&&node.dataset.when!=='optional';
    const invalid=(i.type==='tel'&&(!/^[0-9 +().-]+$/.test(v)||!/^\d{7,16}$/.test(v.replace(/\D/g,''))))||missing||i.validity?.valid===false||(k==='dob'&&age(session.day)===null)||
      (k==='session_total'&&Number(v)<Number(inputs.session_current.value))||
      (k==='guardian_signature'&&v===pads.client_signature);
    i.setAttribute('aria-invalid',String(invalid));
    let hint=node.querySelector('.hint');
    if(!hint){hint=make(node,'span');hint.className='hint';}
    hint.textContent=invalid?' Please check this answer.':'';
    if(invalid)bad.push(k);
  }
  if(bad.length){
    const k=bad[0];nodes[k].parentElement.open=true;
    err.textContent=bad.length+' answers need attention. Start with '+(fields[k]?.label||k);
    inputs[k].setAttribute('aria-label',(fields[k]?.label||k)+' — check this answer');
    inputs[k].focus();inputs[k].scrollIntoView({block:'center'});return;
  }
  return data;
}
$('#review').onclick=()=>{
  const data=collect();if(!data)return;
  const dl=$('dl');dl.replaceChildren();
  for(const [k,v] of Object.entries(data)){
    make(dl,'dt',k==='session_total'?'Total sessions':fields[k]?.label||fields['screen_yes_'+k.slice(-1)]?.label||'Photo permission');
    make(dl,'dd',files[k]?'File selected':pads[k]?'Signature captured':v===true?'Acknowledged':v||'—');
  }
  $('#status').textContent='';
  $('#summary').hidden=false;$('#summary').scrollIntoView();
};
form.onsubmit=async e=>{
  e.preventDefault();
  if(sending||$('#summary').hidden)return;
  const data=collect();if(!data)return;
  sending=true;
  const controls=form.querySelectorAll('button,input,textarea');
  controls.forEach(i=>i.disabled=true);
  try{
    const result=await api('submit',{data});
    if(!result.ok)throw Error();
    receipt=result.receipt;
    form.hidden=true;form.reset();$('#sections').replaceChildren();$('dl').replaceChildren();
    for(const map of [nodes,inputs,files,pads,groups])for(const k of Object.keys(map))delete map[k];
    $('#receipt').textContent=(result.test?'TEST ONLY · ':'')+'Paperwork received. Reference '+result.ref;
    $('#done').hidden=false;$('#done').focus();
  }catch(code){
    $('#status').textContent='';
    error(code===422?'Check both dates, initials, phone numbers, signatures and readable ID files.':code===403?'Please contact Jessie for in-person review.':'Receipt unconfirmed. Retry without changing answers or contact Jessie.');
  }finally{sending=false;controls.forEach(i=>i.disabled=false);}
};
$('#download').onclick=async()=>{
  try{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(await api('copy',{receipt}));link.download='Signed_Consent.pdf';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }catch{error('Please request your copy in person.');}
};
$('#begin').onclick=async()=>{
  $('#begin').disabled=true;
  try{
    token=$('#token').value.trim();
    session=await api('start');
    fields=(await (await fetch('/map.json')).json()).fields;
    $('#start').hidden=true;$('#token').value='';
    if(session.test)$('h1').textContent='Synthetic testing only ♡';
    build();
  }catch{error('Check your appointment code or contact Jessie.');$('#begin').disabled=false;}
};
window.addEventListener('pagehide',()=>{form.reset();document.body.replaceChildren();});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
