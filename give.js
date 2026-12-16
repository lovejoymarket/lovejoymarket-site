// The existing hash identifies the entitlement. It never authorizes delivery.
function initGiving(card,id,hours,value,credit) {
  const el = key => card.querySelector('#'+key);
  const form=el('give-form'), fields=form.elements, edit=form.querySelector('fieldset');
  const status=el('gift-status'), give=el('give'), preview=el('gift-preview');
  const request=el('request-code'), send=el('send-gift');
  let snapshot, busy=false, active=false;
  const unavailable='Gift delivery is paused. You can still preview your gift or contact Jessie.';
  function locked(message) {
    form.reset();
    snapshot=null;
    form.hidden=give.hidden=true;
    card.querySelector('a.session-button').textContent='Let’s get you booked ♡';
    status.textContent=message;
  }
  async function post(action) {
    if(busy)return;
    busy=true;
    request.disabled=send.disabled=el('edit-gift').disabled=true;
    if(action!=='status')status.textContent=action==='send'?'Sending…':'Checking your purchase…';
    const uncertain='Delivery unconfirmed. Please contact Jessie before trying again.';
    try {
      const response=await fetch(studioEndpoint,{
        method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
        signal:AbortSignal.timeout(30000),
        body:JSON.stringify({kind:'gift-delivery',fields:{id,action,
          ...(action==='status'?{}:snapshot),
          ...(action==='send'?{code:fields.code.value.trim(),approved:fields.approve.checked}:{})}})
      });
      if(!response.ok)throw Error();
      const result=await response.json();
      if(!result.ok)throw Error();
      if(result.state==='locked')return locked('');
      if(action==='status'){
        active=result.state==='ready';
        give.hidden=!active;
        if(active)card.querySelector('a.session-button').textContent='♡ Keep it for myself';
        if(!preview.hidden)status.textContent=active?'':unavailable;
      }else if(result.state==='code'){
        el('gift-verify').hidden=false;
        status.textContent='Check the purchaser’s inbox for a code. It expires in 10 minutes.';
        fields.code.focus();
      }else if(result.state==='accepted'){
        locked('Your gift was accepted for delivery ♡');
      }else if(result.state==='invalid'){
        status.textContent='Check your code or request a new one.';
      }else if(result.state==='review'){
        locked(uncertain);
      }else if(result.state==='wait'){
        status.textContent='Please wait before requesting another code.';
      }else throw Error();
    }catch{
      if(action==='send')locked(uncertain);
      else if(action==='code'||!preview.hidden)status.textContent=unavailable;
    }finally{
      busy=false;
      request.disabled=!active;
      send.disabled=el('edit-gift').disabled=false;
    }
  }
  give.onclick=()=>{
    form.hidden=false;
    if(preview.hidden)fields.first.focus();
    else preview.scrollIntoView({block:'nearest'});
  };
  el('edit-gift').onclick=()=>{
    preview.hidden=el('gift-verify').hidden=true;
    edit.hidden=false;
    fields.approve.checked=false;
    fields.code.value=status.textContent='';
    fields.first.focus();
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(edit.hidden)return;
    const read=k=>fields[k].value.trim();
    const email=read('email');
    if(!read('first')||!read('sender')||!/^\S+@[^@\s]+\.[^@\s]+$/.test(email)||email!==read('confirmEmail')){
      status.textContent='Check both names and enter the same complete email address twice.';
      return;
    }
    snapshot={first:read('first'),sender:read('sender'),email,confirmEmail:email,message:read('message')};
    el('gift-details').textContent=[
      'To '+snapshot.first+' · '+email, 'From '+snapshot.sender,
      (credit?'Original gift · ':'')+hours+'-hour tattoo session · $'+value+' regular value',
      credit?'Only the unused amount paid applies toward regular pricing.':'Includes a 20-minute consultation.',
      snapshot.message
    ].filter(Boolean).join('\n\n');
    edit.hidden=true;
    preview.hidden=false;
    status.textContent=busy?'Checking availability…':active?'':unavailable;
    el('edit-gift').focus();
  };
  request.onclick=()=>{if(active&&!busy)post('code');};
  send.onclick=()=>{
    if(!fields.approve.checked||!fields.code.value.trim()){
      status.textContent='Enter the purchaser code and confirm the recipient first.';
      return;
    }
    if(active&&!busy)post('send');
  };
  post('status');
}
