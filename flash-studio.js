// Original canvas dress-up studio. Session memory only.
(()=>{
  const $=id=>document.getElementById(id),canvas=$('doll'),ctx=canvas.getContext('2d');
  const traits={
    Character:['Femme','Masc','Non-binary'],Build:['Slim','Mid-size','Fuller'],
    Skin:['Porcelain','Honey','Copper','Chestnut','Mahogany','Espresso'],
    Hair:['Curls','Crop','Buns','Locs','Bob','Shaved'],
    Color:['Black','Chestnut','Gold','Pink','Blue'],Top:['Tank','Crop','Tee'],
    Bottoms:['Shorts','Skirt','Denim'],Earrings:['Off','Hoops']
  };
  const tones=['#ffe2ca','#f1b777','#cd7a40','#a6542f','#72361d','#4d261c'];
  const colors=['#171123','#693623','#ffb43c','#fc428a','#70dcff'];
  const c={};let view,marks,active,undo,drag;
  const current=()=>marks[view];
  function button(id,name,fn,desc=name){
    const b=document.createElement('button');b.type='button';b.textContent=name;b.title=desc;b.setAttribute('aria-label',desc);b.onclick=fn;$(id).append(b);return b;
  }
  for(const [k,list] of Object.entries(traits)){
    const label=document.createElement('label'),s=document.createElement('select');
    s.id='trait-'+k;label.textContent=k;label.append(s);$('look').append(label);
    list.forEach(t=>s.add(new Option(t)));
    s.onchange=()=>{c[k]=s.selectedIndex;paint()};
  }
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  function oval(x,y,w,h,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,7);ctx.fill()}
  function path(d,fill,stroke='#190e27',width=1.6){
    const p=new Path2D(d);ctx.fillStyle=fill;ctx.fill(p);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(p);return p;
  }
  function room(){
    const light=ctx.createLinearGradient(0,0,0,330);
    light.addColorStop(0,'#13112b');light.addColorStop(.7,'#663469');light.addColorStop(1,'#150e33');
    rect(0,0,256,350,light);
    for(let y=0;y<260;y+=14)for(let x=-(y%28);x<256;x+=36)rect(x,y,35,13,'#f69ab50b');
    rect(0,264,256,86,'#221633');
    for(let n=0;n<9;n++){
      const y=264+n*n*1.3;rect(0,y,256,1,'#64446b');
      path('M128 200L'+(n*110-310)+' 350','transparent','#55304d',1);
    }
    rect(0,200,256,64,'#352344');rect(0,254,256,6,'#101327');
    rect(9,78,53,77,'#140b26');rect(12,81,47,71,'#b76882');
    oval(35,108,18,18,'#ff9aa4');
    path('M13 148L24 115L32 126L43 107L58 148Z','#412340');
    rect(0,206,59,7,'#ed9bab');rect(4,213,51,46,'#101731');
    for(let i=0;i<5;i++){rect(7+i*10,187+i%2*6,7,19-i%2*6,['#ee3e81','#55cdcf','#fee49e'][i%3]);rect(9+i*10,182+i%2*6,3,6,'#180d2b');rect(9,216+i*8,41,5,'#3b3558')}
    rect(209,248,10,26,'#b58fa8');rect(192,270,43,6,'#100b21');
    path('M183 232L201 216L220 160Q221 151 248 155L232 229L208 249L175 247Z','#be2464');
    path('M183 232L202 210L234 214L209 235Z','#fa639c');
    path('M204 206L222 158L246 159L231 210Z','#f84289','#ff91b5');
    rect(198,0,2,47,'#0d1229');oval(199,48,19,12,'#191836');oval(199,54,19,5,'#ffd9ad');
    ctx.fillStyle='#ff90bf';ctx.font='19px Unique';ctx.fillText('LOVEJOY',181,106);
    oval(128,319,74,12,'#0a062aab');
  }
  const flash={
    Heart:'M0 8C-18 -4 -5 -13 0 -5C5 -13 18 -4 0 8Z',
    Moon:'M3 -9A9 9 0 1 0 8 5A9 9 0 0 1 3 -9Z',
    Bloom:'M0 -2C-8 -11 8 -11 0 -2M2 0C11 -8 11 8 2 0M0 2C8 11 -8 11 0 2M-2 0C-11 8 -11 -8 -2 0M0 -2A2 2 0 1 0 .1 -2',
    Bow:'M0 0Q-12 -12 -8 2L0 0Q12 -12 8 2ZM0 0L-4 8M0 0L4 8',
    Leaf:'M-6 6Q-11 -4 8 -8Q8 8 -6 6M-9 9L4 -4',
    Moth:'M0 -3Q-12 -14 -8 0L-3 1Q-10 11 0 4Q10 11 3 1L8 0Q12 -14 0 -3ZM0 -3L-2 -7M0 -3L2 -7'
  };
  function paint(){
    room();
    const side=view===2,back=view===1,b=c.Build,m=c.Character,skin=tones[c.Skin],hair=colors[c.Color],outline='#190e27';
    const shoulder=(side?17:[26,34,29][m])+b*4,waist=(side?13:[15,22,19][m])+b*6,hip=(side?18:[25,22,23][m])+b*6;
    const body=new Path2D(),shade=ctx.createLinearGradient(90,0,163,0);
    const dark=skin.replace(/[a-f0-9]{2}/ig,n=>Math.floor(parseInt(n,16)*.78).toString(16).padStart(2,'0'));
    shade.addColorStop(0,dark);shade.addColorStop(.35,skin);shade.addColorStop(.65,skin);shade.addColorStop(1,dark);
    ctx.save();ctx.translate(128,0);
    function skinPath(d){body.addPath(path(d,shade))}
    for(const sign of [-1,1]){
      const x=sign*(side?5:hip*.54),w=9+3*b+(m===1?2:0),ankle=sign*(side?10:hip*.74);
      skinPath('M'+(x-w)+' 161 Q'+(x-w-6)+' 191 '+(x-8)+' 237 Q'+(ankle-12-b)+' 256 '+(ankle-6)+' 302 L'+(ankle+6)+' 302 Q'+(ankle+12+b)+' 257 '+(x+8)+' 236 Q'+(x+w+5)+' 186 '+(x+w)+' 161Z');
      oval(x-2,234,4,7,'#fff3d42b');
      const toe=side?1:sign;
      ctx.save();ctx.translate(ankle,0);ctx.scale(toe,1);
      path('M-8 298H7L11 307Q24 309 19 319H-9Z','#e54084');rect(-8,314,27,4,'#fff2dc');rect(1,305,8,2,'#ffe8fb');ctx.restore();
    }
    skinPath('M-9 57H9L11 79L'+shoulder+' 88Q'+(waist+4)+' 116 '+waist+' 131Q'+hip+' 148 '+hip+' 173H-'+hip+'Q-'+hip+' 148 -'+waist+' 131Q-'+waist+' 116 -'+shoulder+' 88L-11 79Z');
    const arms=()=>{
      for(const sign of side?[1]:[-1,1]){
        const x=side?0:sign*(shoulder-3),hand=side?4:sign*(hip+16),w=7+b*2;
        skinPath('M'+(x-w)+' 88Q'+x+' 80 '+(x+w)+' 89L'+(hand+w-2)+' 142L'+(hand+5)+' 186Q'+(hand+8)+' 202 '+hand+' 204Q'+(hand-7)+' 204 '+(hand-5)+' 184L'+(hand-w+2)+' 143Z');
        oval(x-1,104,3,11,'#fff2cc36');
      }
    };
    if(!side)arms();
    oval(0,54,21,23,hair);
    skinPath(side?'M-15 39L11 37L21 55L16 57Q15 78 -10 66Z':'M-18 47Q-18 26 0 29Q21 27 18 52Q16 70 0 73Q-17 70 -18 47Z');
    if(!back){
      for(const sign of side?[1]:[-1,1]){
        const x=sign*(8+m);oval(x,52,4,2,'#fff6de');oval(x,52,2.3,2.5,outline);
        rect(x-4,46,8,m===1?3:2,outline);
      }
      oval(side?13:0,63,5,m===0?2:1,'#922143');
      if(m===1)path('M-15 58Q0 79 16 58Q13 73 0 74Q-14 70 -15 58',hair,hair);
    }
    ctx.save();ctx.clip(body);
    for(const t of current()){
      ctx.save();ctx.translate(t.x,t.y);ctx.rotate(t.angle);ctx.fillStyle='#120d23';ctx.textAlign='center';ctx.textBaseline='middle';
      if(t.font==='flash'){
        ctx.scale(t.size/20,t.size/20);path(flash[t.text],t.text==='Heart'?'#481530':'transparent','#160e21',1.5);
      }else{
        ctx.font=t.size+'px '+t.font;ctx.fillText(t.text,0,0,80);
      }
      ctx.restore();
    }
    ctx.restore();
    if(c.Bottoms===1)path('M-'+(hip-3)+' 153H'+(hip-3)+'L'+(hip+9)+' 195H-'+(hip+9)+'Z','#ad2762');
    else path('M-'+(hip-2)+' 151H'+(hip-2)+'L'+(hip+3)+' 193H3L0 180L-3 193H-'+(hip+3)+'Z',c.Bottoms===2?'#3874bb':'#26203c');
    rect(-hip+3,154,2*hip-6,3,'#d694ad');
    const w=shoulder-6,end=c.Top===1?115:151;
    path('M-'+w+' 84L-10 80Q0 '+(back?86:109)+' 10 80L'+w+' 84L'+(waist+3)+' '+end+'H-'+(waist+3)+'Z',c.Top===0?'#262038':c.Top===1?'#ff74ac':'#e7dfe8');
    if(side)arms();
    if(c.Top===2)for(const sign of side?[1]:[-1,1])rect((side?0:sign*w)-10,87,21,22,'#e7dfe8');
    if(back)oval(0,47,20,23,hair);
    oval(0,35,19,c.Hair===5?5:12,hair);
    if(c.Hair===0)for(let j=0;j<15;j++){const a=j*.25-.2;oval(Math.cos(a)*20,42-Math.sin(a)*19,8+(j%3),9,hair)}
    if(c.Hair===2)for(const sign of [-1,1])oval(19*sign,28,12,12,hair);
    if(c.Hair===3||c.Hair===4)for(const x of [-20,-16,16,20])if(!side||x<0)rect(x-2,34,5,c.Hair===3?48+x%3*3:31,hair);
    if(c.Earrings)for(const sign of side?[-1]:[-1,1]){ctx.beginPath();ctx.ellipse(sign*17,62,4,7,0,0,7);ctx.strokeStyle='#ffe185';ctx.stroke()}
    ctx.restore();
  }
  function refresh(){
    $('layers').replaceChildren();current().forEach((m,i)=>$('layers').add(new Option((i+1)+' · '+m.text,i)));
    $('layers').selectedIndex=active;
    [...$('views').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===view));paint();
  }
  function save(){undo.push(structuredClone({marks,view,active}));if(undo.length>40)undo.shift()}
  function reset(){
    view=0;marks=[[],[],[]];active=-1;undo=[];drag=null;
    for(const key in traits)$('trait-'+key).selectedIndex=c[key]=({Skin:2,Top:1}[key]||0);
    $('script-ink').value='';$('face').selectedIndex=0;refresh();
  }
  function add(text,font='serif'){
    if(!text.trim()||current().length>=24)return;
    save();active=current().push({x:128,y:133,angle:0,text,font,size:18})-1;refresh();
  }
  for(const [i,s] of ['Front','Back','Side'].entries())button('views',s,()=>{view=i;active=current().length-1;refresh()});
  for(const [name,d] of Object.entries(flash)){
    const b=button('flash',name,()=>add(name,'flash'),'Place '+name);
    b.innerHTML='<svg width="28" height="28" viewBox="-11 -11 22 22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.4" d="'+d+'"/></svg>';
  }
  $('layers').onchange=()=>active=$('layers').selectedIndex;
  $('add-letters').onclick=()=>add($('script-ink').value||'LoveJoy',['InkScript','Georgia','Unique'][$('face').selectedIndex]);
  for(const [label,key,delta,desc] of [['−','size',-2,'Smaller'],['+','size',2,'Larger'],['↶','angle',-.18,'Rotate left'],['↷','angle',.18,'Rotate right']]){
    button('edit',label,()=>{const t=current()[active];if(t){save();t[key]+=delta;t.size=Math.min(50,Math.max(6,t.size));paint()}},desc);
  }
  button('edit','Remove',()=>{if(active>=0){save();current().splice(active,1);active=current().length-1;refresh()}});
  button('edit','Undo',()=>{if(undo.length){({marks,view,active}=undo.pop());refresh()}});
  function move(x,y){const t=current()[active];if(!t)return;t.x=Math.min(190,Math.max(66,x));t.y=Math.min(298,Math.max(32,y));paint()}
  function position(e){
    const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*256/r.width,(e.clientY-r.top)*350/r.height];
  }
  canvas.onpointerdown=e=>{
    if(!current().length)return;
    const [x,y]=position(e),hit=current().findLastIndex(t=>Math.hypot(t.x-x,t.y-y)<Math.max(12,t.size*.6));
    if(hit>=0)active=hit;
    canvas.setPointerCapture(e.pointerId);drag=e.pointerId;save();move(x,y);refresh();
  };
  canvas.onpointermove=e=>{if(e.pointerId===drag)move(...position(e))};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onkeydown=e=>{
    if(e.key.startsWith('Arrow')&&active>=0){
      e.preventDefault();e.stopPropagation();save();const t=current()[active];
      move(t.x+(e.key==='ArrowLeft'?-2:e.key==='ArrowRight'?2:0),t.y+(e.key==='ArrowUp'?-2:e.key==='ArrowDown'?2:0));
    }
  };
  $('fresh').onclick=reset;
  document.addEventListener('lovejoy:arcade-panel-change',e=>{if(e.detail.id!=='tattoo-studio')reset()});
  window.addEventListener('pagehide',reset);reset();document.fonts.load('18px InkScript').then(paint);
})();
