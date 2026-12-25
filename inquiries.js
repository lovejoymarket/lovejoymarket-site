(() => {
  const form=document.querySelector('form');
  if(!form) return;
  const kind=location.pathname.split('/').pop().replace('.html','');
  const tattoo=['certificate-booking','tattoo-inquiry','tattoo-party-inquiry'].includes(kind);
  const application=form.dataset.application;
  const featured=kind==='market-application-featured-artist', guest=kind==='market-application-guest-tattoo';
  const limit=featured?11:guest?8:5;
  const titles={'market-application-featured-artist':'Artwork and optional portrait',
    'market-application-guest-tattoo':'Recent tattoos','market-application-workshop':'Workshop or setup examples','gallery':'Gallery photos','events-private':'Event inspiration','events-collaborate':'Project samples',
    'market-application-partner':'Partnership samples','market-application-vendor':'Product photos','holiday-certificates':'Certificate references'};
  const submit=form.querySelector('[type=submit]');
  if(!submit) return;
  form.classList.add('lj-inquiry');
  const group=document.createElement('section');
  group.className='lj-uploads';
  const actions=submit.parentElement;
  (actions===form?submit:actions).before(group);
  group.innerHTML='<h3 class="lj-upload-title">✦ Pics &amp; references ♡</h3><p>Add your photos here before sending. JPEG, PNG or WebP · up to 10 MB per original · '+limit+' photos'+(tattoo?' + 1 placement':'')+'. Images are resized for email. If the combined upload is too large, or you want to send originals, use the email draft option and attach them yourself.</p>';
  const status=document.createElement('p');
  status.setAttribute('role','status');
  const send=document.createElement('button');
  send.className='session-button lj-send';
  send.type='submit'; send.textContent='Send my inquiry ♡';
  const trap=document.createElement('input');
  trap.autocomplete='off'; trap.tabIndex=-1;trap.setAttribute('aria-hidden','true');
  trap.name='company_url'; trap.className='lj-trap';
  const images=[];
  let processing=false,sending=false,done=false;
  let pay;
  function lock(){
    send.disabled=processing||sending||done;
    if(pay)pay.disabled=send.disabled;
  }
  function upload(label,role,max){
    const wrap=document.createElement('label');
    wrap.textContent=label+' (up to '+max+') ';
    const picker=document.createElement('input');
    picker.type='file';picker.multiple=max>1;picker.accept='image/jpeg,image/png,image/webp';
    wrap.append(picker);group.append(wrap);
    const strip=document.createElement('div');
    group.append(strip);
    picker.onchange=async()=>{
      const files=[...picker.files];picker.value='';
      if(processing||sending) return;
      if(files.length+images.filter(x=>x.role===role).length>max){
        status.textContent='Too many photos. Remove a photo or choose fewer.';return;
      }
      processing=true;lock();status.textContent='Getting your photos ready…';
      try{
        for(const file of files){
          if(file.size>10000000||!['image/jpeg','image/png','image/webp'].includes(file.type)) throw Error();
          const bitmap=await createImageBitmap(file);
          const scale=Math.min(1,1920/Math.max(bitmap.width,bitmap.height));
          const canvas=document.createElement('canvas');
          canvas.width=Math.max(1,Math.round(bitmap.width*scale));
          canvas.height=Math.max(1,Math.round(bitmap.height*scale));
          const ctx=canvas.getContext('2d');
          ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
          const src=canvas.toDataURL('image/jpeg',.87);
          const photo={role,data:src.split(',')[1]};
          if(photo.data.length>2800000) throw Error();
          images.push(photo);
          const remove=document.createElement('button');remove.type='button';
          const img=new Image();img.src=src;img.alt=label+' preview';
          remove.append(img,'Remove ×');
          remove.onclick=()=>{if(!sending){images.splice(images.indexOf(photo),1);remove.remove();}};
          strip.append(remove);
        }
        status.textContent=studioEndpoint?'Photos ready ♡':'Preview only. Attach these photos manually in your email app.';
      }catch{status.textContent='Could not add every photo. Check previews and file limits or attach manually by email.';}
      finally{processing=false;lock();}
    };
  }
  upload(titles[kind]||'Reference images','reference',limit);
  if(tattoo)upload('Placement photo','placement',1);
  group.append(trap,status);
  form.addEventListener('reset',()=>{
    images.length=0;group.querySelectorAll('div').forEach(div=>div.replaceChildren());
    status.textContent='';done=false;lock();
  });
  if(kind==='gallery'){
    const copy=document.createElement('button');
    copy.type='button';copy.textContent='Copy submission';
    copy.onclick=async()=>{
      if(!form.reportValidity())return;
      const text=[...new FormData(form)].filter(([k])=>k!=='company_url').map(([k,v])=>k+': '+v).join('\n');
      try{await navigator.clipboard.writeText(text);status.textContent='Copied. Attach your gallery photos before sending.';}
      catch{status.textContent='Use the email option below.';}
    };
    submit.after(copy);
  }
  if(application){
    const notice=form.querySelector('[data-application-status]');
    const summary=()=>[...new FormData(form)].filter(([k])=>k!=='company_url')
      .map(([k,v])=>k.replaceAll('_',' ')+': '+v).join('\n');
    form.addEventListener('submit',event=>{
      event.preventDefault();
      notice.textContent='Attach your photos and any required documents before sending.';
      location.href='mailto:hello@lovejoymarket.co?subject='+encodeURIComponent(application+' application')+'&body='+encodeURIComponent(summary());
    });
    form.querySelector('[data-application-copy]').onclick=async()=>{
      if(!form.reportValidity())return;
      try{
        await navigator.clipboard.writeText(summary());
        notice.textContent='Copied. Attach supporting files when you email Jessie.';
      }catch{notice.textContent='Copy unavailable. Try the email draft instead.';}
    };
    send.textContent='Send my application ♡';
  }
  if(!studioEndpoint){
    status.textContent='Direct sending is offline. Use the email option below and attach photos in your email app.';
    return;
  }
  submit.classList.add('lj-email-fallback');
  submit.textContent='Open email draft instead';
  if(kind==='tattoo-inquiry' && typeof depositEndpoint!=='undefined' && depositEndpoint){
    const panel=document.createElement('section');
    panel.hidden=true;
    panel.className='booking-checks';
    panel.innerHTML='<p>'+(depositPreview?'Sandbox only · Use test details and test photos. ':'')+'Your first choice is held for 15 minutes while you check out. Add a reference and a placement photo first.</p>'+
      '<label><input type="checkbox"><span>I can reschedule twice with at least 24 hours’ notice, subject to availability. After that, I’ll need a new deposit.</span></label>';
    pay=document.createElement('button');
    pay.type='submit';pay.className='session-button lj-send';
    const manual=document.createElement('p');
    manual.textContent='Want to check with Jessie first? Send an inquiry without paying below.';
    panel.append(pay,manual);group.append(panel);
    let selection='';
    form.addEventListener('studio-selection',()=>{
      const time=form.elements.requested;
      const amount={'1hour':50,'3hour':125,fullday:250}[form.elements.session.value];
      const next=amount && time?.value && !time.disabled ? amount+'-'+time.value : '';
      if(selection!==next)panel.querySelector('input').checked=false;
      selection=next;
      panel.hidden=!selection;
      pay.textContent='Hold my time & pay $'+amount+' ♡';
    });
  }
  group.append(send);
  function showConfirmation(){
    if(typeof HTMLDialogElement==='undefined' || !HTMLDialogElement.prototype.showModal) return;
    const messages={
      'tattoo-inquiry':['Tattoo inquiry sent','Your tattoo idea is in my inbox. I’ll review the details and email you. Your appointment still needs my confirmation.'],
      'certificate-booking':['Gift inquiry sent','Your gift and tattoo details are in my inbox. I’ll check your certificate and email you to confirm a date.'],
      'holiday-certificates':['Certificate inquiry sent','I’ve got your gift certificate request. Keep an eye on your inbox for a reply before making plans.'],
      'tattoo-party-inquiry':['Tattoo party inquiry sent','Your party plans made it to my inbox! I’ll review the details and email you before we set a date.'],
      'events-private':['Event inquiry sent','Thanks for inviting LoveJoy. I’ll check the details and get back to you before we put a date on the calendar.'],
      'events-collaborate':['Collaboration inquiry sent','Your idea made it to my inbox. Thanks for thinking of LoveJoy as a creative partner.'],
      'market-application-vendor':['Vendor application sent','Thanks for sharing what you make! I’ll review your application. Please wait for confirmation before planning your booth.'],
      'market-application-partner':['Partnership inquiry sent','Your partnership idea is in my inbox. Thanks for imagining something together with LoveJoy.'],
      'market-application-featured-artist':['Artist application sent','Thanks for sharing your work with me. I’ll review your submission before confirming a feature.'],
      'market-application-guest-tattoo':['Guest artist application sent','Your portfolio is in my inbox. I’ll review your work before confirming a guest spot.'],
      'market-application-workshop':['Workshop inquiry sent','Thanks for telling me about your plans for the space. I’ll check availability before confirming a date.'],
      gallery:['Gallery submission sent','Your photos made it to my inbox. I’ll review them before anything goes up in the gallery.']
    };
    const [title,message]=messages[kind]||['Inquiry sent',status.textContent];
    const dialog=document.createElement('dialog');
    dialog.className='lj-sent';
    dialog.setAttribute('aria-labelledby','lj-sent-title');
    dialog.setAttribute('aria-describedby','lj-sent-message');
    dialog.innerHTML='<header><h2 id="lj-sent-title"></h2><button type="button" aria-label="Close confirmation">×</button></header>'+
      '<p id="lj-sent-message"></p><button class="lj-gel" type="button" autofocus>Got it ♡</button>';
    dialog.querySelector('h2').textContent=title;
    dialog.querySelector('p').textContent=message;
    for(const button of dialog.querySelectorAll('button')) button.onclick=()=>dialog.close();
    dialog.onclose=()=>{
      dialog.remove();
      status.tabIndex=-1;
      status.focus({preventScroll:true});
    };
    document.body.append(dialog);
    dialog.showModal();
  }
  const started=Date.now();
  let last='',requestId;
  form.addEventListener('submit',async event=>{
    const deposit=!!pay && event.submitter===pay;
    if(event.submitter && event.submitter!==send && !deposit) return;
    event.preventDefault();event.stopImmediatePropagation();
    if(sending||processing||done||!form.reportValidity())return;
    if(form.matches('[data-booking-inquiry]') && !form.bookingPayload?.())return;
    if(kind==='gallery'&&!images.length){status.textContent='Choose a gallery photo first.';return;}
    if(featured&&!images.length){status.textContent='Please add artwork photos.';return;}
    if(guest&&!form.elements.portfolio.value.trim()&&images.length<4){
      status.textContent='Include your portfolio link or at least four recent tattoo photos.';return;
    }
    const fields={};
    for(const [key,value] of new FormData(form)){
      if(typeof value==='string')fields[key]=[fields[key],value.trim()].filter(Boolean).join(', ');
    }
    const route=deposit?'deposit':kind;
    if(deposit){
      if(pay.parentElement.hidden || !fields.requested || !pay.parentElement.querySelector('input').checked){
        status.textContent='Choose a time and check the rescheduling agreement first.';return;
      }
      if(!images.some(i=>i.role==='reference') || !images.some(i=>i.role==='placement')){
        status.textContent='Please add a reference and a placement photo.';return;
      }
      fields.deposit_terms='deposit-v1';
      delete fields.alternate;
    }
    const body=JSON.stringify({kind:route,fields,images});
    if(body.length>12000000){status.textContent='Too large for direct sending. Remove photos or use email.';return;}
    sending=true;lock();status.textContent='Sending…';
    try{
      if(body!==last){requestId=crypto.randomUUID();last=body;}
      const response=await fetch(studioEndpoint,{method:'POST',credentials:'omit',redirect:'follow',
        body:JSON.stringify({kind:route,fields,images,requestId,started}),signal:AbortSignal.timeout(60000)});
      const result=await response.json();
      if(!response.ok || result.ok!==true || result.requestId!==requestId){
        if(result.error==='busy'){status.textContent='That time is no longer open. Refresh availability and choose again.';return;}
        throw Error();
      }
      if(deposit){
        const url=new URL(result.checkout);
        const hosts=depositPreview?['sandbox.square.link','sandbox.squareup.com']:['square.link','squareup.com'];
        if(url.protocol!=='https:' || url.username || url.password || !hosts.includes(url.host))throw Error();
        status.textContent='Your time is on hold. Opening Square…';
        window.top.location.assign(url.href);
        done=true;
        return;
      }
      done=true;status.textContent=application?'Your application is with me ♡ Please wait for confirmation.':'I’ve got your note ♡ If you requested a date, please wait for my confirmation.';
    } catch {
      if(deposit){
        status.textContent='Checkout unconfirmed. If you’ve already paid, please contact Jessie before trying again.';
        return;
      }
      status.textContent='Delivery unconfirmed. Your details are still here. Check with Jessie before resending or use the email option and attach photos manually.';
    } finally {sending=false;lock();}
    if(done) showConfirmation();
  },true);
})();
