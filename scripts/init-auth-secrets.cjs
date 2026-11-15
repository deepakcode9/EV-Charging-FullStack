const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const dotenv=require('dotenv');
const file=path.resolve(__dirname,'../.env');
let text=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
const existing=dotenv.parse(text);
for(const name of ['JWT_SECRET','OTP_SECRET']){
  if(existing[name]&&existing[name].length>=32&&!/your[-_ ]|fallback|change.?me|placeholder/i.test(existing[name]))continue;
  const value=crypto.randomBytes(48).toString('hex');
  const pattern=new RegExp('^'+name+'=.*$','m');
  const line=name+'='+value;
  text=pattern.test(text)?text.replace(pattern,()=>line):text.trimEnd()+'\n'+line+'\n';
}
fs.writeFileSync(file,text,{mode:0o600});
console.log('Private auth secrets are ready in local .env. Values were not printed. SMTP settings were not changed.');
