"""Offline design preview. No intake, uploads, storage, mail or external resources."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,json,sys,pymupdf
root=Path(__file__).resolve().parents[2]
out=Path(sys.argv[1])
font=base64.b64encode((root/'unique-bold.ttf').read_bytes()).decode()
site=(root/'styles.css').read_text()
glass=site[site.index('  :root {',site.index('@layer lovejoyGlass')):site.index('--lj-inner:')]+ '}'
glass=glass.replace('--lj-flakes:url("vinyl-glitter.svg") repeat;', '')
glass+=site[site.index('  .lovejoy-text-overlay,.party-mail-choice-backdrop'):site.index('  :is(.lovejoy-text-close,.party-mail-choice-close')]
screens=[
('Welcome','Tattoo consent form','Have your photo ID handy. You’ll fill out your details, review your answers and sign with your finger.','','Start my form'),
('1 of 4','About you','Use your full name as it appears on your ID.','Full name<div>First and last name</div>Date of birth<div>Day &nbsp; / &nbsp; Month &nbsp; / &nbsp; Year</div>Phone number<div>Area code and number</div>','Continue'),
('2 of 4','Upload your ID','Use a government-issued photo ID. Keep all four corners in the picture and check for glare.','<div class="photo"><svg width="64" height="48" viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="7" width="58" height="36" rx="5"/><circle cx="19" cy="21" r="5"/><path d="M10 35Q19 22 28 35M35 19h18M35 26h18M35 33h12"/></svg>Choose a photo</div><small>JPEG or PNG · Up to 5 MB<br>Only Jessie’s copy includes your ID.</small>','Take a photo'),
('3 of 4','Health & consent','Read each section and answer the questions. Ask Jessie if anything is unclear.','<div>Health questions <b>＋</b></div><div>Consent & initials <b>＋</b></div><div>Photo permission <b>＋</b></div>','Continue'),
('4 of 4','Sign with your finger','Check your answers first. Editing them clears your signature.','<div class="photo">Sign here</div><small>Clear signature</small>','Review my answers'),
('Review','Ready to submit?','Check your details one last time before sending your form to Jessie.','<div>✓ &nbsp; Your details and ID <b>›</b></div><div>✓ &nbsp; Health and consent <b>›</b></div><div>✓ &nbsp; Signature and date <b>›</b></div>','Submit my form'),
('Complete','You’re finished ♡','Jessie has your signed form. You’re all set!','','Done')]
readings={
  0:['Studio policies','Before your appointment',
     'Bring a valid government-issued ID. Eat a meal, hydrate and wear clothing that gives access to the tattoo area. Please don’t shave the area or apply numbing cream beforehand.',
     'Please bring no more than one guest and let Jessie know in advance. Children count toward this limit. Arrive no more than 15 minutes early unless Jessie has invited you in sooner.',
     'For regular sessions, the 50% deposit goes toward the total and is nonrefundable. One reschedule is allowed, subject to availability. Further changes, cancellations or no-shows require a new booking payment. Gift certificates have separate terms.',
     'Come able to consent. Jessie does not tattoo feet or intimate areas. If the tattoo needs more time than booked, you’ll schedule another session.'],
  2:['Health & safety','Before you answer',
     'Tell Jessie about medical conditions, allergies, medications and anything that could affect healing. Include recent surgery and skin irritation near the tattoo area.',
     'Answer the screening questions honestly, including questions about illness, alcohol and recreational drugs. You need to be able to consent freely.',
     'A tattoo is permanent. Risks include infection, allergic reactions, scarring and poor healing. Color and healed results can vary. Touch-ups may involve an additional fee.',
     'You can stop at any time. You’re still responsible for work already performed. If you’re unsure about a question, pause here and ask Jessie.'],
  3:['Aftercare','Caring for your tattoo',
     'Draft for Jessie’s review. Follow the instructions Jessie gives you for your specific dressing. Ask when to remove it before leaving the studio.',
     'Wash your hands before touching your tattoo. Once the dressing is removed as directed, gently wash with mild fragrance-free soap and clean water. Pat dry with a clean paper towel.',
     'Avoid picking, scratching, swimming, soaking and direct sun while your tattoo heals. Keep clothing clean and loose over the area.',
     'Seek prompt medical care for spreading redness, increasing pain, pus or fever. Get emergency help for trouble breathing or swelling of the face or throat.'],
  5:['Consent & release','Before you submit',
     'I voluntarily consent to the tattoo procedure described above and knowingly assume all associated risks.',
     'I release and hold harmless Jessica LoveJoy Tattoos and Jessica LoveJoy from claims arising from the procedure except in cases of gross negligence or intentional misconduct.',
     'Photo and video permission is a separate choice. You may decline promotional use and still submit the form.',
     'Check your answers and initials. If you have questions, go back or ask Jessie before submitting.']}
css="""@font-face{font-family:Unique;src:url(data:font/ttf;base64,FONT);font-weight:100 900}
*{box-sizing:border-box}body{background:#07182c;color:#fff8ec;margin:0;font:18px/1.5 Verdana,sans-serif}
nav,footer{position:fixed;width:100%;text-align:center;left:0}nav{top:5vh;font:clamp(34px,6vw,55px) Unique;color:#ff479b}
footer{bottom:3vh;font:14px Verdana;color:#fff8ec}
i{position:fixed;font-style:normal;color:#ff75b4;opacity:.64}i:nth-child(3n){color:#fff8ec}
dialog{width:min(92vw,560px);max-height:82dvh;text-align:center;font:inherit;overflow:auto}
dialog header strong{font-size:inherit}
main{padding:clamp(15px,4vw,30px) clamp(3px,2vw,18px) 5px}
h1{font:clamp(33px,6.4vw,51px)/1.14 Unique;margin:12px 0}
p{margin:12px auto 24px;max-width:37ch}
article{text-align:left;font-size:.93em;font-weight:bold}
article div{margin:6px 0 16px;background:#fff8ecc4;border-radius:8px;padding:14px;font-weight:400;box-shadow:var(--lj-puff)}
article b{float:right}small{display:block;text-align:center;font-weight:400;margin-bottom:18px}
.photo{text-align:center;display:grid;place-items:center;align-content:center;gap:10px;height:145px}
#reading{max-height:min(29dvh,235px);overflow:auto;text-align:left;padding:15px;background:#fff8eca8;border-radius:8px;font-size:.92em}
#reading p:last-child{margin-bottom:0}
#hint{font-size:15px;margin:14px auto 0;font-weight:bold}
#next:disabled{background:#ffffff52;cursor:default}
button{cursor:pointer;border:0;color:inherit;background:transparent;font:bold 16px Verdana;min-height:44px}
#next{width:100%;background:var(--lj-gel);box-shadow:var(--lj-puff);border-radius:8px;font:800 1.75rem Unique;padding:12px}
#back{margin-top:6px}span{font:bold 14px Verdana;letter-spacing:.1em;text-transform:uppercase}
progress{width:100%;height:7px;display:block;margin:8px auto 14px;accent-color:#aa115b}
@media(max-width:550px){body{font-size:16px}nav{top:2vh}footer{bottom:1.5vh;font-size:12px}article div{padding:11px;margin-bottom:11px}p{margin-bottom:16px}}
""".replace('FONT',font)
doc="""<!doctype html><html lang="en"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'">
<title>LoveJoy • Consent preview</title><style>"""+glass+css+"""</style><body>
<nav>LoveJoy Market</nav><footer>Design preview only · No information is collected</footer>
<dialog class="lj-sent" aria-labelledby="title"><header><strong>LoveJoy Market</strong><button id="close" aria-label="Close">×</button></header>
<main aria-live="polite"></main><button id="next"></button><button id="back">‹ Back</button></dialog>
<button id="again" style="position:fixed;inset:45% 10%;color:pink" hidden>Preview again ♡</button>
<script>
const readings="""+json.dumps(readings)+""";
const steps="""+json.dumps(screens)+""";
const $=s=>document.querySelector(s), d=$('dialog');
for(let j=0;j<100;j++){
 const el=document.createElement('i');el.textContent='♡✦⋆·✧'[j%5];
 el.style.cssText='left:'+((j*37.3)%99)+'%;top:'+((j*j*3.41+j*7)%97)+'%;font-size:'+(10+j%15)+'px';
 document.body.prepend(el)
}
let n=0,reading=false;
const accepted=new Set();
function gate(){
 reading=true;
 const [label,title,...copy]=readings[n];
 $('main').innerHTML='<span>'+label+'</span><h1 id="title">'+title+'</h1><div id="reading" role="region" aria-labelledby="title" tabindex="0">'+copy.map(t=>'<p>'+t+'</p>').join('')+'</div><p id="hint" role="status">Scroll to the end to continue ↓</p>';
 const area=$('#reading'),btn=$('#next');
 btn.disabled=true;btn.textContent='I’ve read this';
 $('#back').hidden=false;
 function check(){
   if(area.scrollHeight-area.clientHeight-area.scrollTop<=2){
    btn.disabled=false;$('#hint').textContent='Questions? Ask Jessie before continuing.'
   }
 }
 area.onscroll=check;area.focus({preventScroll:true});d.scrollTop=0;check()
}
function show(i){
 reading=false;$('#next').disabled=false;
 n=i%steps.length;
 if(n===0)accepted.clear();
 const [stage,title,desc,body,action]=steps[n];
 $('main').innerHTML='<span>'+stage+'</span>'+(n>0&&n<5?'<progress max="4" value="'+n+'"></progress>':'')+'<h1 id="title">'+title+'</h1><p>'+desc+'</p><article>'+body+'</article>';
 $('#next').textContent=n===5&&!accepted.has(5)?'Read consent & release':action;$('#back').hidden=!n;
 if(!d.open)d.showModal();
 $('main').tabIndex=-1;$('main').focus({preventScroll:true});$('main').style.outline='none';d.scrollTop=0
}
$('#next').onclick=()=>{
 if(reading){accepted.add(n);show(n===5?n:n+1);return}
 if(n in readings&&!accepted.has(n))return gate();
 if(n===5&&Object.keys(readings).some(k=>!accepted.has(Number(k))))return;
 show(n+1)
};
$('#back').onclick=()=>show(reading?n:n-1);
$('#close').onclick=()=>d.close();d.onclose=()=>$('#again').hidden=false;
$('#again').onclick=()=>{$('#again').hidden=true;show(0)};show(0)
</script></body></html>"""
out.with_suffix('.html').write_text(doc)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    for w,h in [(768,1024),(390,844)]:
        p=b.new_page(viewport={'width':w,'height':h},has_touch=True)
        p.set_content(doc)
        p.evaluate('document.fonts.ready')
        pdf=pymupdf.open()
        def capture():
            assert p.evaluate('d.scrollWidth<=d.clientWidth && d.scrollHeight<=d.clientHeight')
            img=p.screenshot()
            pdf.new_page(width=w,height=h).insert_image(pymupdf.Rect(0,0,w,h),stream=img)
        for i,screen in enumerate(screens):
            assert p.inner_text('h1')==screen[1]
            capture()
            p.tap('#next')
            if i in readings:
                assert p.is_disabled('#next')
                capture()
                p.eval_on_selector('#reading','e=>e.scrollTop=e.scrollHeight')
                p.wait_for_selector('#next:enabled',timeout=2000)
                p.tap('#next')
                if i==5:
                    assert p.inner_text('h1')==screen[1]
                    capture()
                    p.tap('#next')
        assert p.inner_text('h1')==screens[0][1]
        pdf.save(out if w==768 else out.with_name(out.stem+'-phone.pdf'),deflate=True)
    b.close()
