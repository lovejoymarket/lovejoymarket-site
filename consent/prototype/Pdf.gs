// Private helpers only. The staging template accepts printable ASCII and bounded pen paths.
function check_(ok) {
  if (!ok) throw new Error('Consent check failed');
}
function date_(s) {
  check_(typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
         new Date(s).toISOString().slice(0,10)===s);
  return s;
}
function stroke_(paths) {
  check_(Array.isArray(paths) && paths.length && paths.length<=64);
  let x=[],y=[];
  for(const path of paths) {
    check_(Array.isArray(path) && path.length>=2 && path.length<=2048);
    for(const point of path) {
      check_(Array.isArray(point) && point.length===2 && point.every(Number.isInteger));
      const [a,b]=point;
      check_(a>=0 && a<=900 && b>=0 && b<=240 && x.length<4096);
      x.push(a); y.push(b);
    }
  }
  check_(Math.max(...x)-Math.min(...x)>24 && Math.max(...y)-Math.min(...y)>6);
}
function validate_(d,day,today,guardianFixture) {
  check_(d && JSON.stringify(d).length<150000 && date_(d.dob)<date_(today) &&
         today<=date_(day) && d.appointment_date===day && date_(d.id_expiration)>=day);
  const age=t=>Number(t.slice(0,4))-Number(d.dob.slice(0,4))-(t.slice(5)<d.dob.slice(5));
  const minor=age(today)<18;
  check_(age(today)<=120 && (!minor || (guardianFixture===true && age(day)<18)));
  const active=['always','optional',minor?'minor':'adult'];
  if(Object.keys(d).some(k=>/^(med_|screen_)/.test(k)&&d[k]==='yes'))active.push('any yes');
  const rows=[],seen=new Set();
  for(const [key,f] of Object.entries(FIELDS_)) {
    const k=f.source||key;
    if(!active.includes(f.when)||seen.has(k)||f.type==='file'||k==='id_number')continue;
    seen.add(k);
    const v=d[k];
    if(f.type==='signature'){stroke_(v);continue;}
    if(f.type==='check')check_(v===true);
    else {
      check_(typeof v==='string' && v.length<=f.limit && (v.trim()||f.when==='optional'));
      check_(f.type==='textarea'?/^[ -~\n]*$/.test(v):/^[ -~]*$/.test(v));
      if(f.type==='radio')check_(['yes','no'].includes(v));
      if(f.type==='initials')check_(/^[A-Za-z]{1,4}$/.test(v));
      if(f.type==='tel')check_(/^[0-9 +().-]+$/.test(v)&&/^\d{7,16}$/.test(v.replace(/\D/g,'')));
      if(f.type==='email')check_(/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]+$/.test(v));
      if(f.type==='number')check_(/^[1-9]\d{0,2}$/.test(v));
      if(f.type==='date'&&['guardian_date','client_date'].includes(k))check_(v===today);
    }
    rows.push(k==='photo'?FIELDS_['photo_'+v].label:f.label.replace(/’/g,"'")+'   '+(v===true?'Agreed':v));
  }
  check_(Object.keys(d).every(k=>seen.has(k)) && +d.session_current<=+d.session_total);
  if(minor)check_(JSON.stringify(d.client_signature)!==JSON.stringify(d.guardian_signature));
  check_(d.printed_name.trim()===d.first.trim()+' '+d.last.trim());
  return rows;
}
function pdf_(d,day,today,ref,guardianFixture=false) {
  const rows=validate_(d,day,today,guardianFixture);
  check_(/^[a-z0-9-]{1,64}$/.test(ref));
  const pages=[];
  let y;
  function draw(s){pages[pages.length-1]+=s+'\n';}
  function line(s){
    check_(/^[ -~]*$/.test(s));
    draw('BT /F 10 Tf 44 '+y+' Td ('+s.replace(/[()\\]/g,'\\$&')+') Tj ET');
    y-=15;
  }
  function page(){
    pages.push(''); y=750;
    line('LoveJoy Market  /  SYNTHETIC ONLY  /  Pending review  /  '+pages.length);
    line('Reference '+ref+'   ID verification in person required'); y-=12;
  }
  page();
  for(const row of rows){
    for(let s of row.split('\n')){
      do {
        if(y<48)page();
        line(s.slice(0,85)); s=s.slice(85);
      }while(s);
    }
    y-=6;
  }
  if(y<365)page();
  function sign(label,paths){
    line(label);
    for(const path of paths)draw(path.map(([x,b],i)=>
      (44+x/3).toFixed(2)+' '+(y-b/3).toFixed(2)+(i?' l':' m')).join(' ')+' S');
    y-=104;
  }
  sign('Client signature',d.client_signature);
  if(d.guardian_signature)sign('Guardian signature',d.guardian_signature);
  line('Artist signature                                      Artist date');
  draw('44 '+(y-40)+' m 330 '+(y-40)+' l S 368 '+(y-40)+' m 555 '+(y-40)+' l S');
  const objects=['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(4+i*2)+' 0 R').join(' ')+'] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>'];
  pages.forEach((stream,i)=>objects.push(
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F 3 0 R >> >> /Contents '+(5+2*i)+' 0 R >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'));
  let out='%PDF-1.4\n',xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
  objects.forEach((obj,i)=>{
    xref+=String(out.length).padStart(10,'0')+' 00000 n \n';
    out+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';
  });
  return out+xref+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+out.length+'\n%%EOF\n';
}
