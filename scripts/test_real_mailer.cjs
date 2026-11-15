// Opt-in real delivery test. Configure OTP_TEST_RECIPIENT locally before running.
require('dotenv').config({path:require('node:path').resolve(__dirname,'../.env'),quiet:true});
const {createInterface}=require('node:readline/promises');
const {Writable}=require('node:stream');
const {createBackend}=require('../server/server.cjs');
async function run(){
  const recipient=(process.env.OTP_TEST_RECIPIENT||'').trim().toLowerCase();
  if(!recipient)throw Error('Real inbox test skipped: set OTP_TEST_RECIPIENT to your own inbox in .env. No email was sent.');
  const app=createBackend({env:{...process.env,NODE_ENV:'production'}});await app.locals.ready;
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const base='http://127.0.0.1:'+server.address().port;
  try{
    const started=Date.now();const response=await fetch(base+'/api/auth/send-otp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:recipient})});const result=await response.json();
    if(!response.ok)throw Error(result.error);
    if('otp' in result)throw Error('Unexpected secret in response');
    console.log('Email provider accepted the OTP request in '+(Date.now()-started)+' ms. Check your inbox/spam; phone notification timing is controlled by your mail app.');
    const muted=new Writable({write(_chunk,_encoding,done){done();}});const input=createInterface({input:process.stdin,output:muted,terminal:true});
    process.stdout.write('Enter the code received in your inbox (hidden): ');const otp=await input.question('');input.close();process.stdout.write('\n');
    const verified=await fetch(base+'/api/auth/verify-otp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:recipient,otp:otp.trim()})});
    if(!verified.ok)throw Error('Inbox code was not accepted. Request a new code in the app.');
    console.log('PASS: received inbox code verified successfully. Tokens and OTP were not printed.');
  }finally{app.locals.close();await new Promise(resolve=>server.close(resolve));}
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
