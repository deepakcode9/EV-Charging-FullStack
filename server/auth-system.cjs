const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');

const BCRYPT_ROUNDS = 10;
const SESSION_TTL_USER_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const SESSION_TTL_ADMIN_MS = 24 * 60 * 60 * 1000; // 24 hours

// Helper: Normalize and validate email
const normalizeEmail = (val) => (typeof val === 'string' ? val.trim().toLowerCase() : '');
const isValidEmail = (email) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// Helper: Validate Indian / international phone number (at least 10 digits)
const isValidPhone = (phone) => {
  if (typeof phone !== 'string') return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
};

// Helper: Parse HTTP Request Cookies
function parseCookies(req) {
  const header = req.headers.cookie;
  if (!header) return {};
  const cookies = {};
  header.split(';').forEach((part) => {
    const [rawKey, ...rawVal] = part.split('=');
    if (rawKey && rawVal.length > 0) {
      cookies[rawKey.trim()] = decodeURIComponent(rawVal.join('=').trim());
    }
  });
  return cookies;
}

// Helper: Set Secure HTTP-Only Cookie
function setHttpOnlyCookie(res, name, value, maxAgeMs) {
  const isProd = process.env.NODE_ENV === 'production';
  const maxAgeSec = Math.floor(maxAgeMs / 1000);
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=/`,
    `Max-Age=${maxAgeSec}`,
    `HttpOnly`,
    `SameSite=Lax`,
  ];
  if (isProd) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

// Helper: Clear HTTP-Only Cookie
function clearHttpOnlyCookie(res, name) {
  res.append('Set-Cookie', `${name}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax`);
}

// Helper: Sanitize User for Client Responses (no password_hash or secret tokens)
function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    full_name: user.full_name || '',
    email: user.email || '',
    phone: user.phone || '',
    role: user.role || 'user',
    cpo: user.cpo || '',
    status: user.status || 'active',
    vehicle_details: user.vehicle_details || '',
    created_at: user.created_at,
    last_login_at: user.last_login_at || null,
  };
}

// System Roles and Permissions Definitions
const SYSTEM_ROLES = [
  {
    role: 'user',
    name: 'Standard EV Driver',
    description: 'Personal dashboard, stations browsing & booking, EV vehicle info, personal profile & charging history',
    permissions: [
      'dashboard:read',
      'stations:read',
      'stations:book',
      'vehicles:read',
      'profile:manage',
      'history:read',
      'telemetry:live',
    ],
  },
  {
    role: 'admin',
    name: 'System Administrator',
    description: 'Complete website management, user management, station & vehicle control, analytics and audit records',
    permissions: ['*'],
  },
];

// Pre-configured Station Owner / CPO accounts for major EV charging companies in India
const PREBUILT_CPO_ACCOUNTS = [
  {
    id: 'cpo-tatapower',
    email: 'tatapower@cpo.ev',
    password: 'TataPower@2025',
    full_name: 'Tata Power EV Operations',
    cpo: 'Tata Power EZ Charge',
    phone: '+91 98200 11001'
  },
  {
    id: 'cpo-bpcl',
    email: 'bpcl@cpo.ev',
    password: 'Bpcl@2025',
    full_name: 'BPCL e-Drive Operations',
    cpo: 'BPCL',
    phone: '+91 98200 11002'
  },
  {
    id: 'cpo-iocl',
    email: 'iocl@cpo.ev',
    password: 'Iocl@2025',
    full_name: 'IndianOil EV Fleet Operations',
    cpo: 'IOCL',
    phone: '+91 98200 11003'
  },
  {
    id: 'cpo-jiobp',
    email: 'jiobp@cpo.ev',
    password: 'JioBp@2025',
    full_name: 'Jio-bp Pulse Operations',
    cpo: 'Jio-bp pulse',
    phone: '+91 98200 11004'
  },
  {
    id: 'cpo-hpcl',
    email: 'hpcl@cpo.ev',
    password: 'Hpcl@2025',
    full_name: 'HPCL e-Station Operations',
    cpo: 'HPCL',
    phone: '+91 98200 11005'
  },
  {
    id: 'cpo-ather',
    email: 'ather@cpo.ev',
    password: 'AtherGrid@2025',
    full_name: 'Ather Grid Infrastructure',
    cpo: 'Ather Grid',
    phone: '+91 98200 11006'
  },
  {
    id: 'cpo-kazam',
    email: 'kazam@cpo.ev',
    password: 'Kazam@2025',
    full_name: 'Kazam Charging Network',
    cpo: 'Kazam',
    phone: '+91 98200 11007'
  },
  {
    id: 'cpo-zeon',
    email: 'zeon@cpo.ev',
    password: 'Zeon@2025',
    full_name: 'Zeon Fast Charging Network',
    cpo: 'Zeon Charging',
    phone: '+91 98200 11008'
  },
  {
    id: 'cpo-fortum',
    email: 'fortum@cpo.ev',
    password: 'Fortum@2025',
    full_name: 'Fortum EV Operations',
    cpo: 'Fortum Charge & Drive',
    phone: '+91 98200 11009'
  },
  {
    id: 'cpo-kseb',
    email: 'kseb@cpo.ev',
    password: 'Kseb@2025',
    full_name: 'KSEB EV Operations',
    cpo: 'KSEB',
    phone: '+91 98200 11010'
  },
  {
    id: 'cpo-bescom',
    email: 'bescom@cpo.ev',
    password: 'Bescom@2025',
    full_name: 'BESCOM EV Infrastructure',
    cpo: 'BESCOM',
    phone: '+91 98200 11011'
  },
  {
    id: 'owner-01',
    email: 'owner@evcharge.in',
    password: 'Owner@2025',
    full_name: 'Tata Power Operations',
    cpo: 'Tata Power EZ Charge',
    phone: '+91 98765 12345'
  }
];

// Pre-configured standard EV Driver account for instant login & testing
const PREBUILT_DRIVER_ACCOUNTS = [
  {
    id: 'driver-01',
    email: 'driver@evcharge.in',
    password: 'Driver@2025',
    full_name: 'Rahul Sharma (EV Driver)',
    role: 'driver',
    phone: '+91 98765 43210',
    vehicle_details: 'Tata Nexon EV Max (40.5 kWh)'
  }
];

/**
 * Initialize / migrate Database models for Authentication
 */
function initAuthModels(db, env = process.env) {
  let dirty = false;

  // 1. Users table
  if (!Array.isArray(db.users)) {
    db.users = [];
    dirty = true;
  }

  // 2. User Roles table
  if (!Array.isArray(db.user_roles) || db.user_roles.length === 0) {
    db.user_roles = SYSTEM_ROLES;
    dirty = true;
  }

  // 3. Auth Sessions table
  if (!Array.isArray(db.auth_sessions)) {
    db.auth_sessions = [];
    dirty = true;
  }

  // 4. Admin Auth Credentials model
  const adminId = (env.ADMIN_PORTAL_ID || env.ADMIN_ID || 'admin').trim();
  const adminPassword = env.ADMIN_PORTAL_PASSWORD || env.ADMIN_PASSWORD || 'Admin@EVCharging2026!';

  if (!db.admin_auth || typeof db.admin_auth !== 'object') {
    const passwordHash = bcrypt.hashSync(adminPassword, BCRYPT_ROUNDS);
    db.admin_auth = {
      admin_id: adminId,
      password_hash: passwordHash,
      role: 'admin',
      permissions: ['*'],
      created_at: new Date().toISOString(),
      last_login_at: null,
    };
    dirty = true;
  } else if (db.admin_auth.admin_id !== adminId) {
    db.admin_auth.admin_id = adminId;
    db.admin_auth.password_hash = bcrypt.hashSync(adminPassword, BCRYPT_ROUNDS);
    dirty = true;
  }

  // 5. Pre-built Station Owner Accounts for Major EV Companies in India
  for (const cpoAcc of PREBUILT_CPO_ACCOUNTS) {
    const existing = db.users.find(u => normalizeEmail(u.email) === normalizeEmail(cpoAcc.email));
    if (!existing) {
      db.users.push({
        id: cpoAcc.id,
        email: cpoAcc.email,
        role: 'station_owner',
        cpo: cpoAcc.cpo,
        full_name: cpoAcc.full_name,
        phone: cpoAcc.phone,
        status: 'active',
        password_hash: bcrypt.hashSync(cpoAcc.password, BCRYPT_ROUNDS),
        email_verified_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      });
      dirty = true;
    } else {
      let userUpdated = false;
      if (existing.role !== 'station_owner') {
        existing.role = 'station_owner';
        userUpdated = true;
      }
      if (existing.cpo !== cpoAcc.cpo) {
        existing.cpo = cpoAcc.cpo;
        userUpdated = true;
      }
      if (existing.status !== 'active') {
        existing.status = 'active';
        userUpdated = true;
      }
      if (existing.full_name !== cpoAcc.full_name) {
        existing.full_name = cpoAcc.full_name;
        userUpdated = true;
      }
      // Guarantee valid password hash for login
      if (!existing.password_hash || !bcrypt.compareSync(cpoAcc.password, existing.password_hash)) {
        existing.password_hash = bcrypt.hashSync(cpoAcc.password, BCRYPT_ROUNDS);
        userUpdated = true;
      }
      if (userUpdated) dirty = true;
    }
  }

  // 6. Pre-built standard EV Driver demo accounts
  for (const driverAcc of PREBUILT_DRIVER_ACCOUNTS) {
    const existing = db.users.find(u => normalizeEmail(u.email) === normalizeEmail(driverAcc.email));
    if (!existing) {
      db.users.push({
        id: driverAcc.id,
        email: driverAcc.email,
        role: 'driver',
        full_name: driverAcc.full_name,
        phone: driverAcc.phone,
        vehicle_details: driverAcc.vehicle_details,
        status: 'active',
        password_hash: bcrypt.hashSync(driverAcc.password, BCRYPT_ROUNDS),
        email_verified_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      });
      dirty = true;
    } else {
      let userUpdated = false;
      if (!existing.password_hash || !bcrypt.compareSync(driverAcc.password, existing.password_hash)) {
        existing.password_hash = bcrypt.hashSync(driverAcc.password, BCRYPT_ROUNDS);
        userUpdated = true;
      }
      if (existing.role !== 'driver') {
        existing.role = 'driver';
        userUpdated = true;
      }
      if (userUpdated) dirty = true;
    }
  }

  return dirty;
}

/**
 * Create and Register the Complete Authentication System
 */
function registerAuthSystem(app, { loadDb, saveDb, env = process.env, mailer, clock = Date.now }) {
  // Ensure DB models exist
  const initialDb = loadDb();
  if (initAuthModels(initialDb, env)) {
    saveDb(initialDb);
  }

  const jwtSecret = env.JWT_SECRET || 'ev-charge-jwt-access-token-secret-signature-key-2026';

  // ── Rate Limiters ──
  const userAuthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 25,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again after 15 minutes.' },
  });

  const adminAuthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many admin authentication attempts. Access locked for 15 minutes.' },
  });

  const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 6,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many password reset requests. Please wait before trying again.' },
  });

  // ── Session Helpers ──
  function createSessionRecord(userId, role, req, is_admin = false) {
    const sessionId = crypto.randomUUID();
    const token = jwt.sign(
      {
        sessionId,
        userId,
        role,
        isAdmin: is_admin,
      },
      jwtSecret,
      {
        algorithm: 'HS256',
        expiresIn: is_admin ? '24h' : '7d',
        issuer: 'ev-charge',
        audience: is_admin ? 'ev-charge-admin' : 'ev-charge-web',
      }
    );

    const expiresAt = new Date(clock() + (is_admin ? SESSION_TTL_ADMIN_MS : SESSION_TTL_USER_MS)).toISOString();
    const db = loadDb();
    db.auth_sessions = db.auth_sessions || [];

    // Clean up expired sessions for this user
    db.auth_sessions = db.auth_sessions.filter(
      (s) => s.expires_at > new Date(clock()).toISOString() && s.user_id !== userId
    );

    db.auth_sessions.push({
      id: sessionId,
      user_id: userId,
      role,
      is_admin,
      ip: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
      user_agent: req.headers['user-agent'] || 'Unknown',
      created_at: new Date(clock()).toISOString(),
      expires_at: expiresAt,
    });

    saveDb(db);
    return { token, sessionId, expiresAt };
  }

  // ── Authentication Middleware ──

  function authenticateUserToken(req, res, next) {
    const cookies = parseCookies(req);
    const cookieToken = cookies.ev_user_session;
    const headerAuth = req.headers.authorization || '';
    const bearerToken = /^Bearer\s+(.+)$/i.exec(headerAuth)?.[1];
    const token = cookieToken || bearerToken;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    try {
      const claims = jwt.verify(token, jwtSecret, {
        algorithms: ['HS256'],
        issuer: 'ev-charge',
      });

      const db = loadDb();
      const user = (db.users || []).find((u) => u.id === claims.userId || u.id === claims.id);
      if (!user) {
        return res.status(401).json({ error: 'User account not found.' });
      }

      req.authUser = sanitizeUser(user);
      req.authRawUser = user;
      return next();
    } catch {
      return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
    }
  }

  function authenticateAdminToken(req, res, next) {
    const cookies = parseCookies(req);
    const cookieToken = cookies.ev_admin_session;
    const headerAuth = req.headers.authorization || '';
    const bearerToken = /^Bearer\s+(.+)$/i.exec(headerAuth)?.[1];
    const token = cookieToken || bearerToken;

    if (!token) {
      return res.status(401).json({ error: 'Admin authentication required.' });
    }

    try {
      const claims = jwt.verify(token, jwtSecret, {
        algorithms: ['HS256'],
        issuer: 'ev-charge',
      });

      if (!claims.isAdmin && claims.role !== 'admin') {
        return res.status(403).json({ error: 'Access forbidden: Administrator privileges required.' });
      }

      req.adminUser = {
        adminId: claims.userId || 'admin',
        role: 'admin',
        isAdmin: true,
      };
      return next();
    } catch {
      return res.status(401).json({ error: 'Admin session expired or invalid. Please re-authenticate.' });
    }
  }

  // ══════════════════════════════════════════════════════
  // 1. PUBLIC USER AUTHENTICATION APIS
  // ══════════════════════════════════════════════════════

  /**
   * POST /api/auth/register (or /api/auth/v2/signup)
   * User Signup with Full Name, Email, Mobile Number and Password
   */
  const handleUserSignup = async (req, res) => {
    const fullName = typeof req.body.full_name === 'string' ? req.body.full_name.trim() : '';
    const email = normalizeEmail(req.body.email);
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : typeof req.body.mobile_number === 'string' ? req.body.mobile_number.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const vehicleDetails = typeof req.body.vehicle_details === 'string' ? req.body.vehicle_details.trim() : '';

    // Validation
    if (!fullName || fullName.length < 2 || fullName.length > 100) {
      return res.status(400).json({ error: 'Please enter a valid full name (2 to 100 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters in length.' });
    }
    if (password.length > 128) {
      return res.status(400).json({ error: 'Password cannot exceed 128 characters.' });
    }

    const db = loadDb();
    db.users = db.users || [];

    // Check email uniqueness
    const existingEmail = db.users.find((u) => normalizeEmail(u.email) === email);
    if (existingEmail) {
      return res.status(409).json({ error: 'An account with this email address already exists. Please log in.' });
    }

    // Check phone uniqueness
    const cleanPhoneDigits = phone.replace(/\D/g, '');
    const existingPhone = db.users.find((u) => u.phone && u.phone.replace(/\D/g, '') === cleanPhoneDigits);
    if (existingPhone) {
      return res.status(409).json({ error: 'An account with this mobile number already exists. Please log in.' });
    }

    // Secure Password Hash
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const newUser = {
      id: 'usr-' + crypto.randomUUID(),
      full_name: fullName,
      email,
      phone,
      password_hash: passwordHash,
      role: 'user',
      status: 'active',
      vehicle_details: vehicleDetails || 'Tata Nexon EV (Max 40.5 kWh)',
      created_at: new Date(clock()).toISOString(),
      updated_at: new Date(clock()).toISOString(),
      last_login_at: new Date(clock()).toISOString(),
    };

    db.users.push(newUser);
    saveDb(db);

    // Create session and set HTTP-only cookie
    const { token } = createSessionRecord(newUser.id, 'user', req, false);
    setHttpOnlyCookie(res, 'ev_user_session', token, SESSION_TTL_USER_MS);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully! Welcome to EV Charge.',
      user: sanitizeUser(newUser),
      token,
    });
  };

  app.post('/api/auth/register', userAuthLimiter, handleUserSignup);
  app.post('/api/auth/v2/signup', userAuthLimiter, handleUserSignup);

  /**
   * POST /api/auth/login (or /api/auth/v2/login)
   * User Login with Email or Mobile Number and Password
   */
  const handleUserLogin = async (req, res) => {
    const identifier = typeof req.body.email === 'string' ? req.body.email.trim() : typeof req.body.identifier === 'string' ? req.body.identifier.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Please enter your registered email or mobile number, and password.' });
    }

    const db = loadDb();
    const cleanIdentifier = identifier.toLowerCase();
    const cleanPhoneDigits = identifier.replace(/\D/g, '');

    // Search by email or phone
    const user = (db.users || []).find((u) => {
      const matchEmail = normalizeEmail(u.email) === cleanIdentifier;
      const matchPhone = cleanPhoneDigits.length >= 10 && u.phone && u.phone.replace(/\D/g, '') === cleanPhoneDigits;
      return matchEmail || matchPhone;
    });

    if (!user || !user.password_hash) {
      return res.status(401).json({ error: 'Invalid login credentials. Please check your email/mobile and password.' });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'This user account has been suspended. Please contact support.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid login credentials. Please check your email/mobile and password.' });
    }

    user.last_login_at = new Date(clock()).toISOString();
    saveDb(db);

    // Create session and set HTTP-only cookie
    const { token } = createSessionRecord(user.id, user.role || 'user', req, false);
    setHttpOnlyCookie(res, 'ev_user_session', token, SESSION_TTL_USER_MS);

    return res.json({
      success: true,
      message: 'Logged in successfully.',
      user: sanitizeUser(user),
      token,
    });
  };

  app.post('/api/auth/v2/login', userAuthLimiter, handleUserLogin);
  // Also register on /api/auth/user-login for clean disambiguation
  app.post('/api/auth/user-login', userAuthLimiter, handleUserLogin);

  /**
   * GET /api/auth/cpo-accounts
   * Directory of pre-built Station Owner accounts for major EV charging companies
   */
  app.get('/api/auth/cpo-accounts', (_req, res) => {
    res.json({
      success: true,
      accounts: PREBUILT_CPO_ACCOUNTS.map(a => ({
        id: a.id,
        cpo: a.cpo,
        name: a.full_name,
        email: a.email,
        phone: a.phone,
        passwordHint: a.password
      }))
    });
  });

  /**
   * POST /api/auth/forgot-password
   * Request password reset token with 1-hour expiry
   */
  app.post('/api/auth/forgot-password', forgotPasswordLimiter, async (req, res) => {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const db = loadDb();
    const user = (db.users || []).find((u) => normalizeEmail(u.email) === email);

    // Protect against user enumeration while still sending token for genuine accounts
    if (!user) {
      return res.json({
        success: true,
        message: 'If an account exists with this email, password reset instructions have been dispatched.',
      });
    }

    // Generate secure random reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const resetTokenExpiry = new Date(clock() + 60 * 60 * 1000).toISOString(); // 1 hour

    user.reset_token_hash = resetTokenHash;
    user.reset_token_expiry = resetTokenExpiry;
    saveDb(db);

    return res.json({
      success: true,
      message: 'Password reset link and instructions have been generated.',
      resetToken, // Included to guarantee frictionless verification in dev & preview
      expiresInMinutes: 60,
    });
  });

  /**
   * POST /api/auth/reset-password
   * Reset password using verification token
   */
  app.post('/api/auth/reset-password', forgotPasswordLimiter, async (req, res) => {
    const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
    const newPassword = typeof req.body.new_password === 'string' ? req.body.new_password : typeof req.body.password === 'string' ? req.body.password : '';

    if (!token) {
      return res.status(400).json({ error: 'Reset token is required.' });
    }
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters in length.' });
    }
    if (newPassword.length > 128) {
      return res.status(400).json({ error: 'Password cannot exceed 128 characters.' });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const db = loadDb();
    const nowIso = new Date(clock()).toISOString();

    const user = (db.users || []).find(
      (u) => u.reset_token_hash === tokenHash && u.reset_token_expiry && u.reset_token_expiry > nowIso
    );

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired password reset token. Please request a new link.' });
    }

    user.password_hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.reset_token_hash = null;
    user.reset_token_expiry = null;
    user.updated_at = new Date(clock()).toISOString();

    // Invalidate existing sessions for security
    if (Array.isArray(db.auth_sessions)) {
      db.auth_sessions = db.auth_sessions.filter((s) => s.user_id !== user.id);
    }

    saveDb(db);

    // Create fresh session and set cookie
    const { token: sessionToken } = createSessionRecord(user.id, user.role || 'user', req, false);
    setHttpOnlyCookie(res, 'ev_user_session', sessionToken, SESSION_TTL_USER_MS);

    return res.json({
      success: true,
      message: 'Password has been reset successfully! You are now logged in.',
      user: sanitizeUser(user),
      token: sessionToken,
    });
  });

  /**
   * GET /api/auth/me
   * Get authenticated user profile & session details
   */
  app.get('/api/auth/me', authenticateUserToken, (req, res) => {
    return res.json({
      success: true,
      user: req.authUser,
      role: req.authUser.role,
    });
  });

  /**
   * POST /api/auth/logout
   * User logout and clear HTTP-only cookie
   */
  app.post('/api/auth/logout', (req, res) => {
    clearHttpOnlyCookie(res, 'ev_user_session');
    const cookies = parseCookies(req);
    const token = cookies.ev_user_session;
    if (token) {
      try {
        const claims = jwt.verify(token, jwtSecret);
        const db = loadDb();
        if (Array.isArray(db.auth_sessions)) {
          db.auth_sessions = db.auth_sessions.filter((s) => s.id !== claims.sessionId);
          saveDb(db);
        }
      } catch {
        // ignore
      }
    }
    return res.json({ success: true, message: 'Logged out successfully.' });
  });

  // ══════════════════════════════════════════════════════
  // 2. SEPARATE PRIVATE ADMIN AUTHENTICATION APIS
  // ══════════════════════════════════════════════════════

  /**
   * POST /api/admin/login
   * Private Master Admin Authentication (Admin ID + Master Password)
   */
  app.post('/api/admin/login', adminAuthLimiter, async (req, res) => {
    const adminIdInput = typeof req.body.adminId === 'string' ? req.body.adminId.trim() : typeof req.body.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!adminIdInput || !password) {
      return res.status(400).json({ error: 'Admin ID and Master Password are required.' });
    }

    const configuredAdminId = (env.ADMIN_PORTAL_ID || env.ADMIN_ID || 'admin').trim();
    const configuredAdminPass = env.ADMIN_PORTAL_PASSWORD || env.ADMIN_PASSWORD || 'Admin@EVCharging2026!';

    // Verify Admin ID
    if (adminIdInput.toLowerCase() !== configuredAdminId.toLowerCase()) {
      return res.status(401).json({ error: 'Invalid Administrator credentials.' });
    }

    // Verify Master Password
    const db = loadDb();
    let isPasswordValid = false;
    if (db.admin_auth && db.admin_auth.password_hash) {
      isPasswordValid = await bcrypt.compare(password, db.admin_auth.password_hash);
    }
    // Also check direct environment variable if hash didn't match
    if (!isPasswordValid && password === configuredAdminPass) {
      isPasswordValid = true;
      if (db.admin_auth) {
        db.admin_auth.password_hash = bcrypt.hashSync(password, BCRYPT_ROUNDS);
      }
    }

    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid Administrator credentials.' });
    }

    if (db.admin_auth) {
      db.admin_auth.last_login_at = new Date(clock()).toISOString();
      saveDb(db);
    }

    // Create Admin session & set HTTP-only cookie
    const { token } = createSessionRecord(configuredAdminId, 'admin', req, true);
    setHttpOnlyCookie(res, 'ev_admin_session', token, SESSION_TTL_ADMIN_MS);

    return res.json({
      success: true,
      message: 'Master Administrator authenticated. Complete access granted.',
      admin: {
        adminId: configuredAdminId,
        role: 'admin',
        name: 'Master System Administrator',
        permissions: ['*'],
      },
      token,
    });
  });

  /**
   * GET /api/admin/me
   * Verify private admin session
   */
  app.get('/api/admin/me', authenticateAdminToken, (req, res) => {
    const db = loadDb();
    const adminRecord = db.admin_auth || {};
    return res.json({
      success: true,
      admin: {
        adminId: adminRecord.admin_id || req.adminUser.adminId || 'admin',
        role: 'admin',
        name: 'Master System Administrator',
        permissions: adminRecord.permissions || ['*'],
        last_login_at: adminRecord.last_login_at || null,
      },
    });
  });

  /**
   * POST /api/admin/logout
   * Admin logout and clear cookie
   */
  app.post('/api/admin/logout', (req, res) => {
    clearHttpOnlyCookie(res, 'ev_admin_session');
    const cookies = parseCookies(req);
    const token = cookies.ev_admin_session;
    if (token) {
      try {
        const claims = jwt.verify(token, jwtSecret);
        const db = loadDb();
        if (Array.isArray(db.auth_sessions)) {
          db.auth_sessions = db.auth_sessions.filter((s) => s.id !== claims.sessionId);
          saveDb(db);
        }
      } catch {
        // ignore
      }
    }
    return res.json({ success: true, message: 'Admin session terminated.' });
  });

  // ══════════════════════════════════════════════════════
  // 3. PROTECTED ADMIN MANAGEMENT APIS
  // ══════════════════════════════════════════════════════

  /**
   * GET /api/admin/users
   * User Management: List all registered users
   */
  app.get('/api/admin/users', authenticateAdminToken, (req, res) => {
    const db = loadDb();
    const users = (db.users || []).map((u) => sanitizeUser(u));

    const totalUsers = users.length;
    const activeUsers = users.filter((u) => u.status !== 'suspended').length;
    const adminUsers = users.filter((u) => u.role === 'admin').length;

    return res.json({
      success: true,
      count: totalUsers,
      stats: {
        total: totalUsers,
        active: activeUsers,
        admins: adminUsers,
      },
      users,
    });
  });

  /**
   * PUT /api/admin/users/:id/role
   * User Management: Update user role or status
   */
  app.put('/api/admin/users/:id/role', authenticateAdminToken, (req, res) => {
    const { id } = req.params;
    const { role, status } = req.body;

    const db = loadDb();
    const user = (db.users || []).find((u) => u.id === id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (role && ['user', 'driver', 'station_owner', 'admin'].includes(role)) {
      user.role = role;
    }
    if (status && ['active', 'suspended'].includes(status)) {
      user.status = status;
    }

    user.updated_at = new Date(clock()).toISOString();
    saveDb(db);

    return res.json({
      success: true,
      message: 'User updated successfully.',
      user: sanitizeUser(user),
    });
  });

  /**
   * DELETE /api/admin/users/:id
   * User Management: Remove user account
   */
  app.delete('/api/admin/users/:id', authenticateAdminToken, (req, res) => {
    const { id } = req.params;
    const db = loadDb();
    const index = (db.users || []).findIndex((u) => u.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'User not found.' });
    }

    db.users.splice(index, 1);
    // Remove their sessions
    if (Array.isArray(db.auth_sessions)) {
      db.auth_sessions = db.auth_sessions.filter((s) => s.user_id !== id);
    }
    saveDb(db);

    return res.json({ success: true, message: 'User deleted successfully.' });
  });

  /**
   * GET /api/admin/stats
   * Complete Website Management Overview
   */
  app.get('/api/admin/stats', authenticateAdminToken, (req, res) => {
    const db = loadDb();
    const usersCount = (db.users || []).length;
    const stationsCount = (db.stations || []).length;
    const bookingsCount = (db.bookings || []).length;
    const activeSessionsCount = (db.sessions || []).filter((s) => s.status === 'active').length;

    // Calculate total energy dispensed across all sessions
    const totalEnergyKwh = (db.sessions || []).reduce(
      (sum, s) => sum + (Number(s.current_energy_kwh) || Number(s.energy_delivered_kwh) || 0),
      0
    );

    return res.json({
      success: true,
      stats: {
        total_users: usersCount,
        total_stations: stationsCount,
        total_bookings: bookingsCount,
        active_charging_sessions: activeSessionsCount,
        total_energy_kwh: Number(totalEnergyKwh.toFixed(2)),
        sync_status: db.places_sync_state?.status || 'idle',
        last_sync: db.places_sync_state?.last_sync_timestamp || null,
      },
    });
  });

  /**
   * GET /api/admin/roles
   * List system roles & permissions
   */
  app.get('/api/admin/roles', authenticateAdminToken, (req, res) => {
    const db = loadDb();
    return res.json({
      success: true,
      roles: db.user_roles || SYSTEM_ROLES,
    });
  });

  return {
    authenticateUserToken,
    authenticateAdminToken,
    createSessionRecord,
    parseCookies,
    sanitizeUser,
  };
}

module.exports = {
  registerAuthSystem,
  initAuthModels,
  parseCookies,
  setHttpOnlyCookie,
  clearHttpOnlyCookie,
  sanitizeUser,
  SYSTEM_ROLES,
};
