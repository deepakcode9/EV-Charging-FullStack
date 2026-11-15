// Adapted from the supplied EV Charge Hub's signInWithOtp / verifyOtp flow.
// Provider credentials and tokens stay on the server; app roles stay local.
function createHostedAuth(env, request = fetch) {
  const base = (env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = env.SUPABASE_PUBLISHABLE_KEY || '';
  const configured = /^https:\/\//.test(base) && !!key;
  async function call(path, body, token) {
    if (!configured) return { ok:false, status:503, error:'Email service not configured: hosted auth settings are missing.' };
    try {
      const response = await request(base + '/auth/v1/' + path, {
        method:body ? 'POST' : 'GET',
        headers:{apikey:key, 'Content-Type':'application/json', ...(token ? {Authorization:'Bearer ' + token} : {})},
        ...(body ? {body:JSON.stringify(body)} : {}), signal:AbortSignal.timeout(10000),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const code = data.code || data.error_code || '';
        let error = 'Email provider could not process the request. Please try again.';
        if (response.status === 429) error = 'Too many email requests. Please wait before trying again.';
        else if (/email_address_not_authorized|email_not_allowed/.test(code)) error = 'The email provider does not allow this recipient. The project owner must update email sending settings.';
        else if (/signup_disabled|email_provider_disabled/.test(code)) error = 'Email sign-in is disabled in the connected project.';
        else if (/captcha/.test(code)) error = 'The connected project requires CAPTCHA. Contact the project owner to configure it for this app.';
        else if (response.status === 401 || response.status === 403) error = 'Email provider authorization failed. Check the connected project settings.';
        return {ok:false,status:response.status === 429 ? 429 : 502,error};
      }
      return {ok:true,data};
    } catch { return {ok:false,status:502,error:'Email provider could not be reached. Check your connection and try again.'}; }
  }
  return {
    configured,
    async check() {
      const result = await call('settings');
      if (!result.ok) return result;
      if (!result.data.external?.email || result.data.mailer_autoconfirm) return {ok:false,status:503,error:'The connected project must enable email sign-in and require email confirmation.'};
      return {ok:true};
    },
    send(email) { return call('otp', {email, create_user:true, data:{role_type:'driver'}}); },
    async verify(email, code) {
      const verified = await call('verify', {email, token:code, type:'email'});
      if (!verified.ok) return verified;
      if (!verified.data.access_token) return {ok:false};
      // Independently validate the returned session with the provider.
      const identity = await call('user', undefined, verified.data.access_token);
      if (!identity.ok || !identity.data.id || !identity.data.email_confirmed_at || identity.data.email?.trim().toLowerCase() !== email) return {ok:false};
      return {ok:true};
    },
  };
}
module.exports = {createHostedAuth};
