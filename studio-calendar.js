(() => {
  const form=document.querySelector('[data-booking-inquiry], [data-event-inquiry], [data-vendor-form], [data-collaboration-form], [data-tattoo-party-form]');
  const context=document.querySelector('[data-studio-view]')?.dataset.studioView;
  const params=new URLSearchParams(location.search);
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Indiana/Indianapolis'}).format(new Date());
  const monthUI='<div class="lj-nav"><button type="button" aria-label="Previous month">‹</button><strong aria-live="polite"></strong><button type="button" aria-label="Next month">›</button></div><div class="lj-grid"></div>';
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
      btn.textContent=n+(state==='partial'?' ◐':state?' ♡':' ×');
      btn.setAttribute('aria-label',d+' '+(state||'unavailable'));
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
    panel.innerHTML=`<h2>✦ ${party?'Party requests':mode==='private'?'Private event requests':mode==='market'?'Market dates':'Pop-up dates'}</h2>
      <p role="status">Checking dates…</p>${monthUI}<ul></ul>
      <label hidden>Choose an event<select></select></label>`;
    if(form)form.before(panel);else document.querySelector('main').append(panel);
    const [prev,next]=panel.querySelectorAll('button');
    const note=panel.querySelector('p'),menu=panel.querySelector('select');
    const minimum=party?form?.elements.preferred_date.min||new Date(Date.parse(today())+30*86400000).toISOString().slice(0,10):today();
    let items=[];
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
      if(!proposal&&!item)return;
      if(!form){
        const dest=party?'tattoo-party-inquiry':mode==='market'?'market-application-vendor':'events-collaborate';
        location.href=dest+'.html?day='+d+'&event='+i;
        return;
      }
      const el=form.elements;
      const value=[d,item?.time,item?.title].filter(Boolean).join(' · ');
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
      }else field.value=value;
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
      note.textContent=proposal?'Pick a proposed date ♡ Availability requires confirmation.':visible.length?'♡ Select a listed date to inquire.':'No confirmed dates this month.';
      for(const e of visible){
        const li=document.createElement('li');
        li.textContent=[e.date,e.time,e.title,e.description].filter(Boolean).join(' · ');
        if(e.url && /^(https:\/\/|[\w-]+\.html)/.test(e.url)){
          const link=document.createElement('a');link.href=e.url;link.textContent=e.linkLabel||'Details';li.append(' ',link);
        }
        list.append(li);
      }
      prev.disabled=m<=minimum.slice(0,7);
      draw(panel,m,d=>proposal?(d>=minimum?'propose':''):matches(d).length?'event':'',pick);
    }
    function move(delta){
      const date=new Date(m+'-01T00:00Z');date.setUTCMonth(date.getUTCMonth()+delta);
      m=date.toISOString().slice(0,7);render();
    }
    prev.onclick=()=>move(-1);next.onclick=()=>move(1);
    render();
    const day=params.get('day');
    if(form&&/^\d{4}-\d\d-\d\d$/.test(day)&&day>=minimum){
      if(proposal)apply(day);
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
      document.querySelector('main').append(host);
      host.querySelector('[name=session]').value=studio.hours[context]?context:'1hour';
    }
    const target=form||host;
    const field=name=>target.querySelector('[name='+name+']');
    const session=field('session'), preference=field('availability');
    const panel=document.createElement('section');
    panel.className=outside?'lj-inner':'lj-calendar';
    panel.id='availability';
    target.querySelector('[data-booking-summary]').after(panel);
    const stamp=day=>new Date(day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'});
    const hour=h=>h===12?'noon':(h%12||12)+(h<12?' am':' pm');
    panel.innerHTML=`
      <h2>✦ Studio availability</h2>
      <p>${stamp(studio.first)} – ${stamp(last)} · Eastern appointment starts, by confirmation only. These are not walk-in hours.</p>
      <p>1 &amp; 3 hours · Mon–Fri ${studio.weekday.map(hour).join('–')} · Weekends ${studio.weekend.map(hour).join('–')}, every half hour. 6 hours · Weekends ${studio.long.map(hour).join(' or ')}. Allow ${studio.consult} extra minutes for consultation.</p>
      <p role="status"></p>
      <button type="button" data-refresh>Refresh availability</button>
      <div data-month hidden>
        <p>♡ Open · ◐ Partly booked · × Unavailable</p>
        ${monthUI}
        <details><summary>Busy times this month</summary><ul></ul></details>
        <div data-picks hidden>
          <label>Requested start<select name="requested"></select></label>
          <label>Backup, optional<select name="alternate"></select></label>
          <button type="button" data-clear>Use preferred dates instead</button>
        </div>
      </div>`;
    const q=s=>panel.querySelector(s);
    const month=q('[data-month]'), picks=q('[data-picks]'), grid=q('.lj-grid');
    const primary=q('[name=requested]'), backup=q('[name=alternate]');
    const refresh=q('[data-refresh]'), message=q('[role=status]');
    const [prev,next]=panel.querySelectorAll('.lj-nav button');
    const fmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/Indiana/Indianapolis',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    const label=t=>fmt.format(Number(t));
    const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Indiana/Indianapolis'});
    const iso=t=>dateFormat.format(new Date(t));
    const days=[];
    for(let t=Date.parse(studio.first);t<=Date.parse(last);t+=86400000)
      days.push(new Date(t).toISOString().slice(0,10));
    const months=[...new Set(days.map(d=>d.slice(0,7)))];
    let index=Math.max(0,months.indexOf(iso(Date.now()).slice(0,7)));
    let selected=params.get('day')||'', busy=null, expiry, slots;
    if(days.includes(selected))index=months.indexOf(selected.slice(0,7));else selected='';
    function sync(){
      if(context==='gift' && selected){
        document.querySelector('[data-holiday-form]').elements.availability.value=primary.value?label(primary.value)+' ET'+(backup.value?' / Backup: '+label(backup.value)+' ET':''):selected+' ET';
      }
      preference.readOnly=!!selected;
      if(selected) preference.value=primary.value ? label(primary.value)+' ET'+(backup.value?' / Backup: '+label(backup.value)+' ET':'') : '';
      if(form)preference.closest('label').hidden=!!selected;
      primary.required=!!selected;
      primary.disabled=backup.disabled=!selected;
    }
    function choose(day,keep=false){
      if(selected && !day){
        if(context==='gift')document.querySelector('[data-holiday-form]').elements.availability.value='';
        if(preference.readOnly)preference.value='';
      }
      selected=day;
      picks.hidden=!day;
      const old=primary.value, alt=backup.value;
      primary.replaceChildren(new Option(day?'Choose a time · '+day:'Choose a date',''));
      for(const t of slots?.[day]||[]) primary.add(new Option(label(t),t));
      if(keep && slots[day]?.includes(+old)) primary.value=old;
      alternatives(keep?alt:'');
      for(const button of grid.querySelectorAll('button')) button.setAttribute('aria-pressed',button.dataset.day===day);
    }
    function alternatives(old){
      backup.replaceChildren(new Option('No backup',''));
      if(primary.value) for(const t of Object.values(slots).flat()){
        if(t!==+primary.value) backup.add(new Option(label(t),t));
      }
      if([...backup.options].some(o=>o.value===old)) backup.value=old;
      sync();
      backup.disabled=!primary.value;
    }
    function render(){
      const h=studio.hours[session.value];
      month.hidden=false;
      prev.disabled=!index; next.disabled=index===months.length-1;
      q('details').hidden=!busy||!h;
      q('[data-month] p').hidden=!busy||!h;
      slots={};
      if(!busy || !h){
        draw(panel,months[index],()=>false,()=>{});
        choose('');
        if(busy) message.textContent='Choose a session length above to see openings, or describe your availability below.';
        return;
      }
      message.textContent='Pick a date to start your inquiry.';
      for(const d of days) slots[d]=studio.starts(d,h,busy);
      const m=months[index];
      const blocks=busy.filter(([a,b])=>iso(a).slice(0,7)<=m && iso(b-1).slice(0,7)>=m);
      const list=q('ul');list.replaceChildren();
      for(const [a,b] of blocks){
        const item=document.createElement('li');item.textContent=label(a)+' – '+label(b);list.append(item);
      }
      if(!blocks.length) list.textContent='No blocks in this booking window.';
      draw(panel,m,d=>slots[d]?.length?(blocks.some(([a,b])=>iso(a)<=d && iso(b-1)>=d)?'partial':'open'):'',d=>{
        if(context==='gift'){
          choose(d);primary.focus();
          const inquiry=document.querySelector('[data-holiday-form]');
          inquiry.elements.availability.value=d+' ET';
          inquiry.elements.session.selectedIndex=['1hour','3hour','fullday'].indexOf(session.value)+1;
          return;
        }
        if(outside){location.href='tattoo-inquiry.html?session='+session.value+'&day='+d+'#availability';return;}
        choose(d);primary.focus();
      });
      choose(slots[selected]?.length?selected:'',true);
    }
    async function load(){
      clearTimeout(expiry);
      refresh.disabled=true;
      message.textContent='Checking the studio calendar…';
      try {
        if(!studioEndpoint) throw Error();
        const response=await fetch(studioEndpoint+'?t='+Date.now(),{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
        const result=await response.json();
        if(!response.ok || result.ok!==true || !Array.isArray(result.busy) ||
          !result.busy.every(b=>Array.isArray(b)&&b.length===2&&b.every(Number.isSafeInteger)&&b[0]<b[1])) throw Error();
        busy=result.busy;
        expiry=setTimeout(()=>{
          if(document.hidden){
            document.addEventListener('visibilitychange',load,{once:true});
          }else load();
        },120000);
      } catch {
        busy=null;
        message.textContent='Live times are unavailable. Send your preferred dates and I’ll check them personally.';
      } finally {
        refresh.hidden=!studioEndpoint;refresh.disabled=false;render();
      }
    }
    prev.onclick=()=>{index--;render();};next.onclick=()=>{index++;render();};
    primary.onchange=()=>alternatives(backup.value);backup.onchange=sync;
    session.addEventListener('change',render);
    target.addEventListener('reset',()=>setTimeout(()=>{choose('');render();},0));
    refresh.onclick=load;q('[data-clear]').onclick=()=>choose('');
    if(context==='gift') {
      const inquiry=document.querySelector('[data-holiday-form]');
      inquiry.closest('section').before(host);
      const jump=document.createElement('a');jump.href='#inquiry';jump.textContent='Continue to certificate help ♡';
      picks.append(jump);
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
