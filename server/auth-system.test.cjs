const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { createBackend } = require('./server.cjs');

async function createTestFixture() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ev-auth-test-'));
  const dbFile = path.join(tmpDir, 'db.json');

  const seed = {
    stations: [],
    users: [],
    bookings: [],
    emails: [],
    sessions: [],
    wallets: [],
  };
  fs.writeFileSync(dbFile, JSON.stringify(seed));

  const env = {
    NODE_ENV: 'test',
    JWT_SECRET: crypto.randomBytes(48).toString('hex'),
    OTP_SECRET: crypto.randomBytes(48).toString('hex'),
    ADMIN_PORTAL_ID: 'admin',
    ADMIN_PORTAL_PASSWORD: 'Admin@EVCharging2026!',
    FRONTEND_URL: 'http://localhost:8081',
  };

  const app = createBackend({ env, dbFile });
  await app.locals.ready;

  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const request = async (method, endpoint, body, tokenOrCookie) => {
    const headers = { 'Content-Type': 'application/json' };
    if (tokenOrCookie) {
      if (tokenOrCookie.includes('=')) {
        headers.Cookie = tokenOrCookie;
      } else {
        headers.Authorization = `Bearer ${tokenOrCookie}`;
      }
    }

    const res = await fetch(baseUrl + endpoint, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const setCookie = res.headers.get('set-cookie');
    let json = null;
    try {
      json = await res.json();
    } catch {
      // ignore
    }

    return {
      status: res.status,
      body: json,
      setCookie,
    };
  };

  return {
    baseUrl,
    request,
    dbFile,
    close: async () => {
      app.locals.close();
      await new Promise((r) => server.close(r));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test('1. User Signup: Successfully registers with Full Name, Email, Mobile and Password', async () => {
  const f = await createTestFixture();
  try {
    const res = await f.request('POST', '/api/auth/register', {
      full_name: 'Rahul Sharma',
      email: 'rahul.sharma@example.com',
      phone: '+91 9811122233',
      password: 'SecurePassword123!',
      vehicle_details: 'Tata Nexon EV (Max 40.5 kWh)',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.user.full_name, 'Rahul Sharma');
    assert.equal(res.body.user.email, 'rahul.sharma@example.com');
    assert.equal(res.body.user.phone, '+91 9811122233');
    assert.equal(res.body.user.role, 'user');
    assert.ok(res.body.token);
    assert.ok(res.setCookie.includes('ev_user_session='));
    assert.ok(res.setCookie.includes('HttpOnly'));

    // Verify stored in DB with hashed password (NEVER plain text)
    const db = JSON.parse(fs.readFileSync(f.dbFile, 'utf8'));
    const saved = db.users.find((u) => u.email === 'rahul.sharma@example.com');
    assert.ok(saved);
    assert.notEqual(saved.password_hash, 'SecurePassword123!');
    assert.ok(saved.password_hash.startsWith('$2'));
  } finally {
    await f.close();
  }
});

test('2. User Signup Validation: Rejects short passwords, invalid emails, and duplicate accounts', async () => {
  const f = await createTestFixture();
  try {
    // Short password
    const shortPass = await f.request('POST', '/api/auth/register', {
      full_name: 'Pooja Verma',
      email: 'pooja@example.com',
      phone: '9876500000',
      password: '123',
    });
    assert.equal(shortPass.status, 400);

    // Invalid email
    const badEmail = await f.request('POST', '/api/auth/register', {
      full_name: 'Pooja Verma',
      email: 'not-an-email',
      phone: '9876500000',
      password: 'ValidPassword123',
    });
    assert.equal(badEmail.status, 400);

    // Register Pooja
    const valid = await f.request('POST', '/api/auth/register', {
      full_name: 'Pooja Verma',
      email: 'pooja@example.com',
      phone: '9876500000',
      password: 'ValidPassword123',
    });
    assert.equal(valid.status, 201);

    // Duplicate email
    const duplicate = await f.request('POST', '/api/auth/register', {
      full_name: 'Another User',
      email: 'pooja@example.com',
      phone: '9876511111',
      password: 'ValidPassword123',
    });
    assert.equal(duplicate.status, 409);
  } finally {
    await f.close();
  }
});

test('3. User Login: Authenticates by email or mobile number, returns session and HTTP-only cookie', async () => {
  const f = await createTestFixture();
  try {
    // Signup user
    await f.request('POST', '/api/auth/register', {
      full_name: 'Vikram Singh',
      email: 'vikram@example.com',
      phone: '9988776655',
      password: 'MyEVPassword2026!',
    });

    // Login with Email
    const emailLogin = await f.request('POST', '/api/auth/v2/login', {
      email: 'vikram@example.com',
      password: 'MyEVPassword2026!',
    });
    assert.equal(emailLogin.status, 200);
    assert.equal(emailLogin.body.success, true);
    assert.equal(emailLogin.body.user.email, 'vikram@example.com');
    assert.ok(emailLogin.setCookie.includes('ev_user_session='));

    // Login with Mobile Number
    const phoneLogin = await f.request('POST', '/api/auth/v2/login', {
      email: '9988776655',
      password: 'MyEVPassword2026!',
    });
    assert.equal(phoneLogin.status, 200);
    assert.equal(phoneLogin.body.user.full_name, 'Vikram Singh');

    // Wrong password
    const wrongPass = await f.request('POST', '/api/auth/v2/login', {
      email: 'vikram@example.com',
      password: 'WrongPassword',
    });
    assert.equal(wrongPass.status, 401);

    // Verify session using cookie
    const cookie = emailLogin.setCookie.split(';')[0];
    const meRes = await f.request('GET', '/api/auth/me', null, cookie);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.email, 'vikram@example.com');
  } finally {
    await f.close();
  }
});

test('4. Forgot & Reset Password: Generates secure token and updates hashed password', async () => {
  const f = await createTestFixture();
  try {
    await f.request('POST', '/api/auth/register', {
      full_name: 'Amit Patel',
      email: 'amit@example.com',
      phone: '9898989898',
      password: 'OldPassword123',
    });

    // Forgot password request
    const forgotRes = await f.request('POST', '/api/auth/forgot-password', {
      email: 'amit@example.com',
    });
    assert.equal(forgotRes.status, 200);
    assert.ok(forgotRes.body.resetToken);

    // Reset password with token
    const resetRes = await f.request('POST', '/api/auth/reset-password', {
      token: forgotRes.body.resetToken,
      new_password: 'NewBrandPassword456!',
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.body.success, true);

    // Login with old password fails
    const oldLogin = await f.request('POST', '/api/auth/v2/login', {
      email: 'amit@example.com',
      password: 'OldPassword123',
    });
    assert.equal(oldLogin.status, 401);

    // Login with new password succeeds
    const newLogin = await f.request('POST', '/api/auth/v2/login', {
      email: 'amit@example.com',
      password: 'NewBrandPassword456!',
    });
    assert.equal(newLogin.status, 200);
  } finally {
    await f.close();
  }
});

test('5. Private Admin Authentication: Authenticates via Admin ID & Password, sets admin cookie', async () => {
  const f = await createTestFixture();
  try {
    // Bad admin credentials
    const badAdmin = await f.request('POST', '/api/admin/login', {
      adminId: 'admin',
      password: 'WrongMasterPassword',
    });
    assert.equal(badAdmin.status, 401);

    // Valid admin credentials configured via env
    const validAdmin = await f.request('POST', '/api/admin/login', {
      adminId: 'admin',
      password: 'Admin@EVCharging2026!',
    });
    assert.equal(validAdmin.status, 200);
    assert.equal(validAdmin.body.success, true);
    assert.equal(validAdmin.body.admin.role, 'admin');
    assert.ok(validAdmin.setCookie.includes('ev_admin_session='));
    assert.ok(validAdmin.setCookie.includes('HttpOnly'));

    const adminCookie = validAdmin.setCookie.split(';')[0];

    // Verify GET /api/admin/me
    const adminMe = await f.request('GET', '/api/admin/me', null, adminCookie);
    assert.equal(adminMe.status, 200);
    assert.equal(adminMe.body.admin.role, 'admin');
  } finally {
    await f.close();
  }
});

test('6. Protected Admin Management: Lists users, updates user role, checks website telemetry', async () => {
  const f = await createTestFixture();
  try {
    // Register normal user
    const userReg = await f.request('POST', '/api/auth/register', {
      full_name: 'Driver One',
      email: 'driver1@example.com',
      phone: '9111122222',
      password: 'DriverPassword123',
    });
    const userId = userReg.body.user.id;

    // Normal user token cannot access /api/admin/users
    const unauthUsers = await f.request('GET', '/api/admin/users', null, userReg.body.token);
    assert.equal(unauthUsers.status, 403);

    // Admin login
    const adminLogin = await f.request('POST', '/api/admin/login', {
      adminId: 'admin',
      password: 'Admin@EVCharging2026!',
    });
    const adminToken = adminLogin.body.token;

    // Admin lists users
    const usersList = await f.request('GET', '/api/admin/users', null, adminToken);
    assert.equal(usersList.status, 200);
    assert.ok(usersList.body.users.some((u) => u.email === 'driver1@example.com'));

    // Admin updates user role
    const updateRole = await f.request('PUT', `/api/admin/users/${userId}/role`, { role: 'station_owner' }, adminToken);
    assert.equal(updateRole.status, 200);
    assert.equal(updateRole.body.user.role, 'station_owner');

    // Admin checks stats
    const stats = await f.request('GET', '/api/admin/stats', null, adminToken);
    assert.equal(stats.status, 200);
    assert.ok(stats.body.stats.total_users >= 1);

    // Admin Logout
    const logout = await f.request('POST', '/api/admin/logout', null, adminToken);
    assert.equal(logout.status, 200);
  } finally {
    await f.close();
  }
});
