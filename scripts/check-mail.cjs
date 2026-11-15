require('dotenv').config({path:require('node:path').resolve(__dirname,'../.env'),quiet:true});
const nodemailer=require('nodemailer');
async function run(){
  if(process.env.AUTH_PROVIDER === 'supabase') {
    const result=await require('../server/hosted-auth.cjs').createHostedAuth(process.env).check();
    if(result.ok) console.log('PASS: hosted email authentication is reachable and requires verification. No email was sent; inbox delivery is not yet confirmed.');
    else {console.error(result.error);process.exitCode=1;}
    return;
  }
  const placeholder=value=>!value||/your[-_ ]|example\.com|change.?me|placeholder|replace|app.password/i.test(value);
  const missing=['SMTP_USER','SMTP_PASS'].filter(key=>placeholder(process.env[key]));
  if(missing.length){console.error('Email service not configured: replace local placeholder values for '+missing.join(', ')+'. No email was sent.');process.exitCode=1;return;}
  const transport=nodemailer.createTransport({host:process.env.SMTP_HOST||'smtp.gmail.com',port:Number(process.env.SMTP_PORT||465),secure:Number(process.env.SMTP_PORT||465)===465,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS.replace(/\s+/g,'')},connectionTimeout:6000,greetingTimeout:6000,socketTimeout:10000});
  try{await transport.verify();console.log('PASS: SMTP authentication and connection verified. No email was sent.');}catch(error){console.error('SMTP check failed:',error.code||'CONNECTION_FAILED','Check your sender App Password and network.');process.exitCode=1;}finally{transport.close();}
}
run().catch(()=>{console.error('Mail readiness check failed');process.exitCode=1;});
