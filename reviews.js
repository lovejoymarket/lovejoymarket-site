(() => {
  const form=document.querySelector('#lovejoy-review-form');
  if(!form)return;
  const status=form.querySelector('[data-review-status]'), button=form.querySelector('button[type=submit]'), wall=document.querySelector('[data-review-wall]');
  let ready=false,sending=false,started=Date.now(),last='',requestId='';
  const message=(s)=>{const p=document.createElement('p');p.textContent=s;wall.replaceChildren(p);};
  const visit=form.querySelector('#visit-month');
  const now=new Date();
  const latest=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  if(visit){
    visit.max=latest;
    visit.addEventListener('input',()=>visit.setCustomValidity(''));
  }
  // Keep visit metadata in the existing moderated public review column.
  const datedReview=/^Visit · ([A-Z][a-z]+ [0-9]{4})\n\n/;
  async function load(){
    try{
      if(!studioEndpoint)throw Error();
      const res=await fetch(studioEndpoint+'?action=reviews',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});
      const data=await res.json();
      if(!res.ok||data.ok!==true||!Array.isArray(data.reviews))throw Error();
      ready=true;button.disabled=sending;status.textContent='';
      wall.replaceChildren();
      if(!data.reviews.length){message('No guestbook entries yet. Leave the first one ♡');return;}
      for(const item of data.reviews){
        if(!item||typeof item.displayName!=='string'||typeof item.review!=='string'||!Number.isInteger(item.rating)||item.rating<1||item.rating>5)continue;
        const article=document.createElement('article');article.className='lj-review-entry';
        const name=document.createElement('h4');name.textContent=item.displayName+' · '+item.experience;
        const stars=document.createElement('div');stars.className='lj-review-stars';stars.textContent='★'.repeat(item.rating)+'☆'.repeat(5-item.rating);stars.setAttribute('aria-label',item.rating+' out of 5 stars');
        const date=datedReview.exec(item.review);
        if(date)name.textContent+=' · '+date[1];
        const review=document.createElement('p');review.textContent=item.review.replace(datedReview,'');
        article.append(name,stars,review);wall.append(article);
      }
      if(!wall.children.length)message('No guestbook entries yet.');
    }catch{ready=false;button.disabled=true;status.textContent='The guestbook is not accepting submissions right now.';message('Guestbook temporarily unavailable.');}
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!ready||sending||!form.reportValidity())return;
    const fields=Object.fromEntries(new FormData(form));
    if(visit?.value){
      if(visit.value>latest || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(visit.value)){
        visit.setCustomValidity('Choose this month or an earlier month.');
        visit.reportValidity();return;
      }
      const [year,month]=visit.value.split('-').map(Number);
      const label=new Date(year,month-1,1).toLocaleDateString('en-US',{month:'long',year:'numeric'});
      const prefix='Visit · '+label+'\n\n';
      if(!fields.review.trim() || prefix.length+fields.review.trim().length>1200){
        status.textContent='Please write a review of 1 to '+(1200-prefix.length)+' characters with your visit date.';
        form.elements.review.focus();return;
      }
      fields.review=prefix+fields.review.trim();
    }
    const body=JSON.stringify(fields);
    if(body!==last){last=body;requestId=crypto.randomUUID();}
    sending=true;button.disabled=true;status.textContent='Sending your survey…';
    try{
      const res=await fetch(studioEndpoint,{method:'POST',credentials:'omit',redirect:'follow',body:JSON.stringify({kind:'guestbook-review',fields,requestId,started}),signal:AbortSignal.timeout(30000)});
      const data=await res.json();if(!res.ok||data.ok!==true||data.requestId!==requestId)throw Error();
      form.reset();last='';started=Date.now();status.textContent='Thanks for signing my guestbook ♡ Your review was received and is awaiting moderation.';
    }catch{status.textContent='Submission unconfirmed. Your answers are still here. Please try again later.';}
    finally{sending=false;button.disabled=!ready;}
  });
  load();
})();
