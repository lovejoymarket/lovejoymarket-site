(() => {
  const form=document.querySelector('[data-booking-inquiry], [data-event-inquiry], [data-vendor-form], [data-collaboration-form], [data-tattoo-party-form]');
  const context=document.querySelector('[data-studio-view]')?.dataset.studioView;
  const params=new URLSearchParams(location.search);
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Indiana/Indianapolis'}).format(new Date());
  const stamp=day=>new Date(day+'T12:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
  const monthUI='<div class="lj-nav"><button type="button" aria-label="Previous month">‹</button><strong aria-live="polite"></strong><button type="button" aria-label="Next month">›</button></div><div class="lj-grid"></div>';
  async function fetchAvailability(days){
    if(!studioEndpoint)throw Error('offline');
    const response=await fetch(studioEndpoint+'?t='+Date.now(),{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if(!response.ok||result.ok!==true)throw Error('offline');
    const open={};
    for(const h of [1,3,6]){
      if(Array.isArray(result.open?.[h])&&result.open[h].every(Number.isSafeInteger)){
        open[h]=new Set(result.open[h]);
      }else if(!result.open&&Array.isArray(result.busy)&&result.busy.every(b=>Array.isArray(b)&&b.length===2&&b.every(Number.isSafeInteger)&&b[0]<b[1])){
        open[h]=new Set(days.flatMap(d=>studio.starts(d,h,result.busy)));
      }else throw Error('offline');
    }
    return open;
  }
  const validDay=(d)=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  // One calendar per page. Keep booking controls inside their original form.
  function positionCalendar(calendar, label) {
    const main=document.querySelector('main');
    const intro=main.querySelector('.profile-banner,.holiday-feature,.asap-booking-hero,#gift');
    if (!calendar.closest('form')) {
      if (intro) intro.after(calendar);
      else main.prepend(calendar);
    }
    calendar.id='availability';
    calendar.tabIndex=-1;
    calendar.setAttribute('aria-label',label);
    const jump=document.createElement('a');
    jump.className='lj-calendar-jump';
    jump.href='#availability';
    jump.textContent=label+' ↓';
    jump.onclick=event=>{
      event.preventDefault(); // Certificate links keep their original fragment.
      calendar.focus({preventScroll:true});
      calendar.scrollIntoView({block:'start'});
    };
    main.before(jump);
    if(location.hash==='#availability')calendar.scrollIntoView();
  }
  function draw(root,m,describe,select){
    const grid=root.querySelector('.lj-grid');
    const start=new Date(m+'-01T00:00Z');
    root.querySelector('strong').textContent=start.toLocaleString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
    grid.replaceChildren();
    for(const letter of 'SMTWTFS'){
      const span=document.createElement('span');span.textContent=letter;grid.append(span);
    }
    for(let i=0;i<start.getUTCDay();i++)grid.append(document.createElement('span'));
    const count=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
    for(let n=1;n<=count;n++){
      const d=m+'-'+String(n).padStart(2,'0'),btn=document.createElement('button');
      const state=describe(d);
      btn.type='button';btn.disabled=!state;btn.dataset.day=d;
      btn.textContent=state==='full'?n+' ×':n;
      if(state==='full')btn.dataset.full='';
      btn.setAttribute('aria-label',stamp(d)+' '+(state==='full'?'booked, view unavailable times':state||'unavailable'));
      btn.onclick=()=>select(d);grid.append(btn);
    }
  }
  if(context && ['market','popup','party','private'].includes(context)){events(context);return;}
  if (!form && !context) return;
  if (form?.hasAttribute('data-certificate')) form.addEventListener('giftready',init);
  else document.addEventListener('DOMContentLoaded',init);

  async function events(mode){
    const party=mode==='party', proposal=party||mode==='private';
    const panel=document.createElement('section');
    panel.className='lj-calendar';
    panel.innerHTML=`<h2>${party?'Party requests':mode==='private'?'Private event requests':mode==='market'?'Market dates':'Pop-up dates'}</h2>
      <p role="status">Checking dates…</p>${monthUI}<ul></ul>
      <label hidden>Choose an event<select></select></label>`;
    panel.classList.add('lj-events');
    positionCalendar(panel, {market:'Market calendar',popup:'Pop-up calendar',party:'Request a party date',private:'Request an event date'}[mode]);
    const [prev,next]=panel.querySelectorAll('button');
    const note=panel.querySelector('p'),menu=panel.querySelector('select');
    const minimum=party?form?.elements.preferred_date.min||new Date(Date.parse(today())+30*86400000).toISOString().slice(0,10):today();
    let items=[],proposalOpen=null;
    const proposalDays=[];
    if(proposal)for(let t=Date.parse(minimum);t<=Date.parse(studio.last);t+=86400000)proposalDays.push(new Date(t).toISOString().slice(0,10));
    const proposalAvailable=(d,current=proposalOpen)=>!!current&&proposalDays.includes(d)&&studio.starts(d,1,[],Date.now()).some(t=>current[1].has(t));
    const proposalFields=proposal&&form?(party?['preferred_date','backup_date']:['date']).map(name=>{
      const input=form.elements[name], select=document.createElement('select');select.name=name;select.required=input.required;
      select.add(new Option(name==='preferred_date'?'Choose an available date':'No date selected',''));
      input.replaceWith(select);return select;
    }):[];
    function refreshProposalFields(){
      for(const field of proposalFields){
        const old=field.value;field.replaceChildren(new Option(field.required?'Choose an available date':'No date selected',''));
        for(const d of proposalDays)if(proposalAvailable(d))field.add(new Option(stamp(d),d));
        if(proposalAvailable(old))field.value=old;
      }
    }
    if(proposal&&form){
      const state=()=>proposalFields.map(f=>f.value).filter(Boolean);
      const status=()=>form.querySelector('[data-party-status],[data-event-status]')||note;
      const valid=current=>{
        const dates=state();
        return (!party||!!proposalFields[0].value)&&new Set(dates).size===dates.length&&dates.every(d=>proposalAvailable(d,current));
      };
      form.studioValidate=()=>{if(valid(proposalOpen))return true;status().textContent='Choose an available date and a different backup if needed.';return false;};
      form.studioRecheck=async()=>{
        if(!form.studioValidate())return false;
        if(!state().length)return true;
        try{const fresh=await fetchAvailability(proposalDays);if(!valid(fresh)){proposalOpen=fresh;refreshProposalFields();render();status().textContent='That date is no longer available. Choose another date.';return false;}proposalOpen=fresh;return true;}
        catch{proposalOpen=null;refreshProposalFields();render();status().textContent='Live dates could not be verified. Please try again.';return false;}
      };
    }
    if(proposal){
      try{proposalOpen=await fetchAvailability(proposalDays);}catch{proposalOpen=null;}
      refreshProposalFields();
    }
    if(!proposal){
      try{
        const response=await fetch('events.json',{cache:'no-store'});
        const data=await response.json();
        items=data.events.filter(e=>e.date>=today() && e.title && (!e.kind||e.kind===mode||e.kind==='both')).sort((a,b)=>a.date.localeCompare(b.date));
      }catch{note.textContent='Event dates could not be loaded. Please inquire directly.';return;}
    }
    if(party && form){
      const {preferred_date,backup_date}=form.elements;
      const distinct=()=>backup_date.setCustomValidity(backup_date.value && backup_date.value===preferred_date.value?'Choose a different backup date.':'');
      for(const date of [preferred_date,backup_date])date.addEventListener('input',distinct);
    }
    const matches=d=>items.filter(e=>e.date===d);
    function apply(d,i=0){
      const item=matches(d)[i];
      if((proposal&&!proposalAvailable(d))||(!proposal&&!item))return;
      if(!form){
        const dest=party?'tattoo-party-inquiry':mode==='market'?'market-application-vendor':'events-collaborate';
        location.href=dest+'.html?day='+d+'&event='+i;
        return;
      }
      const el=form.elements;
      const value=[stamp(d),item?.time,item?.title].filter(Boolean).join(' · ');
      let field;
      if(party)field=el.preferred_date;
      else if(mode==='private')field=el.date;
      else if(el.event_timing){
        const check=form.querySelector('[name=collaboration_type][value=event]');
        if(!check.checked)check.click();
        field=el.event_timing;
        if(!el.event_name.value || el.event_name.value===el.event_name.dataset.last)el.event_name.value=item.title;
        el.event_name.dataset.last=item.title;
      }else field=el.notes;
      if(!field)return;
      if(field===el.notes){
        const rest=field.value.replace(/^Event: .*\n?/,'');
        field.value='Event: '+value+'\n'+rest;
      }else field.value=proposal?d:field.type==='date'?d:value;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.focus();
    }
    function pick(d){
      menu.parentNode.hidden=proposal;
      menu.replaceChildren(new Option('Choose a listing',''));
      matches(d).forEach((e,i)=>menu.add(new Option([e.time,e.title].filter(Boolean).join(' · '),i)));
      menu.onchange=()=>{if(menu.value)apply(d,+menu.value);};
      if(proposal)apply(d);
      else if(matches(d).length===1){menu.selectedIndex=1;apply(d);}
      else menu.focus();
    }
    const initial=items[0]?.date||minimum;
    let m=initial.slice(0,7);
    function render(){
      const list=panel.querySelector('ul');
      list.replaceChildren();menu.parentNode.hidden=true;
      const visible=items.filter(e=>e.date.startsWith(m));
      note.textContent=proposal?(proposalOpen?'Choose an open date ♡ Event duration still requires confirmation.':'Live dates unavailable. Please refresh this page before requesting a date.'):visible.length?'See a date you like? Tap it to ask me about it ♡':'No confirmed dates this month.';
      for(const e of visible){
        const li=document.createElement('li');
        li.textContent=[stamp(e.date),e.time,e.title,e.description].filter(Boolean).join(' · ');
        if(e.url && /^(https:\/\/|[\w-]+\.html)/.test(e.url)){
          const link=document.createElement('a');link.href=e.url;link.textContent=e.linkLabel||'Details';li.append(' ',link);
        }
        list.append(li);
      }
      prev.disabled=m<=minimum.slice(0,7);
      draw(panel,m,d=>proposal?(proposalAvailable(d)?'propose':''):matches(d).length?'event':'',pick);
      if(proposal)next.disabled=m>=studio.last.slice(0,7);
    }
    function move(delta){
      const date=new Date(m+'-01T00:00Z');date.setUTCMonth(date.getUTCMonth()+delta);
      m=date.toISOString().slice(0,7);render();
    }
    prev.onclick=()=>move(-1);next.onclick=()=>move(1);
    render();
    const day=params.get('day');
    if(form&&/^\d{4}-\d\d-\d\d$/.test(day)&&day>=minimum){
      if(proposal&&proposalAvailable(day))apply(day);
      else if(matches(day).length){
        m=day.slice(0,7);render();
        const i=+params.get('event');
        if(matches(day)[i]){
          menu.parentNode.hidden=false;
          menu.replaceChildren(...matches(day).map((e,n)=>new Option([e.time,e.title].filter(Boolean).join(' · '),n)));
          menu.value=i;menu.onchange=()=>apply(day,+menu.value);apply(day,i);
        }
      }
    }
  }

  function init(){
    const promo=(form?.dataset.id || context==='gift') && Date.now()<studio.credit;
    const last=promo?studio.promoLast:studio.last;
    if(today()>last)return;
    const outside=!form;
    const host=document.createElement('section');
    if(outside){
      host.className='lj-calendar';
      host.innerHTML='<label>Session length<select name="session"><option value="1hour">1 hour</option><option value="3hour">3 hours</option><option value="fullday">6 hours</option></select></label><input type="hidden" name="availability"><div data-booking-summary></div>';

      host.querySelector('[name=session]').value=studio.hours[context]?context:'1hour';
    }
    const target=form||host;
    const field=name=>target.querySelector('[name='+name+']');
    const session=field('session'), preference=field('availability');
    const panel=document.createElement('section');
    panel.className=outside?'lj-inner':'lj-calendar';

    target.querySelector('[data-booking-summary]').after(panel);
    panel.innerHTML=`
      <h2>Studio availability</h2>
      <p>Eastern time · Includes a 20-minute consultation.<br>Appointments require confirmation.</p>
      <p role="status"></p>
      <button type="button" data-refresh>Refresh availability</button>
      <div data-month hidden>
        <label>Appointment date <select data-studio-date aria-label="Appointment date"><option value="">Choose an open date</option></select></label>
        <p class="lj-key">
          <span>Open</span><span>Limited</span><span>Unavailable</span>
        </p>
        ${monthUI}
        <section class="lj-windows" hidden>
          <h3></h3>
          <div role="group" aria-label="Appointment starts in Eastern time"></div>
        </section>
        <div data-picks hidden>
          <label>Requested start<select name="requested"></select></label>
          <label>Backup, optional<select name="alternate"></select></label>
          <button type="button" data-clear>Choose another date</button>
        </div>
      </div>`;
    const calendar=outside?host:panel;
    calendar.classList.add('lj-studio');
    if (!outside) {
      const contact=session.closest('.tattoo-form-grid');
      contact.before(panel);
      panel.querySelector('h2').after(session.closest('label'));
    } else {
      host.prepend(panel.querySelector('h2'));
    }
    positionCalendar(calendar, promo?'Certificate appointment calendar':'Tattoo appointment calendar');
    const q=s=>panel.querySelector(s);
    const month=q('[data-month]'), picks=q('[data-picks]'), grid=q('.lj-grid'), dateMenu=q('[data-studio-date]');
    const primary=q('[name=requested]'), backup=q('[name=alternate]');
    const refresh=q('[data-refresh]'), message=q('[role=status]');
    const [prev,next]=panel.querySelectorAll('.lj-nav button');
    const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Indiana/Indianapolis',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true});
    const label=t=>fmt.format(Number(t));
    const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Indiana/Indianapolis'});
    const iso=t=>dateFormat.format(new Date(t));
    const days=[];
    for(let t=Date.parse(studio.first);t<=Date.parse(last);t+=86400000)
      days.push(new Date(t).toISOString().slice(0,10));
    const months=[...new Set(days.map(d=>d.slice(0,7)))];
    let index=Math.max(0,months.indexOf(iso(Date.now()).slice(0,7)));
    let selected=params.get('day')||'', availability=null, expiry, slots, taken;
    if(days.includes(selected))index=months.indexOf(selected.slice(0,7));else selected='';
    function sync(){
      if(context==='gift'){
        const field=document.querySelector('[data-holiday-form]').elements.availability;
        field.readOnly=true;field.required=false;field.value=selected&&primary.value?label(primary.value)+' ET'+(backup.value?' / Backup: '+label(backup.value)+' ET':''):'';
        field.placeholder='Choose an available date and start in the calendar';
      }
      preference.readOnly=true;
      preference.required=false;
      preference.disabled=false;
      preference.value=selected&&primary.value ? label(primary.value)+' ET'+(backup.value?' / Backup: '+label(backup.value)+' ET':'') : '';
      if(form)preference.closest('label').hidden=true;
      primary.required=!!selected;
      primary.disabled=backup.disabled=!selected;
    }
    const windows=q('.lj-windows');
    const clock=new Intl.DateTimeFormat('en-US',{timeZone:'America/Indiana/Indianapolis',hour:'numeric',minute:'2-digit'});
    function showWindows(day,view=windows){
      const group=view.querySelector('div');
      group.replaceChildren();
      view.hidden=!day;
      if(!day)return;
      view.querySelector('h3').textContent=stamp(day)+' · Eastern time';
      const duration=((studio.hours[session.value]||1)*60+studio.consult)*60000;
      // A ruled start-time scale. Group consecutive unavailable starts without
      // inferring actual event boundaries from the public availability feed.
      const starts=[...slots[day],...taken[day]].sort((a,b)=>a-b);
      let closed;
      starts.forEach((t,i)=>{
        const tick=document.createElement('time');
        tick.dateTime=new Date(t).toISOString();
        tick.textContent=clock.format(t);
        tick.style.gridRow=i+1;
        group.append(tick);
        if(!slots[day].includes(t)){
          if(!closed){
            closed=document.createElement('div');
            closed.className='lj-unavailable';
            closed.textContent='Unavailable';
            closed.style.gridRowStart=i+1;
            group.append(closed);
          }
          closed.style.gridRowEnd=i+2;
          tick.setAttribute('aria-label',clock.format(t)+' unavailable');
          return;
        }
        closed=null;
        const button=document.createElement('button');
        button.type='button';
        button.style.gridRow=i+1;
        button.dataset.start=t;
        button.dataset.end=clock.format(t+duration);
        button.setAttribute('aria-label',clock.format(t)+' to '+button.dataset.end+' available');
        button.textContent='Open';
        button.onclick=()=>{
          primary.value=t;
          primary.dispatchEvent(new Event('change',{bubbles:true}));
        };
        group.append(button);
      });
    }
    // Preserve the original form, upload previews, validation and policy listeners.
    const giftHelp=context==='gift'?document.querySelector('[data-holiday-form]'):null;
    const embedded=form && window.frameElement?.closest('.lj-appointment') && params.get('view')==='appointment';
    let dialog, frame, pending;
    const restore=[];
    function moveIntoDialog(node){
      const marker=document.createComment('inquiry position');
      node.before(marker);
      restore.push(()=>marker.replaceWith(node));
      dialog.append(node);
    }
    // Full dates are informational only. Leave any existing inquiry untouched.
    function viewFullDay(day){
      const modal=document.createElement('dialog');
      modal.className='lj-appointment lj-full-day';
      modal.setAttribute('aria-label','No openings on '+stamp(day));
      modal.innerHTML='<header><strong>No openings for this session</strong><button type="button" aria-label="Close">×</button></header>';
      const view=windows.cloneNode(true);
      showWindows(day,view);
      modal.append(view);
      modal.querySelector('button').onclick=()=>modal.close();
      modal.onclose=()=>modal.remove();
      document.querySelector('main').append(modal);
      modal.showModal();
    }
    function openAppointment(day){
      if(embedded || dialog?.open)return;
      if(!dialog){
        dialog=document.createElement('dialog');
        dialog.className='lj-appointment';
        dialog.innerHTML='<header><strong></strong><button type="button" aria-label="Close inquiry">×</button></header>';
        dialog.querySelector('button').onclick=()=>dialog.close();
        document.querySelector('main').append(dialog);
        dialog.onclose=()=>{
          restore.splice(0).forEach(putBack=>putBack());
          grid.querySelector('[data-day="'+pending.day+'"]')?.focus({preventScroll:true});
        };
      }
      pending={day,session:session.value};
      const title=(giftHelp?'Certificate help':form?.dataset.id?'Certificate inquiry':'Tattoo inquiry')+' · '+stamp(day);
      dialog.setAttribute('aria-label',title);
      dialog.querySelector('strong').textContent=title;
      if(form || giftHelp){
        if(giftHelp)moveIntoDialog(host);
        moveIntoDialog(form||giftHelp);
      }else if(!frame){
        // Other studio pages use the same booking page, kept alive across date changes.
        frame=document.createElement('iframe');
        frame.title='Tattoo appointment request';
        frame.src='tattoo-inquiry.html?view=appointment&session='+session.value+'&day='+day;
        frame.onload=()=>{
          if(!dialog.open)return;
          if(frame.contentDocument?.querySelector('.lj-appointment-body'))sendDate();
          else location.href='tattoo-inquiry.html?session='+pending.session+'&day='+pending.day+'#availability';
        };
        dialog.append(frame);
      }else sendDate();
      dialog.showModal();
      dialog.scrollTop=0;
    }
    function sendDate(){
      frame.contentDocument?.dispatchEvent(new CustomEvent('studio-date',{detail:pending}));
    }
    if(embedded){
      document.body.classList.add('lj-embedded');
      const container=document.createElement('main');
      container.className='lj-appointment-body module-body';
      document.body.append(container);
      container.append(form);
      document.addEventListener('studio-date',event=>{
        const {day,session:key}=event.detail;
        if(!days.includes(day)||(!studio.hours[key]&&key!=='unsure'))return;
        index=months.indexOf(day.slice(0,7));
        if(session.value!==key){
          session.value=key;
          session.dispatchEvent(new Event('change',{bubbles:true}));
        }
        if(availability){
          choose(slots[day]?.length?day:'',selected===day);
        }else selected=day;
        window.scrollTo({top:0,behavior:'instant'});
      });
    }
    function choose(day,keep=false){
      if(selected && !day){
        if(context==='gift')document.querySelector('[data-holiday-form]').elements.availability.value='';
        if(preference.readOnly)preference.value='';
      }
      selected=day;
      dateMenu.value=day;
      calendar.classList.toggle('lj-has-day',!!day);
      const activeDialog=embedded?window.frameElement?.closest('dialog'):dialog;
      if(activeDialog?.open){
        const heading=activeDialog.querySelector('strong');
        heading.textContent=heading.textContent.split(' · ')[0]+(day?' · '+stamp(day):'');
        activeDialog.setAttribute('aria-label',heading.textContent);
      }
      picks.hidden=!day;
      showWindows(day);
      const old=primary.value, alt=backup.value;
      primary.replaceChildren(new Option(day?'Choose a time · '+stamp(day):'Choose a date',''));
      for(const t of slots?.[day]||[]) primary.add(new Option(label(t),t));
      if(keep && slots[day]?.includes(+old)) primary.value=old;
      alternatives(keep?alt:'');
      for(const button of grid.querySelectorAll('button')) button.setAttribute('aria-pressed',button.dataset.day===day);
    }
    function alternatives(old){
      for(const button of windows.querySelectorAll('button:enabled')){
        const active=button.dataset.start===primary.value;
        button.setAttribute('aria-pressed',active);
        button.textContent=active?'♡ Until '+button.dataset.end:'Open';
      }
      backup.replaceChildren(new Option('No backup',''));
      if(primary.value) for(const t of Object.values(slots).flat()){
        if(t!==+primary.value) backup.add(new Option(label(t),t));
      }
      if([...backup.options].some(o=>o.value===old)) backup.value=old;
      sync();
      backup.disabled=!primary.value;
    }
    function render(){
      const h=studio.hours[session.value]||1;
      month.hidden=false;
      prev.disabled=!index; next.disabled=index===months.length-1;

      q('[data-month] p').hidden=!availability||!h;
      slots={};
      if(!availability || !h){
        dateMenu.replaceChildren(new Option('Live dates unavailable',''));dateMenu.disabled=true;
        draw(panel,months[index],()=>false,()=>{});
        choose('');
        message.textContent='Live times are unavailable. Refresh the calendar before selecting a date.';
        return;
      }
      message.textContent=session.value==='unsure'||!studio.hours[session.value]?'Not sure yet? Choose a provisional one-hour start. I’ll confirm the session length with you. ♡':'Pick a day to see times ♡';
      taken={};
      const now=Date.now();
      for(const d of days){
        const usual=studio.starts(d,h,[],now);
        slots[d]=usual.filter(t=>availability[h].has(t));
        taken[d]=usual.filter(t=>!availability[h].has(t));
      }
      dateMenu.replaceChildren(new Option('Choose an open date',''));
      dateMenu.disabled=false;
      for(const d of days.filter(d=>d>=today())){
        const option=new Option(stamp(d)+(slots[d]?.length?'':' · Unavailable'),d);
        option.disabled=!slots[d]?.length;
        dateMenu.add(option);
      }
      function pickDay(d,open=true){
        if(!slots[d]?.length){viewFullDay(d);return;}
        if(context==='gift'){
          choose(d,selected===d);if(open)openAppointment(d);
          const inquiry=document.querySelector('[data-holiday-form]');
          inquiry.elements.session.selectedIndex=['1hour','3hour','fullday'].indexOf(session.value)+1;
          return;
        }
        if(outside){openAppointment(d);return;}
        choose(d,selected===d);if(open)openAppointment(d);
      }
      draw(panel,months[index],d=>slots[d]?.length?(taken[d].length?'partial':'open'):taken[d]?.length?'full':'',d=>pickDay(d));
      dateMenu.onchange=()=>{
        const day=dateMenu.value;
        if(!slots[day]?.length){choose('');return;}
        index=months.indexOf(day.slice(0,7));selected=day;render();
        if(outside&&context!=='gift')openAppointment(day);
        else if(context==='gift')openAppointment(day);
      };
      choose(slots[selected]?.length?selected:'',true);
    }
    let arrival=!!selected && location.hash==='#availability';
    async function load(){
      clearTimeout(expiry);
      refresh.disabled=true;
      message.textContent='Checking the studio calendar…';
      try {
        availability=await fetchAvailability(days);
        expiry=setTimeout(()=>{
          if(document.hidden){
            document.addEventListener('visibilitychange',load,{once:true});
          }else load();
        },120000);
      } catch {
        availability=null;
        message.textContent='Live times are unavailable. Please refresh before choosing an appointment.';
      } finally {
        refresh.hidden=!studioEndpoint;refresh.disabled=false;render();
        if(arrival && selected && !embedded)openAppointment(selected);
        arrival=false;
      }
    }
    const requestForm=form||giftHelp;
    if(requestForm){
      const bookingStatus=()=>requestForm.querySelector('[data-booking-status],[data-holiday-status]')||message;
      function validateSelection(current,notify=true){
        const h=studio.hours[session.value]||1;
        const picked=[primary.value,backup.value].filter(Boolean).map(Number);
        const okay=!!current&&!!primary.value&&!!selected&&new Set(picked).size===picked.length&&picked.every(t=>
          Number.isSafeInteger(t)&&days.includes(iso(t))&&current[h].has(t)&&studio.starts(iso(t),h,[],Date.now()).includes(t));
        if(!okay&&notify){bookingStatus().textContent='Choose an available date and start time in the studio calendar before sending.';refresh.focus();}
        return okay;
      }
      requestForm.studioValidate=()=>validateSelection(availability);
      requestForm.studioRecheck=async()=>{
        if(!validateSelection(availability))return false;
        try{
          const current=await fetchAvailability(days);
          if(!validateSelection(current)){availability=current;render();bookingStatus().textContent='That time is no longer available. Please choose another opening.';return false;}
          availability=current;sync();return true;
        }catch{availability=null;render();bookingStatus().textContent='Live availability could not be verified. Please refresh and try again.';return false;}
      };
      // Ensure direct and email paths cannot bypass the calendar with typed dates.
      requestForm.studioFields=fields=>{
        if(!validateSelection(availability))return false;
        // The old Apps Script accepts unknown-length inquiries only without a
        // regular requested start. Preserve the selected time in a companion field
        // while keeping the original human-readable availability and session.
        if(requestForm.matches('[data-holiday-form]')||session.value==='unsure'){
          fields.provisional_requested=primary.value;
          if(backup.value)fields.provisional_alternate=backup.value;
          delete fields.requested;delete fields.alternate;
        }
        fields.availability=preference.value;
        return true;
      };
      // Initial calendar load also clears any free-text date restored from a draft.
      preference.readOnly=true;preference.required=false;
      if(form)preference.closest('label').hidden=true;
      if(giftHelp){giftHelp.elements.availability.readOnly=true;giftHelp.elements.availability.placeholder='Choose a start from the calendar';}
    }
    prev.onclick=()=>{index--;render();};next.onclick=()=>{index++;render();};
    primary.onchange=()=>alternatives(backup.value);backup.onchange=sync;
    session.addEventListener('change',render);
    target.addEventListener('reset',()=>setTimeout(()=>{choose('');render();},0));
    refresh.onclick=load;q('[data-clear]').onclick=()=>choose('');
    if(giftHelp){
      giftHelp.elements.session.addEventListener('change',()=>{
        session.value=['1hour','1hour','3hour','fullday'][giftHelp.elements.session.selectedIndex];
        render();
      });
      session.addEventListener('change',()=>{
        giftHelp.elements.session.selectedIndex=['1hour','3hour','fullday'].indexOf(session.value)+1;
      });
    }
    if(context==='gift'){
      document.querySelectorAll('[data-holiday-buy]').forEach(b=>{
        b.closest('article').querySelector('button')?.addEventListener('click',()=>{
          session.value={1:'1hour',3:'3hour',6:'fullday'}[b.dataset.holidayBuy];render();
        });
      });
    }
    if(outside && context!=='gift'){
      const link=document.createElement('a');
      link.href='tattoo-inquiry.html';
      link.textContent='Ask about another date ♡';
      panel.append(link);
    }
    load();
  }
})();
