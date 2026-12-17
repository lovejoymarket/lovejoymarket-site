"""Offline iPad storyboard. No scripts, real records, credentials or working links."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,sys
root=Path(__file__).resolve().parents[2]
font=base64.b64encode((root/'unique-bold.ttf').read_bytes()).decode()
screens=[
('Jessie  /  Private','Send the form','Share a private link with the client. Give them the code separately.','Verified appointment email<div>sample@example.org</div>Appointment day<div>Today</div>','Create private link'),
('Client  /  Private link','Tattoo consent form','Your private link is ready.','Enter the code Jessie gave you<div>• &nbsp; • &nbsp; • &nbsp; • &nbsp; • &nbsp; • &nbsp; • &nbsp; •</div>','Start my form'),
('Client  /  1 of 4','About you','Use the name on your government-issued ID.','Full name<div>Taylor Sample</div>Date of birth<div>Day &nbsp; / &nbsp; Month &nbsp; / &nbsp; Year</div>','Continue'),
('Client  /  2 of 4','Upload your ID','Keep all four corners in the picture. Only Jessie’s copy includes the photo.','<div class="photo">＋ &nbsp; Choose a photo</div>','Take a photo'),
('Client  /  3 of 4','Health & consent','Read each section and answer every question. Ask Jessie if you’re unsure.','Health questions &nbsp; ＋<hr>Consent & initials &nbsp; ＋<hr>Photo permission &nbsp; ＋','Continue'),
('Client  /  4 of 4','Sign with your finger','Check your answers first. Editing them clears your signature.','<div class="photo">Sign here</div>Clear signature','Review my answers'),
('Client  /  Review','Ready to submit?','Check your details and signature before you send them to Jessie.','✓ &nbsp; Your details and ID<hr>✓ &nbsp; Health answers and consent<hr>✓ &nbsp; Signature and date','Submit my form'),
('Client  /  Finished','You’re finished ♡','Jessie has your signed form.','Your copy leaves out the ID photo. Save it on your own device within 15 minutes.','Download my copy'),
('Jessie  /  Private','Saved to Drive','Taylor Sample &nbsp; · &nbsp; Today','Open the original, save a copy to a private folder in Files and use Markup to sign and date the copy.','Open Artist.pdf in Drive ↗')]
css="""@page{size:768px 1024px;margin:0}@font-face{font-family:Unique;src:url(data:font/ttf;base64,FONT)}
*{box-sizing:border-box}body{margin:0;color:#fff8ec;font:21px/1.52 Arial}section{height:1024px;background:#07182c;padding:60px 70px;display:flex;flex-direction:column;break-inside:avoid}
header,footer{display:flex;align-items:center;justify-content:space-between;color:#f998c7;font-size:17px;letter-spacing:1px}
b,h1{font:44px/1.08 Unique;color:#ff5da8}h1{font-size:68px;margin:0 0 22px}main{margin:auto 0}article{padding:26px;background:#ffffff0e;border-radius:12px;margin:28px 0}div{background:#fff8ec;color:#35445a;padding:14px;margin:14px 0;border-radius:8px}.photo,.qr{text-align:center;padding:50px}.qr{width:235px;margin:auto}hr{border:0;border-top:1px solid #ffffff24;margin:21px 0}aside{background:linear-gradient(#ff71b4,#ff3896);font:bold 22px Arial;color:#07182c;text-align:center;padding:21px;border-radius:12px;margin-top:32px}footer{color:#b6c5d6;font-size:15px}""".replace('FONT',font)
doc='<meta charset=utf-8><style>'+css+'</style>'
for n,(role,title,desc,body,button) in enumerate(screens,1):
    doc+=f'<section><header><b>LoveJoy Market</b>✦ &nbsp; {role}</header><main><h1>{title}</h1>{desc}'
    if body:doc+=f'<article>{body}</article>'
    if button:doc+=f'<aside>{button}</aside>'
    doc+=f'</main><footer>Proposed flow &nbsp; · &nbsp; Sample screens only <span>{n:02} / {len(screens)}</span></footer></section>'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(viewport={'width':768,'height':1024})
    p.set_content(doc)
    p.evaluate('document.fonts.ready')
    assert p.evaluate('[...document.querySelectorAll("section")].every(s=>s.scrollHeight<=1024&&s.scrollWidth<=768)')
    p.pdf(path=sys.argv[1],prefer_css_page_size=True,print_background=True)
    b.close()
