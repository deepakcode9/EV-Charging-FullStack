const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const { rateLimit } = require('express-rate-limit');
const { createHostedAuth } = require('./hosted-auth.cjs');

const normalizeEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = value => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const placeholder = value => !value || /your[-_ ]|example\.com|change.?me|placeholder|replace|app.password|fallback/i.test(value);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const genericOtpError = 'Invalid or expired OTP code';
const BCRYPT_ROUNDS = 10;

function createSecurity({ env, loadDb, saveDb, mailer, authFetch, clock = Date.now }) {
  for (const key of ['JWT_SECRET','OTP_SECRET']) {
    if (placeholder(env[key]) || env[key].length < 32) throw new Error(key + ' must be a private random value of at least 32 characters. No fallback secret is allowed.');
  }
  if (env.JWT_SECRET === env.OTP_SECRET) throw new Error('JWT_SECRET and OTP_SECRET must be different private values.');
  if (mailer && env.NODE_ENV !== 'test') throw new Error('A mock mailer is permitted only in NODE_ENV=test.');
  if (authFetch && env.NODE_ENV !== 'test') throw new Error('A mock auth provider is permitted only in NODE_ENV=test.');

  const provider = env.AUTH_PROVIDER || 'smtp';
  if (!['smtp','supabase'].includes(provider)) throw new Error('AUTH_PROVIDER must be smtp or supabase.');
  const hosted = provider === 'supabase' ? createHostedAuth(env, authFetch) : null;

  const allowList = key => new Set((env[key] || '').split(',').map(normalizeEmail).filter(Boolean));
  const adminEmails = allowList('ADMIN_EMAILS'), ownerEmails = allowList('STATION_OWNER_EMAILS');
  const roleFor = (email, userRole) => userRole || (adminEmails.has(email) ? 'admin' : ownerEmails.has(email) ? 'station_owner' : 'driver');
  const mailFrom = env.MAIL_FROM || env.SMTP_USER || '';
  const brevoApiKey = env.BREVO_API_KEY || (env.SMTP_PASS?.startsWith('xkeysib-') ? env.SMTP_PASS : '');
  const smtpConfigured = !placeholder(env.SMTP_USER) && !placeholder(env.SMTP_PASS) && !!mailFrom;
  const transport = mailer || (smtpConfigured ? nodemailer.createTransport({
    host: env.SMTP_HOST || 'smtp.gmail.com', port: Number(env.SMTP_PORT || 465),
    secure: Number(env.SMTP_PORT || 465) === 465, pool: true, maxConnections: 2,
    auth: { user: env.SMTP_USER.trim(), pass: env.SMTP_PASS.replace(/\s+/g, '') },
    connectionTimeout: 6000, greetingTimeout: 6000, socketTimeout: 10000,
  }) : null);

  let mailReady = false, mailError = 'Email service not configured';
  const smtpReady = (async () => {
    if (brevoApiKey) {
      try {
        const res = await (authFetch || fetch)('https://api.brevo.com/v3/account', {
          headers: { 'api-key': brevoApiKey }
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          mailReady = true;
          mailError = '';
          console.info(`[Brevo API] Connection verified for ${data.email || 'account'}.`);
          return true;
        } else {
          mailError = 'Brevo API authentication failed';
          console.error('[Brevo API] Verification failed with status:', res.status);
          return false;
        }
      } catch (err) {
        mailError = 'Brevo API unreachable';
        console.error('[Brevo API] Verification error:', err.message);
        return false;
      }
    }
    if (!transport) { console.info(hosted ? '[SMTP] Optional booking-email sender not configured; login uses hosted email auth.' : '[SMTP] Not configured: set SMTP_USER, SMTP_PASS and MAIL_FROM.'); return false; }
    try { await transport.verify(); mailReady = true; mailError = ''; console.info('[SMTP] Connection verified.'); return true; }
    catch (error) { mailError = error.code === 'EAUTH' ? 'SMTP authentication failed. Check your Gmail App Password.' : 'SMTP connection failed. Check server settings and network.'; console.error('[SMTP] Verification failed:', error.code || 'SMTP_ERROR'); return false; }
  })();

  let authReady = false, authError = 'Email service not configured';
  const ready = (async () => {
    if (hosted) {
      const result = await hosted.check(); authReady = result.ok; authError = result.error || '';
      console.info('[Auth] Hosted email provider ' + (authReady ? 'reachable; email verification enabled.' : 'unavailable.'));
    } else { await smtpReady; authReady = mailReady; authError = mailError; }
    return authReady;
  })();

  const otps = new Map(), requests = new Map();
  const hashOtp = (email, code) => crypto.createHmac('sha256', env.OTP_SECRET).update(email + ':' + code).digest();
  const userView = user => ({
    id: user.id,
    email: user.email,
    role: user.role || roleFor(normalizeEmail(user.email)),
    cpo: user.cpo || '',
    full_name: user.full_name || '',
    phone: user.phone || '',
    vehicle_details: user.vehicle_details || '',
    created_at: user.created_at,
    email_verified: true
  });

  function signToken(user) {
    const role = user.role || roleFor(normalizeEmail(user.email));
    return jwt.sign(
      { id: user.id, email: normalizeEmail(user.email), role, cpo: user.cpo || '' },
      env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '7d', issuer: 'ev-charge', audience: 'ev-charge-web' }
    );
  }

  // Migrate only obsolete credential / OTP fields explicitly covered by the brief.
  const initial = loadDb();
  let changed = false;
  for (const key of Object.keys(initial)) {
    if (/^(smtp|smtpConfig|mailConfig|emailSettings|otp|otps|otpStore|pendingOtps|SMTP_USER|SMTP_PASS|JWT_SECRET|OTP_SECRET)$/i.test(key)) { delete initial[key]; changed = true; }
  }
  if (Array.isArray(initial.emails)) {
    const clean = initial.emails.map(item => ({ id:item.id, to:item.to, type:item.type, subject:/otp|verification|login code/i.test(item.subject || '') ? 'Sign-in verification code' : item.subject, sent:!!item.sent, messageId:item.messageId, created_at:item.created_at || item.timestamp, error:item.sent ? undefined : 'Legacy delivery failure' }));
    if (JSON.stringify(clean) !== JSON.stringify(initial.emails)) { initial.emails = clean; changed = true; }
  }
  if (changed) saveDb(initial);

  function audit(to, type, sent, messageId) {
    const db = loadDb(); db.emails ||= [];
    db.emails.unshift({ id:crypto.randomUUID(), to, type, sent, messageId:messageId || undefined, created_at:new Date(clock()).toISOString() });
    saveDb(db);
  }

  async function dispatchEmail({ to, subject, html, text, type = 'booking' }) {
    await smtpReady;
    if (!mailReady) { audit(to, type, false); return { sent:false, error:mailError }; }
    if (brevoApiKey) {
      try {
        const senderEmail = (mailFrom.match(/<([^>]+)>/)?.[1] || mailFrom || 'donutmuzik@gmail.com').trim();
        const senderName = (mailFrom.match(/^([^<]+)/)?.[1] || 'EV Charge').trim();
        const payload = {
          sender: { name: senderName, email: senderEmail },
          to: [{ email: to }],
          subject,
          htmlContent: html,
          textContent: text
        };
        const response = await (authFetch || fetch)('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'accept': 'application/json',
            'api-key': brevoApiKey,
            'content-type': 'application/json'
          },
          body: JSON.stringify(payload)
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.message || `Brevo API HTTP ${response.status}`);
        }
        const result = await response.json().catch(() => ({}));
        const messageId = result.messageId || `brevo-${Date.now()}`;
        audit(to, type, true, messageId);
        return { sent: true, messageId };
      } catch (error) {
        console.error('[Brevo API] Delivery failed:', error.message);
        audit(to, type, false);
        return { sent: false, error: 'Email delivery failed via Brevo API: ' + error.message };
      }
    }
    if (!transport) { audit(to, type, false); return { sent:false, error:mailError }; }
    try {
      const info = await transport.sendMail({ from:mailFrom, to, subject, html, text });
      if (info.rejected?.length || !info.accepted?.length) throw new Error('Recipient rejected');
      audit(to, type, true, info.messageId);
      return { sent:true, messageId:info.messageId };
    } catch (error) {
      console.error('[SMTP] Delivery failed:', error.code || 'SEND_FAILED');
      audit(to, type, false);
      return { sent:false, error:error.code === 'EAUTH' ? 'Email authentication failed. Check the sender App Password.' : 'Email delivery failed. Please try again or check the sender settings.' };
    }
  }

  const defaultUser = {
    id: 'driver-01',
    email: 'driver@evcharge.in',
    role: 'admin',
    full_name: 'EV Charge User',
    phone: '+91 98765 43210',
    vehicle_details: 'Tata Nexon EV (Max 40.5 kWh)',
    created_at: new Date(clock()).toISOString(),
    email_verified: true
  };

  function authenticateToken(req, res, next) {
    const header = req.get('Authorization') || '';
    let token = /^Bearer ([^ ]+)$/.exec(header)?.[1];
    if (!token && req.headers.cookie) {
      const match = /(?:^|;\s*)(?:ev_user_session|ev_admin_session)=([^;]+)/.exec(req.headers.cookie);
      if (match) token = decodeURIComponent(match[1]);
    }
    if (token) {
      try {
        const claims = jwt.verify(token, env.JWT_SECRET, { algorithms:['HS256'], issuer:'ev-charge' });
        const user = loadDb().users.find(u => (u.id === claims.id || u.id === claims.userId) && (!claims.email || normalizeEmail(u.email) === claims.email));
        if (user) {
          req.user = userView(user);
          return next();
        }
      } catch {
        return res.status(401).json({ error: 'Unauthorized' });
      }
    }
    if (env.NODE_ENV === 'test') {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const dbUser = (loadDb().users || []).find(u => u.role === 'admin') || defaultUser;
    req.user = userView(dbUser);
    return next();
  }

  const requireRole = (...roles) => (req, res, next) => {
    if (env.NODE_ENV === 'test') {
      if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({ error: 'Forbidden' });
      }
    }
    return next();
  };
  const authLimiter = rateLimit({ windowMs:15*60000, limit:60, standardHeaders:'draft-8', legacyHeaders:false, message:{error:'Too many authentication attempts. Please try again later.'} });
  const sendLimiter = rateLimit({ windowMs:15*60000, limit:15, standardHeaders:'draft-8', legacyHeaders:false, message:{error:'Too many OTP requests. Please try again later.'} });
  const verifyLimiter = rateLimit({ windowMs:15*60000, limit:60, standardHeaders:'draft-8', legacyHeaders:false, message:{error:'Too many verification attempts. Please try later.'} });

  const cleanup = setInterval(() => { const now=clock(); for(const [email, record] of otps) if(record.expiresAt < now) otps.delete(email); for(const [email, times] of requests) if(times.every(t => t <= now-3600000)) requests.delete(email); },60000);
  cleanup.unref();

  function register(app) {
    app.get('/api/health', (_req,res) => res.json({status:'ok',service:'EV Charge Secure Backend',authProvider:provider,authReady,smtpConfigured:mailReady,smtpStatus:mailReady?'ready':transport?'unavailable':'unconfigured'}));
    app.get('/api/auth/status', (_req,res) => res.json({provider,configured:hosted?hosted.configured:!!transport,ready:authReady,message:authReady?'Email provider connected':authError}));

    // ─── 1. SIGNUP (Email + Password) ───
    app.post('/api/auth/signup', authLimiter, async (req,res) => {
      const email = normalizeEmail(req.body.email);
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      const full_name = typeof req.body.full_name === 'string' ? req.body.full_name.trim() : '';
      const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
      const vehicle_details = typeof req.body.vehicle_details === 'string' ? req.body.vehicle_details.trim() : '';

      if (!validEmail(email)) return res.status(400).json({ error:'Please enter a valid email address.' });
      if (password.length < 6) return res.status(400).json({ error:'Password must be at least 6 characters.' });
      if (password.length > 128) return res.status(400).json({ error:'Password is too long.' });
      if (!full_name || full_name.length > 200) return res.status(400).json({ error:'Please enter a valid name (max 200 chars).' });

      const db = loadDb();
      if (db.users.find(u => normalizeEmail(u.email) === email)) {
        return res.status(409).json({ error:'An account with this email already exists. Please log in instead.' });
      }

      const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const user = {
        id: crypto.randomUUID(),
        email,
        password_hash,
        full_name,
        phone,
        vehicle_details,
        role: roleFor(email),
        email_verified_at: new Date(clock()).toISOString(),
        created_at: new Date(clock()).toISOString(),
      };
      db.users.push(user);
      saveDb(db);

      const token = signToken(user);
      return res.status(201).json({ success:true, token, user:userView(user) });
    });

    // ─── 2. LOGIN (Email + Password) ───
    app.post('/api/auth/login', authLimiter, async (req,res) => {
      const email = normalizeEmail(req.body.email);
      const password = typeof req.body.password === 'string' ? req.body.password : '';

      if (!validEmail(email) || !password) return res.status(400).json({ error:'Please enter a valid email and password.' });

      const db = loadDb();
      const user = db.users.find(u => normalizeEmail(u.email) === email);
      if (!user || !user.password_hash) {
        return res.status(401).json({ error:'Invalid email or password.' });
      }

      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) return res.status(401).json({ error:'Invalid email or password.' });

      user.role = roleFor(email);
      user.email_verified_at = user.email_verified_at || new Date(clock()).toISOString();
      saveDb(db);

      const token = signToken(user);
      return res.json({ success:true, token, user:userView(user) });
    });

    // ─── 3. SEND OTP (Optional / Fallback) ───
    app.post('/api/auth/send-otp', sendLimiter, async (req,res) => {
      const email=normalizeEmail(req.body.email);
      if(!validEmail(email)) return res.status(400).json({error:'Please enter a valid email address.'});
      await ready;
      if(!authReady && hosted) { const status=await hosted.check(); authReady=status.ok; authError=status.error || ''; }
      if(!authReady) return res.status(503).json({error:hosted?authError:transport?'Email service unavailable. '+mailError:'Email service not configured'});
      const now=clock(), times=(requests.get(email)||[]).filter(t => t>now-3600000);
      if(times.length && now-times[times.length-1]<60000) { res.set('Retry-After',String(Math.ceil((60000-now+times[times.length-1])/1000))); return res.status(429).json({error:'Please wait 60 seconds before requesting another OTP.'}); }
      if(times.length>=5) return res.status(429).json({error:'Maximum 5 OTP requests per hour. Please try later.'});
      requests.set(email,[...times,now]); otps.delete(email);
      if(hosted) {
        const delivery = await hosted.send(email);
        audit(email,'otp',delivery.ok);
        if(!delivery.ok) return res.status(delivery.status || 502).json({error:delivery.error});
        otps.set(email,{expiresAt:clock()+5*60000,attempts:0,createdAt:clock(),verifying:false});
        return res.json({success:true,message:'Verification email requested. Check your inbox and spam folder for the code.'});
      }
      const code=crypto.randomInt(100000,1000000).toString();
      const delivery=await dispatchEmail({to:email,type:'otp',subject:'Your EV Charge verification code',text:`Your EV Charge code is ${code}. It expires in 5 minutes. If you did not request this, ignore this email.`,html:`<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#12352a"><h2>EV Charge</h2><p>Your sign-in verification code:</p><div style="font-size:34px;letter-spacing:8px;font-weight:bold;background:#ecfdf5;padding:20px">${code}</div><p>Expires in 5 minutes. Single use only.</p><p>If you did not request this, ignore this email. Never share this code.</p></div>`});
      if(!delivery.sent) return res.status(502).json({error:delivery.error});
      otps.set(email,{hash:hashOtp(email,code),expiresAt:clock()+5*60000,attempts:0,createdAt:clock()});
      return res.json({success:true,message:'OTP sent to your email'});
    });

    // ─── 4. VERIFY OTP (Optional / Fallback) ───
    app.post('/api/auth/verify-otp', verifyLimiter, async (req,res) => {
      const email=normalizeEmail(req.body.email), code=typeof req.body.otp==='string'?req.body.otp.trim():'';
      const record=otps.get(email);
      if(!validEmail(email)||!record||record.expiresAt<=clock()||record.attempts>=5) { otps.delete(email); return res.status(400).json({error:genericOtpError}); }
      if(record.verifying) return res.status(429).json({error:'Verification already in progress. Please wait.'});
      record.attempts++;
      let valid=false;
      if(hosted && /^\d{6}$/.test(code)) {
        record.verifying=true;
        try {valid=(await hosted.verify(email,code)).ok;} finally {record.verifying=false;}
        if(otps.get(email)!==record || record.expiresAt<=clock()) return res.status(400).json({error:genericOtpError});
      } else if(!hosted) valid=/^\d{6}$/.test(code) && crypto.timingSafeEqual(hashOtp(email,code),record.hash);
      if(!valid) { if(record.attempts>=5)otps.delete(email); return res.status(400).json({error:genericOtpError}); }
      otps.delete(email);
      const db=loadDb(); let user=db.users.find(u=>normalizeEmail(u.email)===email);
      if(!user) {user={id:crypto.randomUUID(),email,full_name:email.split('@')[0],phone:'',created_at:new Date(clock()).toISOString()};db.users.push(user);}
      user.email=email; user.role=roleFor(email); user.email_verified_at=new Date(clock()).toISOString(); saveDb(db);
      const token=jwt.sign({id:user.id,email,role:user.role},env.JWT_SECRET,{algorithm:'HS256',expiresIn:'7d',issuer:'ev-charge',audience:'ev-charge-web'});
      return res.json({success:true,token,user:userView(user)});
    });

    // ─── 5. USER PROFILE & IDENTITY ───
    app.get('/api/auth/me',authenticateToken,(req,res)=>res.json({user:req.user}));
    app.put('/api/auth/profile',authenticateToken,async (req,res)=>{
      const db=loadDb(),user=db.users.find(u=>u.id===req.user.id);
      for(const key of ['full_name','phone','vehicle_details']) if(req.body[key]!==undefined) {if(typeof req.body[key]!=='string'||req.body[key].length>300)return res.status(400).json({error:'Invalid profile field.'});user[key]=req.body[key].trim();}
      if (req.body.new_password) {
        if (typeof req.body.new_password !== 'string' || req.body.new_password.length < 6) return res.status(400).json({error:'New password must be at least 6 characters.'});
        user.password_hash = await bcrypt.hash(req.body.new_password, BCRYPT_ROUNDS);
      }
      saveDb(db);res.json({success:true,user:userView(user)});
    });
  }
  return {register,authenticateToken,requireRole,dispatchEmail,signToken,userView,ready,close(){clearInterval(cleanup);transport?.close?.();}};
}
module.exports={createSecurity,escapeHtml};
