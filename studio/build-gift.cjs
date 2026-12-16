// Write outside the repository. Do not publish a generated bundle.
const fs=require('node:fs'), crypto=require('node:crypto');
const read=file=>fs.readFileSync(__dirname+'/'+file);
const gif=read('LoveJoy-bounce.gif');
if(crypto.createHash('sha256').update(gif).digest('hex')!=='432e3d7ee0681ba6c4cc3e8fe805dab22c05110bed0ed0fc4b7066ed26f43afb')throw Error('Unexpected gift artwork');
for(const file of ['../studio-rules.js','../gift-pool.js','Code.gs','Giving.gs'])console.log(read(file).toString());
console.log('const giftTemplate_='+JSON.stringify(read('recipient.html').toString())+';');
console.log('const giftGif_='+JSON.stringify(gif.toString('base64'))+';');
