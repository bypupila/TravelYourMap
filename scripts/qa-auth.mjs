import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Explicit opt-in only. Credentials and cookies never go to files or output.
const origin = process.env.TRAVEL_QA_ORIGIN;
const email = process.env.TRAVEL_QA_EMAIL;
const reference = process.env.TRAVEL_QA_PASSWORD_REF;
const previewAccessReference = process.env.TRAVEL_QA_PREVIEW_ACCESS_REF;
assert(origin && new URL(origin).protocol === 'https:' && new URL(origin).origin === origin,
  'Set the exact verified HTTPS application origin.');
assert(email?.includes('+travelyourmap-qa@') && reference?.startsWith('op://'),
  'Use a dedicated TravelYourMap QA alias and a 1Password secret reference.');

const cookies = new Map();
const hostingCookies = new Map();
const checks = [];
const passed = (name) => checks.push({ name, result: 'pass' });
let password;
let qaUserId;
let created = false;

async function authorizePreview() {
  if (!previewAccessReference) return;
  assert(previewAccessReference.startsWith('op://'), 'Use a 1Password preview access reference.');
  const accessUrl = new URL(execFileSync('op', ['read', previewAccessReference], { encoding: 'utf8' }).trim());
  assert(accessUrl.origin === origin && accessUrl.searchParams.has('_vercel_share'),
    'Preview access must belong to the exact verified app host.');
  const response = await fetch(accessUrl, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
  const location = response.headers.get('location');
  assert(location && new URL(location, origin).origin === origin,
    'Preview access must redirect only within the app host.');
  for (const raw of response.headers.getSetCookie()) {
    const pair = raw.split(';', 1)[0];
    const separator = pair.indexOf('=');
    if (pair.slice(0, separator) !== '_vercel_jwt') continue;
    assert(/;\s*secure(?:;|$)/i.test(raw), 'Hosting cookie must require HTTPS.');
    const domain = raw.match(/;\s*domain=([^;]+)/i)?.[1].replace(/^\./, '');
    assert(!domain || domain === new URL(origin).hostname, 'Hosting cookie must match the app.');
    hostingCookies.set('_vercel_jwt', pair.slice(separator + 1));
  }
  assert(hostingCookies.size === 1, 'Preview access expired or did not authorize the deployment.');
  passed('protected_preview_access');
}

async function request(path, method = 'GET', body, cookieOverride) {
  const url = new URL(path, origin);
  assert.equal(url.origin, origin, 'QA requests must stay on the verified app host.');
  const headers = new Headers({ Origin: origin });
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  const appCookies = cookieOverride ?? [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  const cookieHeader = [...hostingCookies].map(([k, v]) => `${k}=${v}`).concat(appCookies || []).join('; ');
  if (cookieHeader) headers.set('Cookie', cookieHeader);
  const response = await fetch(url, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'error', signal: AbortSignal.timeout(30000),
  });
  assert(response.headers.get('content-type')?.includes('application/json'),
    `${path}: expected application JSON, not a hosting sign-in page.`);
  const setCookies = response.headers.getSetCookie();
  for (const raw of setCookies) {
    const [pair] = raw.split(';');
    const index = pair.indexOf('=');
    const name = pair.slice(0, index);
    if (!['travelyourmap_session', 'travelmap_session'].includes(name)) continue;
    const value = pair.slice(index + 1);
    if (!value || /max-age=0(?:;|$)/i.test(raw)) cookies.delete(name);
    else {
      assert(/;\s*httponly(?:;|$)/i.test(raw) && /;\s*secure(?:;|$)/i.test(raw)
        && /;\s*samesite=lax(?:;|$)/i.test(raw), 'Session cookie security flags must be preserved.');
      const domain = raw.match(/;\s*domain=([^;]+)/i)?.[1].replace(/^\./, '');
      assert(!domain || domain === new URL(origin).hostname, 'Session cookie domain must match the app.');
      cookies.set(name, value);
    }
  }
  return { status: response.status, data: await response.json() };
}

function expect(result, status, name) {
  assert.equal(result.status, status, `${name}: unexpected HTTP status.`);
  passed(name);
  return result.data;
}

try {
  await authorizePreview();
  expect(await request('/api/auth/consents'), 401, 'guest_private_data_denied');
  password = execFileSync('op', ['read', reference], { encoding: 'utf8' }).trim();
  assert(password.length >= 16, 'Generate a strong password in 1Password.');
  const credentials = { identifier: email, password };
  let login = await request('/api/auth/login', 'POST', credentials);
  if (login.status === 401 && process.argv.includes('--create')) {
    // The owner must authorize this dedicated free account and its terms.
    const registration = expect(await request('/api/auth/register-viewer', 'POST', {
      displayName: 'QA TravelYourMap', email, password,
      countryCode: 'AR', city: 'Pruebas QA', hasYouTubeTravelChannel: false,
      acceptTerms: true, consentPlatformPromotions: false, consentCreatorPromotions: false,
      consentVersion: 'v1', registrationSource: 'platform',
    }), 200, 'free_viewer_registration');
    assert.equal(registration.role, 'viewer');
    qaUserId = registration.user_id;
    created = true;
    expect(await request('/api/auth/logout', 'POST'), 200, 'registration_session_logout');
    login = await request('/api/auth/login', 'POST', credentials);
  }
  const identity = expect(login, 200, 'password_login').user;
  assert(identity?.id && identity.email === email && identity.role === 'viewer',
    'QA must be the dedicated viewer, never a creator or admin.');
  qaUserId = identity.id;
  assert(cookies.size > 0, 'Login must set a secure server session cookie.');
  passed('viewer_identity_and_secure_cookies');

  const consents = expect(await request('/api/auth/consents'), 200, 'private_consents_after_login');
  assert.equal(consents.account_operation?.accepted, true);
  assert.equal(consents.platform_promotions?.accepted, false);
  assert.equal(consents.creator_promotions?.accepted, false);
  passed('optional_marketing_disabled');
  const subscription = expect(await request('/api/subscription/me'), 200, 'read_own_subscription');
  assert.equal(subscription.active, false, 'QA must not have a paid or trial subscription.');
  passed('unpaid_account');
  expect(await request('/api/admin/analytics/overview'), 403, 'admin_analytics_denied');
  // Submit the existing viewer role: exercise authorization without an elevation.
  expect(await request('/api/admin/users/role', 'POST', { identifier: email, role: 'viewer' }),
    403, 'direct_role_write_denied');
  expect(await request('/api/auth/profile', 'POST', {}), 403, 'creator_credentials_flow_denied');
  const invalidCookie = [...cookies].map(([k, v]) => `${k}=${v}invalid`).join('; ');
  expect(await request('/api/auth/consents', 'GET', undefined, invalidCookie),
    401, 'tampered_session_denied');
  expect(await request('/api/auth/logout', 'POST'), 200, 'logout');
  assert.equal(cookies.size, 0, 'Logout must clear both current and legacy cookies.');
  expect(await request('/api/auth/consents'), 401, 'private_data_after_logout_denied');
  const repeated = expect(await request('/api/auth/login', 'POST', credentials), 200, 'repeat_password_login');
  assert.equal(repeated.user?.id, qaUserId);
  expect(await request('/api/auth/consents'), 200, 'server_session_reload');
  console.log(JSON.stringify({ checkedAt: new Date().toISOString(), origin, created, qaUserId, checks,
    limits: ['Free viewer only: creator activation, imports, payments, recovery emails and paid webhooks are not tested.'] }, null, 2));
} catch (error) {
  const message = String(error instanceof Error ? error.message : 'qa_failed');
  console.error(JSON.stringify({ checks, failed: password ? message.replaceAll(password, '[redacted]') : message }));
  process.exitCode = 1;
} finally {
  if (cookies.size) await request('/api/auth/logout', 'POST').catch(() => {});
  cookies.clear();
  hostingCookies.clear();
  password = undefined;
}
