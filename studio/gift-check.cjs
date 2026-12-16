// In-memory fixtures only. No Google services or mail transport.
const vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const source=require('node:child_process').execFileSync(process.execPath,['studio/build-gift.cjs'],{encoding:'utf8',maxBuffer:3000000});
const props=new Map(), sent=[], records=[],ledger=[];
const headers=['id','hours','link','paid','unused','eligible','purchaser'];
records.push(headers);
props.set('GIFT_HEADERS',JSON.stringify({...Object.fromEntries(headers.map(h=>[h,h])),
  paidValue:'paid',unusedValue:'unused',eligibleValue:true}));
props.set('GIFT_BOOK_ID','fixture');
function table(data){
  return {getLastRow:()=>data.length,getLastColumn:()=>data[0].length,
    getRange(r,c,h=1,w=1){
      return {getValues:()=>data.slice(r-1,r-1+h).map(a=>a.slice(c-1,c-1+w)),
        getValue:()=>data[r-1][c-1],setValue(v){this.setValues([[v]]);},
        setValues(values){values.forEach((a,i)=>a.forEach((v,j)=>(data[r-1+i]??=[])[c-1+j]=v));}};
    }};
}
let fail=false,alias=true;
const base64=s=>Buffer.from(s).toString('base64');
const ctx=vm.createContext({
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)})},
  SpreadsheetApp:{openById:()=>({getSheetByName:n=>table(n==='Gift Delivery'?ledger:records)}),flush(){}},
  LockService:{getScriptLock:()=>({tryLock:()=>true,hasLock:()=>true,releaseLock(){}})},
  ContentService:{MimeType:{},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  Utilities:{Charset:{},DigestAlgorithm:{},getUuid:crypto.randomUUID,base64Encode:base64,
    base64EncodeWebSafe:base64,computeDigest:(_,s)=>Array.from(crypto.createHash('sha256').update(s).digest())},
  Gmail:{Users:{Settings:{SendAs:{get:(_,addr)=>({sendAsEmail:addr,verificationStatus:alias?'accepted':'pending',
    smtpMsa:{host:'smtp.zoho.com',securityMode:'ssl'}})}},
    Messages:{send:({raw})=>{sent.push(Buffer.from(raw,'base64').toString());if(fail)throw Error();return {id:'test'};}}}}
});
vm.runInContext(source+'\nthis.headers=giftHeaders_;this.pool=giftPool;',ctx);
ledger.push(ctx.headers);
const post=fields=>{
  const contents=JSON.stringify({kind:'gift-delivery',fields});
  return ctx.doPost({postData:{contents},contentLength:contents.length});
};
const decode=(raw,n=1)=>Buffer.from(raw.split('Encoding: base64\r\n\r\n')[n].split('\r\n--')[0],'base64');
for(const h of [1,3,6,0]){
  const hours=h||1,id=crypto.randomBytes(24).toString('hex');
  ctx.pool[ctx.hash_(id)]=hours;
  const link='https://lovejoymarket.co/certificate-reveal.html#'+id;
  const record=[id,hours,link,'paid','unused',true,'buyer@example.org'];
  records.push(record);
  const f={id,first:'Sam',email:'gift@example.org',confirmEmail:'gift@example.org',
    sender:'=Test',message:'<img onerror=bad> ♡',hours:7,action:'code'};
  props.delete('GIFT_MODE');
  assert.equal(post(f).state,'paused');
  props.set('GIFT_MODE','approved-live');
  record[4]='used';assert.equal(post(f).state,'locked');record[4]='unused';
  assert.equal(post({...f,confirmEmail:'wrong@example.org'}).ok,false);
  assert.equal(post({...f,email:'x\r\nBcc: a@b.co',confirmEmail:'x\r\nBcc: a@b.co'}).ok,false);
  alias=false;assert.equal(post(f).ok,false);alias=true;
  assert.equal(post(f).state,'code');
  assert.equal(post(f).state,'wait');
  assert(sent.at(-1).includes('To: buyer@example.org'));
  const code=decode(sent.at(-1)).toString().match(/is ([a-f0-9]{10})/)[1];
  Object.assign(f,{action:'send',approved:true,code});
  assert.equal(post({...f,approved:false}).ok,false);
  assert.equal(post({...f,first:'Other'}).state,'invalid');
  assert.equal(post({...f,code:'wrong'}).state,'invalid');
  fail=!h;
  assert.equal(post(f).state,h?'accepted':'review');
  assert.equal(ledger.at(-1)[5],h?'ACCEPTED':'REVIEW');
  assert.equal(ledger.at(-1)[4],"'=Test");
  assert.equal(post(f).state,'locked');
  assert.equal(post({...f,action:'status'}).state,'locked');
  const raw=sent.at(-1),html=decode(raw).toString();
  assert(raw.includes('To: gift@example.org') && html.includes(link));
  assert(html.includes(hours+'-hour') && html.includes('$'+({1:100,3:250,6:500})[hours]));
  assert(html.includes('&lt;img')&&!/Private preview|forward this email|buyer@example/.test(html));
  assert(decode(raw,2).equals(require('node:fs').readFileSync('studio/LoveJoy-bounce.gif')));
  assert.equal(record[4],'unused');
}
assert.equal(sent.length,8);
console.log('Synthetic purchase, code binding, MIME, duplicate and ambiguous send checks passed');
