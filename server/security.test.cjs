const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const jwt=require('jsonwebtoken');
const {createBackend}=require('./server.cjs');

async function fixture({configured=true,failSend=false,holdSend=false,authFetch}={}){
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'ev-otp-test-'));
  const dbFile=path.join(folder,'db.json');
  const seed={stations:[{id:'station-1',name:'Station <img src=x>',location:'Delhi',latitude:28.6,longitude:77.2,total_slots:4,available_slots:4,price_per_unit:10,is_active:true}],users:[],bookings:[],emails:[],otps:{legacy:{otp:'old-secret-code'}},smtpConfig:{password:'old-password'}};
  fs.writeFileSync(dbFile,JSON.stringify(seed));
  const env={NODE_ENV:'test',JWT_SECRET:crypto.randomBytes(48).toString('hex'),OTP_SECRET:crypto.randomBytes(48).toString('hex'),FRONTEND_URL:'http://localhost:8081',ADMIN_EMAILS:'admin@example.test',STATION_OWNER_EMAILS:'owner@example.test'};
  if(configured)Object.assign(env,{SMTP_USER:'sender@test.invalid',SMTP_PASS:crypto.randomBytes(16).toString('hex'),MAIL_FROM:'sender@test.invalid'});
  if(authFetch)Object.assign(env,{AUTH_PROVIDER:'supabase',SUPABASE_URL:'https://auth.example.test',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test_fixture'});
  const messages=[];let currentTime=Date.now(),release;
  const mailer=configured?{verify:async()=>true,close(){},sendMail:async mail=>{messages.push(mail);if(failSend)throw Object.assign(Error('provider rejected'),{code:'EAUTH'});if(holdSend)await new Promise(r=>{release=r;});return {accepted:[mail.to],rejected:[],messageId:crypto.randomUUID()};}}:undefined;
  const app=createBackend({env,dbFile,mailer,authFetch,clock:()=>currentTime});await app.locals.ready;
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
  const request=async(method,url,body,token,extra={})=>{const response=await fetch(base+url,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,body:await response.json()};};
  const code=email=>messages.filter(m=>m.to===email).at(-1).text.match(/code is (\d{6})/)[1];
  const login=async(email='driver@example.test')=>{assert.equal((await request('POST','/api/auth/send-otp',{email})).status,200);const verified=await request('POST','/api/auth/verify-otp',{email,otp:code(email)});assert.equal(verified.status,200);return verified.body;};
  return {app,env,dbFile,messages,request,code,login,advance:ms=>{currentTime+=ms;},release:()=>release?.(),async close(){app.locals.close();await new Promise(r=>server.close(r));const absolute=path.resolve(folder);if(!absolute.startsWith(path.join(os.tmpdir(),'ev-otp-test-')))throw Error('Unexpected test cleanup path');fs.rmSync(absolute,{recursive:true,force:true});}};
}

test('OTP email is awaited, normalized, secret-free in response, single-use, and JWT identity is server verified',async()=>{
  const f=await fixture();try{
    const sent=await f.request('POST','/api/auth/send-otp',{email:'  Driver@Example.Test  ',role:'admin'});assert.deepEqual(sent.body,{success:true,message:'OTP sent to your email'});
    assert.equal(f.messages.length,1);assert.equal(f.messages[0].to,'driver@example.test');assert.match(f.messages[0].html,/Expires in 5 minutes/);
    assert.equal(JSON.stringify(sent.body).includes(f.code('driver@example.test')),false);
    const verified=await f.request('POST','/api/auth/verify-otp',{email:'driver@example.test',otp:f.code('driver@example.test'),role:'admin'});assert.equal(verified.status,200);assert.equal(verified.body.user.role,'driver');
    const claims=jwt.verify(verified.body.token,f.env.JWT_SECRET,{algorithms:['HS256'],issuer:'ev-charge',audience:'ev-charge-web'});assert.equal(claims.email,'driver@example.test');
    assert.equal((await f.request('GET','/api/auth/me',null,verified.body.token)).body.user.role,'driver');
    assert.equal((await f.request('POST','/api/auth/verify-otp',{email:'driver@example.test',otp:f.code('driver@example.test')})).status,400);
    assert.equal((await f.request('POST','/api/auth/send-otp',{email:'driver@example.test'})).status,429,'Success never resets the resend limit');
    assert.equal((await f.request('GET','/api/test/last-otp')).status,404,'There is no HTTP OTP leak, including in test mode');
    const db=JSON.parse(fs.readFileSync(f.dbFile,'utf8'));assert.equal('otps' in db,false);assert.equal('smtpConfig' in db,false);assert.equal(JSON.stringify(db).includes(f.code('driver@example.test')),false);
  }finally{await f.close();}
});
test('Five wrong codes lock the challenge; expired codes and universal master codes are rejected',async()=>{
  const f=await fixture();try{
    const email='locked@example.test';await f.request('POST','/api/auth/send-otp',{email});const actual=f.code(email),wrong=actual==='111111'?'222222':'111111';
    let error;for(let i=0;i<5;i++){const response=await f.request('POST','/api/auth/verify-otp',{email,otp:wrong});assert.equal(response.status,400);error=response.body.error;}
    assert.equal((await f.request('POST','/api/auth/verify-otp',{email,otp:actual})).body.error,error);
    assert.equal((await f.request('POST','/api/auth/verify-otp',{email:'never-issued@example.test',otp:'123456'})).status,400);
    f.advance(61000);await f.request('POST','/api/auth/send-otp',{email:'expiry@example.test'});const expired=f.code('expiry@example.test');f.advance(5*60000);
    assert.equal((await f.request('POST','/api/auth/verify-otp',{email:'expiry@example.test',otp:expired})).body.error,error);
  }finally{await f.close();}
});
test('Hourly send limits survive successful logins and wrong-attempt lockout',async()=>{
  const f=await fixture();try{for(let i=0;i<5;i++){await f.login('rate@example.test');f.advance(61000);}assert.equal((await f.request('POST','/api/auth/send-otp',{email:'rate@example.test'})).status,429);assert.equal(f.messages.length,5);}finally{await f.close();}
});
test('Parallel send requests reserve a single SMTP delivery slot',async()=>{
  const f=await fixture({holdSend:true});try{const first=f.request('POST','/api/auth/send-otp',{email:'parallel@example.test'});while(!f.messages.length)await new Promise(r=>setTimeout(r,5));const second=await f.request('POST','/api/auth/send-otp',{email:'parallel@example.test'});assert.equal(second.status,429);f.release();assert.equal((await first).status,200);assert.equal(f.messages.length,1);}finally{f.release();await f.close();}
});
test('Missing SMTP returns 503; failed SMTP returns an error and no usable challenge',async()=>{
  const missing=await fixture({configured:false});try{const r=await missing.request('POST','/api/auth/send-otp',{email:'missing@example.test'});assert.equal(r.status,503);assert.equal(r.body.error,'Email service not configured');}finally{await missing.close();}
  const failed=await fixture({failSend:true});try{assert.equal((await failed.request('POST','/api/auth/send-otp',{email:'failed@example.test'})).status,502);assert.equal((await failed.request('POST','/api/auth/verify-otp',{email:'failed@example.test',otp:failed.code('failed@example.test')})).status,400);}finally{await failed.close();}
});
test('JWT, CORS and roles protect bookings, station writes, email logs and retired config routes',async()=>{
  const f=await fixture();try{
    for(const endpoint of ['/api/bookings','/api/emails'])assert.equal((await f.request('GET',endpoint)).status,401);
    assert.equal((await f.request('GET','/api/bookings',null,'jwt-token-fake')).status,401);
    const driver=await f.login();assert.equal((await f.request('PUT','/api/stations/station-1',{name:'Stolen'},driver.token)).status,403);assert.equal((await f.request('GET','/api/emails',null,driver.token)).status,403);
    const owner=await f.login('owner@example.test');assert.equal(owner.user.role,'station_owner');const admin=await f.login('admin@example.test');assert.equal((await f.request('GET','/api/emails',null,admin.token)).status,200);
    assert.equal((await f.request('PUT','/api/stations/station-1',{name:'Not assigned'},owner.token)).status,403);
    const owned=await f.request('POST','/api/stations',{id:'spoofed-id',owner_id:admin.user.id,name:'Owner station',location:'Delhi',latitude:28.6,longitude:77.2,total_slots:2,available_slots:2,price_per_unit:12},owner.token);assert.equal(owned.status,201);assert.equal(owned.body.owner_id,owner.user.id);assert.notEqual(owned.body.id,'spoofed-id');
    assert.equal((await f.request('POST','/api/mail/config',{SMTP_PASS:'never-save-me'})).status,404);
    assert.equal((await f.request('POST','/api/auth/send-otp',{email:'csrf@example.test'},null,{Origin:'https://evil.example'})).status,403);
    const badRole=jwt.sign({id:driver.user.id,email:driver.user.email,role:'admin'},'a-different-random-signing-secret',{algorithm:'HS256'});assert.equal((await f.request('GET','/api/emails',null,badRole)).status,401);
    const booking=await f.request('POST','/api/bookings',{station_id:'station-1',booking_time:new Date(Date.now()+3600000).toISOString(),charging_duration:30,user_id:admin.user.id,user_email:'attacker@example.test',user_name:'<script>bad</script>'},driver.token);
    assert.equal(booking.status,201);assert.equal(booking.body.booking.user_id,driver.user.id);assert.equal(booking.body.booking.user_email,driver.user.email);assert.equal(f.messages.at(-1).to,driver.user.email);assert.equal(f.messages.at(-1).html.includes('<script>'),false);assert.equal(f.messages.at(-1).html.includes('<img src=x>'),false);
  }finally{await f.close();}
});

test('Hosted OTP bridges only provider-verified identity into local JWT and preserves existing user ID',async()=>{
  const calls=[];let identityEmail='driver@example.test';
  const authFetch=async(url,init)=>{
    const body=init.body?JSON.parse(init.body):null;calls.push({url,body});
    if(url.endsWith('/settings'))return Response.json({external:{email:true},mailer_autoconfirm:false});
    if(url.endsWith('/otp')){assert.equal(body.data.role_type,'driver');return Response.json({});}
    if(url.endsWith('/verify'))return body.token==='654321'?Response.json({access_token:'provider-private-session'}):Response.json({code:'otp_expired'},{status:403});
    assert.equal(init.headers.Authorization,'Bearer provider-private-session');
    return Response.json({id:'provider-id',email:identityEmail,email_confirmed_at:new Date().toISOString(),user_metadata:{role_type:'admin'}});
  };
  const f=await fixture({configured:false,authFetch});try{
    const db=JSON.parse(fs.readFileSync(f.dbFile));db.users.push({id:'existing-local-id',email:'driver@example.test',full_name:'Existing Driver'});fs.writeFileSync(f.dbFile,JSON.stringify(db));
    assert.equal((await f.request('GET','/api/auth/status')).body.provider,'supabase');
    const sent=await f.request('POST','/api/auth/send-otp',{email:' Driver@Example.Test ',role:'admin'});assert.equal(sent.status,200);assert.equal('otp' in sent.body,false);
    assert.equal((await f.request('POST','/api/auth/verify-otp',{email:'driver@example.test',otp:'111111'})).status,400);
    const verified=await f.request('POST','/api/auth/verify-otp',{email:'driver@example.test',otp:'654321'});assert.equal(verified.status,200);assert.equal(verified.body.user.id,'existing-local-id');assert.equal(verified.body.user.role,'driver');assert.equal(JSON.stringify(verified.body).includes('provider-private-session'),false);
    assert.equal((await f.request('GET','/api/auth/me',null,verified.body.token)).status,200);
    assert.equal((await f.request('POST','/api/auth/verify-otp',{email:'driver@example.test',otp:'654321'})).status,400);
    assert.equal((await f.request('POST','/api/auth/send-otp',{email:'driver@example.test'})).status,429);
    await f.request('POST','/api/auth/send-otp',{email:'mismatch@example.test'});
    assert.equal((await f.request('POST','/api/auth/verify-otp',{email:'mismatch@example.test',otp:'654321'})).status,400,'Provider identity must match requested mailbox');
    identityEmail='mismatch@example.test';
    for(let i=0;i<4;i++)await f.request('POST','/api/auth/verify-otp',{email:identityEmail,otp:'111111'});
    const count=calls.length;assert.equal((await f.request('POST','/api/auth/verify-otp',{email:identityEmail,otp:'654321'})).status,400);assert.equal(calls.length,count,'Five failures lock locally');
    await f.request('POST','/api/auth/send-otp',{email:'expiry@example.test'});f.advance(300000);assert.equal((await f.request('POST','/api/auth/verify-otp',{email:'expiry@example.test',otp:'654321'})).status,400);
    assert.equal(f.messages.length,0,'Hosted OTP does not depend on Gmail SMTP');
    assert.equal(fs.readFileSync(f.dbFile,'utf8').includes('provider-private-session'),false);
  }finally{await f.close();}
});

test('Hosted send failures are honest, redacted, and never create a usable login challenge',async()=>{
  let failStatus=429;
  const authFetch=async(url)=>url.endsWith('/settings')?Response.json({external:{email:true},mailer_autoconfirm:false}):Response.json({message:'private upstream detail',code:'over_email_send_rate_limit'},{status:failStatus});
  const f=await fixture({configured:false,authFetch});try{
    const limited=await f.request('POST','/api/auth/send-otp',{email:'limited@example.test'});assert.equal(limited.status,429);assert.equal(JSON.stringify(limited.body).includes('private upstream detail'),false);
    failStatus=500;assert.equal((await f.request('POST','/api/auth/send-otp',{email:'failed@example.test'})).status,502);
    assert.equal((await f.request('POST','/api/auth/verify-otp',{email:'failed@example.test',otp:'654321'})).status,400);
  }finally{await f.close();}
});

test('Hosted auth refuses disabled confirmation, unconfirmed sessions and missing access tokens',async()=>{
  const {createHostedAuth}=require('./hosted-auth.cjs');
  const env={SUPABASE_URL:'https://auth.example.test',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture'};
  const unsafe=createHostedAuth(env,async()=>Response.json({external:{email:true},mailer_autoconfirm:true}));assert.equal((await unsafe.check()).ok,false);
  const missing=createHostedAuth(env,async()=>Response.json({user:{email:'driver@example.test'}}));assert.equal((await missing.verify('driver@example.test','654321')).ok,false);
  const unconfirmed=createHostedAuth(env,async(url)=>Response.json(url.endsWith('/verify')?{access_token:'private'}:{id:'id',email:'driver@example.test'}));assert.equal((await unconfirmed.verify('driver@example.test','654321')).ok,false);
  const offline=createHostedAuth(env,async()=>{throw Error('network private error');});assert.equal((await offline.send('driver@example.test')).status,502);
});

test('Password signup, login and wrong credential handling work securely', async () => {
  const f = await fixture();
  try {
    // 1. Signup new driver
    const signup = await f.request('POST', '/api/auth/signup', {
      email: 'newuser@example.test',
      password: 'mypassword123',
      full_name: 'New Driver',
      phone: '9876543210',
      vehicle_details: 'Tata Tiago EV',
    });
    assert.equal(signup.status, 201);
    assert.equal(signup.body.success, true);
    assert.equal(signup.body.user.role, 'driver');
    assert.ok(signup.body.token);

    // 2. Duplicate signup should fail with 409
    const dup = await f.request('POST', '/api/auth/signup', {
      email: 'newuser@example.test',
      password: 'anotherpassword',
      full_name: 'Duplicate',
    });
    assert.equal(dup.status, 409);

    // 3. Login with correct password
    const loginOk = await f.request('POST', '/api/auth/login', {
      email: 'newuser@example.test',
      password: 'mypassword123',
    });
    assert.equal(loginOk.status, 200);
    assert.equal(loginOk.body.success, true);
    assert.ok(loginOk.body.token);

    // 4. Login with wrong password should fail with 401
    const loginBad = await f.request('POST', '/api/auth/login', {
      email: 'newuser@example.test',
      password: 'wrongpassword',
    });
    assert.equal(loginBad.status, 401);

    // 5. Verify /api/auth/me with returned token
    const me = await f.request('GET', '/api/auth/me', null, loginOk.body.token);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'newuser@example.test');
  } finally {
    await f.close();
  }
});
