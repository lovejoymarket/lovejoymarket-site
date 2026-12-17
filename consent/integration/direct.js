let position=0;
const accepted=new Set();
const rpc=(name,...args)=>new Promise((resolve,reject)=>{
  google.script.run.withFailureHandler(()=>reject(Error('TRANSPORT'))).withSuccessHandler(v=>{
    if(v&&!v.denied)resolve(v);else reject(new Error(v?.stage||"REQUEST"));
  })[name](...args);
});
function read(id,after){
  if(accepted.has(id))return after();
  const [category,title,...body]=readings[id],area=$('#reading'),gate=$('#gate'),btn=$('#accept');
  $('#category').textContent=category;$('#topic').textContent=title;
  area.replaceChildren();body.forEach(t=>make(area,'p',t));
  btn.disabled=true;$('#hint').textContent='Scroll to the end to continue ↓';
  gate.showModal();area.scrollTop=0;area.focus();
  function check(){
    if(area.scrollTop+area.clientHeight>=area.scrollHeight-2){
      btn.disabled=false;$('#hint').textContent='Questions? Ask Jessie before continuing.';
    }
  }
  area.onscroll=check;check();
  $('#cancel').onclick=()=>gate.close();
  btn.onclick=()=>{
    if(btn.disabled)return;
    accepted.add(id);gate.close();after();
  };
}
function move(i){
  position=i;
  $('#step').textContent=i>0&&i<5?i+' of 4':'';
  $('#title').textContent=steps[i][0];$('#desc').textContent=steps[i][1];
  form.hidden=i===0||i===6;
  if(i<5&&i>0)changed();
  $('#sections').hidden=i===5;$('#summary').hidden=i!==5;
  $('#review').hidden=i!==4;
  $('#next').hidden=i>=4;$('#next').textContent=i?'Continue':'Start my form';
  $('#back').hidden=!i||i===6;
  $('#send').textContent=accepted.has(5)?'Submit my form':'Read consent & release';
  $('dialog').scrollTop=0;$('#title').focus({preventScroll:true});
}
function start(){
  if(session)return move(1);
  $('#next').disabled=true;
  rpc('beginForm').then(v=>{
    token=v.token;session=v;build();
    for(const [title,group] of Object.entries(groups))group.dataset.step=[0,1,2,1,3,3,3,4][Number(title[0])];
    if(v.test){
      $('#practice').textContent='Practice only · Use the sample image and practice strokes. No personal data.';
      const answers={...example,appointment_date:v.today,client_date:v.today};
      for(const [key,val] of Object.entries(answers)){
        const i=inputs[key];
        if(i.type==='radio')form.elements[key].value=val;
        else if(i.type!=='checkbox')i.value=val;
      }
    }
    move(1);
    setTimeout(()=>{if(position!==6)clearPage('Your session expired. Close this tab and start again.');},7200000);
  }).catch(()=>error('Unable to start. Please ask Jessie for a paper form.'))
    .finally(()=>$('#next').disabled=false);
}
$('#next').onclick=()=>{
  if(!position)return read(0,start);
  if(!collect(position))return;
  if(position===2)return read(2,()=>read(3,()=>move(3)));
  move(position+1);
};
$('#back').onclick=()=>{if(!sending){accepted.delete(5);move(position-1);}};
function clearPage(text){
  form.reset();token=session=null;
  for(const map of [nodes,inputs,pads,files,groups])for(const k of Object.keys(map))delete map[k];
  $('#gate').close();err.textContent='';
  move(6);form.replaceChildren();
  if(text){$('#title').textContent=text;$('#desc').textContent='';}
}
form.onsubmit=async e=>{
  e.preventDefault();
  if(position!==5||sending||$('#summary').hidden)return;
  if(!accepted.has(5))return read(5,()=>{$('#send').textContent='Submit my form';$('#send').focus();});
  const data=collect();
  if(!data||!Object.keys(versions).every(k=>accepted.has(+k)))return;
  sending=true;$('#back').disabled=$('#send').disabled=true;
  $('#status').textContent='Saving your form…';
  try{
    const result=await rpc('submitForm',token,data,Object.values(versions),$('#trap').value);
    if(result.ok!==true)throw Error();
    clearPage();
  }catch(failure){
    $('#status').textContent='';
    const stage=session.test && /^[A-Z_]{3,24}$/.test(failure.message)?failure.message:'';
    error(stage?'Practice save unconfirmed · '+stage+'. Stop here and report this step only.':
      'Save unconfirmed. Retry here without changing your answers, or ask Jessie to check Drive.');
    $('#back').disabled=$('#send').disabled=false;sending=false;
  }
};
window.addEventListener('pagehide',()=>{form.reset();document.body.replaceChildren();});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
