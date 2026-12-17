// Private helpers only. The staging template accepts bounded RGB pixels, names and pen paths.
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
  check_(d && JSON.stringify(d).length<12500000 && date_(d.dob)<date_(today) &&
         today<=date_(day) && d.appointment_date===day);
  const age=t=>Number(t.slice(0,4))-Number(d.dob.slice(0,4))-(t.slice(5)<d.dob.slice(5));
  const minor=age(today)<18;
  check_(age(today)<=120 && (!minor || (guardianFixture===true && age(day)<18)));
  const active=['always','optional',minor?'minor':'adult'];
  if(Object.keys(d).some(k=>/^(med_|screen_)/.test(k)&&d[k]==='yes'))active.push('any yes');
  const seen=new Set();
  for(const [key,f] of Object.entries(FIELDS_)) {
    const k=f.source||key;
    if(!active.includes(f.when)||seen.has(k))continue;
    seen.add(k);
    const v=d[k];
    if(f.type==='file'){photo_(v);continue;}
    if(f.type==='signature'){stroke_(v);continue;}
    if(f.type==='check')check_(v===true);
    else {
      check_(typeof v==='string' && v.length<=f.limit && (v.trim()||f.when==='optional'));
      check_(v===v.normalize('NFC') && [...v].every(c=>
        (c==='\n'&&f.type==='textarea') || (!/[\p{C}\p{M}]/u.test(c) && FONT_.glyphs[c])));
      if(f.type==='radio')check_(['yes','no'].includes(v));
      if(f.type==='initials')check_(/^\p{L}{1,4}$/u.test(v));
      if(f.type==='tel')check_(/^[0-9 +().-]+$/.test(v)&&/^\d{7,16}$/.test(v.replace(/\D/g,'')));
      if(f.type==='email')check_(/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]+$/.test(v));
      if(f.type==='number')check_(/^[1-9]\d{0,2}$/.test(v));
      if(f.type==='date'&&['guardian_date','client_date'].includes(k))check_(v===today);
    }
  }
  check_(Object.keys(d).every(k=>seen.has(k)) && +d.session_current<=+d.session_total);
  if(minor)check_(JSON.stringify(d.client_signature)!==JSON.stringify(d.guardian_signature));
  check_(d.printed_name.trim()===d.first.trim()+' '+d.last.trim());
  return minor;
}

// Never decode arbitrary image files or embed untrusted JPEG/PDF streams.
function photo_(p){
  check_(p && Object.keys(p).sort().join(',')==='height,hex,width' &&
    [p.width,p.height].every(n=>Number.isInteger(n)&&n>=320&&n<=1400) &&
    p.width*p.height<=1000000 && typeof p.hex==='string' &&
    p.hex.length===p.width*p.height*6 && !/[^0-9a-f]/.test(p.hex));
}
function stream_(data,extra=''){
  return '<< '+extra+' /Length '+data.length+' >>\nstream\n'+data+'\nendstream';
}
function hex4_(n){return n.toString(16).padStart(4,'0');}

// Embed the unmodified font only when needed. Map each used glyph back to Unicode.
function unicodeFont_(add,used){
  const file=add(stream_(FONT_.hex+'>','/Length1 '+FONT_.length+' /Filter [/ASCIIHexDecode /FlateDecode]'));
  const descriptor=add('<< /Type /FontDescriptor /FontName /LiberationSans /Flags 32 /FontBBox [-550 -350 1400 1100] /ItalicAngle 0 /Ascent 905 /Descent -212 /CapHeight 688 /StemV 80 /FontFile2 '+file+' >>');
  let widths='',map='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /LoveJoy def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n';
  const chars=Array.from(used);
  for(let i=0;i<chars.length;i+=80){
    const batch=chars.slice(i,i+80);
    map+=batch.length+' beginbfchar\n';
    for(const c of batch){
      const [gid,w]=FONT_.glyphs[c];
      widths+=gid+' ['+w+'] ';
      map+='<'+hex4_(gid)+'> <'+hex4_(c.charCodeAt(0))+'>\n';
    }
    map+='endbfchar\n';
  }
  const cmap=add(stream_(map+'endcmap\nCMapName currentdict /CMap defineresource pop\nend end'));
  const child=add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont /LiberationSans /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /CIDToGIDMap /Identity /FontDescriptor '+descriptor+' /W ['+widths+'] >>');
  return add('<< /Type /Font /Subtype /Type0 /BaseFont /LiberationSans /Encoding /Identity-H /DescendantFonts ['+child+'] /ToUnicode '+cmap+' >>');
}

function pdf_(d,day,today,ref,guardianFixture=false,artist=false,live=false){
  const minor=validate_(d,day,today,guardianFixture);
  check_(/^[a-z0-9-]{1,64}$/.test(ref));
  const objects=['<< /Type /Catalog /Pages 2 0 R >>',''];
  const add=obj=>objects.push(obj)+' 0 R';
  const pages=LAYOUT_.static.map(s=>'q\n'+s+'\nQ\n'),images={},used=new Set(),overflow=[];
  function width(s){
    return [...s].reduce((sum,c)=>sum+Math.max(LAYOUT_.widths[c.charCodeAt(0)-32]||0,FONT_.glyphs[c][1]/1000),0);
  }
  function text(n,x,y,s,size=9,bold=false,pink=false){
    const unicode=/[^ -~]/.test(s);
    const value=unicode?'<'+[...s].map(c=>{used.add(c);return hex4_(FONT_.glyphs[c][0]);}).join('')+'>':
      '('+s.replace(/[()\\]/g,'\\$&')+')';
    pages[n]+='q '+(pink?'1 .247 .624':'.07 .10 .21')+' rg BT /'+(unicode?'U':bold?'F2':'F1')+
      ' '+size+' Tf '+x+' '+(792-y)+' Td '+value+' Tj ET Q\n';
  }
  function box(n,x,y,w,h){
    pages[n]+='q .935 .944 .999 rg .47 .50 .65 RG .55 w '+[x,792-y-h,w,h].join(' ')+' re B Q\n';
  }
  function signature(n,x,y,paths){
    for(const path of paths)pages[n]+='q .07 .11 .24 RG 1.3 w 1 J 1 j '+path.map(([a,b],i)=>
      (x+6+a*.166).toFixed(2)+' '+(792-y-2-b*.166).toFixed(2)+(i?' l':' m')).join(' ')+' S Q\n';
  }
  function image(n,x,y,p){
    if(!artist){text(n,x+32,y+70,'ID photo omitted from client copy',9);return;}
    const scale=Math.min(218/p.width,135/p.height),w=p.width*scale,h=p.height*scale;
    images[n]=add(stream_(p.hex+'>','/Type /XObject /Subtype /Image /Width '+p.width+' /Height '+p.height+
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /ASCIIHexDecode'));
    pages[n]+='q '+[w,0,0,h,x+(220-w)/2,792-y-(137+h)/2].join(' ')+' cm /Photo Do Q\n';
  }
  function wrap(s,max){
    const lines=[];
    for(const paragraph of s.split('\n')){
      let line='',units=0;
      for(const c of paragraph){
        if(units+width(c)>max){
          const cut=line.lastIndexOf(' ')+1||line.length;
          lines.push(line.slice(0,cut));line=line.slice(cut);units=width(line);
          if(units+width(c)>max){lines.push(line);line='';units=0;}
        }
        line+=c;units+=width(c);
      }
      lines.push(line);
    }
    return lines;
  }
  for(const [key,[n,x,y,r,b,type]] of Object.entries(LAYOUT_.fields)){
    const w=r-x,h=b-y;
    box(n,x,y,w,h);
    if(key.startsWith('artist_'))continue;
    if(key==='client_signature'){signature(n,x,y,d.client_signature);continue;}
    if(type==='CheckBox'){
      const m=key.match(/^screen_(yes|no)_(\d+)$/);
      const yes=m?d['screen_'+m[2]]===m[1]:key.startsWith('photo_')?key==='photo_'+d.photo:d[key]==='yes';
      if(yes)pages[n]+='q .05 .11 .26 RG 1.6 w 1 J 1 j '+(x+1.5)+' '+(792-y-4.8)+' m '+(x+3.7)+' '+(792-y-7.1)+' l '+(x+7.6)+' '+(792-y-1.7)+' l S Q\n';
      continue;
    }
    const value=key==='full_name'?d.first+' '+d.last:minor&&key==='initial_0'?'N/A':d[key]||'';
    const initial=key.startsWith('initial_');
    const size=initial?Math.min(9,(w-3)/width(value)):9;
    let lines=wrap(value,(w-(initial?2:8))/size);
    if(lines.length>Math.max(1,Math.floor((h-3)/11))){
      overflow.push([FIELDS_[key].label,value]);
      lines=['See continuation '+overflow.length];
    }
    lines.forEach((s,i)=>text(n,initial?x+(w-width(s)*size)/2:x+4,y+(h>17?12:h/2+3)+11*i,s,size));
  }
  image(0,205,304,d.client_id);
  text(1,42,731,'Release acknowledged. Electronic signature intent confirmed.',8,true);
  text(1,42,744,FIELDS_.intent.label,8);
  function extra(title){
    const n=pages.push('')-1;
    text(n,42,42,'JESSICA LOVEJOY TATTOOS',17,true,true);
    text(n,42,61,title,11,true,true);
    pages[n]+='q 1 .247 .624 RG 42 720 m 570 720 l S Q\n';
    return n;
  }
  if(minor){
    const n=extra('Parent or legal guardian consent');
    let y=100;
    for(const key of ['guardian','relationship','contact','authority','guardian_intent','guardian_date']){
      text(n,42,y,key==='authority'||key==='guardian_intent'?'Acknowledged':FIELDS_[key].label,9,true);
      for(const line of wrap(d[key]===true?FIELDS_[key].label:d[key],57))text(n,42,y+=12,line);
      y+=22;
    }
    text(n,42,y,'Guardian signature',9,true);box(n,205,y-10,365,45);signature(n,205,y-10,d.guardian_signature);
    y+=68;
    text(n,42,y,'Guardian identification',9,true);
    pages[n]+='q 1 .247 .624 RG 205 '+(792-y-127)+' 220 137 re S Q\n';
    image(n,205,y-10,d.guardian_id);
    text(n,42,y+151,'Adult declaration inapplicable. Verify presence, identification and proof of guardianship in person.',9);
  }
  if(d.booking)overflow.push(['Name used for booking',d.booking]);
  if(width(d.artist)<42)text(1,42,757,'Requested artist: '+d.artist,8);
  else overflow.push(['Requested artist',d.artist]);
  let n,y=800;
  overflow.forEach(([label,value],i)=>{
    if(y>710){n=extra('Additional information');y=100;}
    text(n,42,y,(i+1)+'. '+label,10,true);y+=16;
    for(const line of wrap(value,56)){
      if(y>750){n=extra('Additional information (continued)');y=100;}
      text(n,42,y,line);y+=12;
    }
    y+=15;
  });
  const fonts=['Helvetica','Helvetica-Bold'].map(f=>add('<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>'));
  const font='/F1 '+fonts[0]+' /F2 '+fonts[1]+(used.size?' /U '+unicodeFont_(add,used):'');
  const kids=pages.map((_,i)=>{
    text(i,42,777,(live?'':'SYNTHETIC   /   ')+(artist?'ARTIST':'CLIENT')+'   /   PENDING REVIEW   /   '+ref,7,true);
    text(i,540,777,(i+1)+' / '+pages.length,7);
    const content=add(stream_(pages[i]));
    return add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << '+font+
      ' >> '+(images[i]?'/XObject << /Photo '+images[i]+' >>':'')+' >> /Contents '+content+' >>');
  });
  objects[1]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>';
  return serialize_(objects);
}
function serialize_(objects){
  let out='%PDF-1.4\n',xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
  objects.forEach((obj,i)=>{
    check_(!/[^\x00-\x7f]/.test(obj));
    xref+=String(out.length).padStart(10,'0')+' 00000 n \n';
    out+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';
  });
  return out+xref+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+out.length+'\n%%EOF\n';
}
