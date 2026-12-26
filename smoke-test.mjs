import worker from './worker.js';

const origin = 'https://gaelpro1.github.io';
const cases = [
  ['health', 'GET', '/health', 200],
  ['member dashboard requires login', 'GET', '/member/dashboard', 401],
  ['member registration requires login', 'POST', '/member/register', 401],
  ['registration payment requires login', 'POST', '/member/registration-payment', 401],
  ['member tasks require login', 'GET', '/member/tasks', 401],
  ['member task submit requires login', 'POST', '/member/tasks/submit', 401],
  ['member wallet deposits disabled', 'GET', '/member/deposits', 410],
  ['member wallet deposit submission disabled', 'POST', '/member/deposits', 410],
  ['member withdrawals require login', 'POST', '/member/withdrawals', 401],
  ['member support tickets require login', 'GET', '/member/support-tickets', 401],
  ['member support ticket creation requires login', 'POST', '/member/support-tickets', 401],
  ['member support ticket reply requires login', 'POST', '/member/support-tickets/test-ticket/reply', 401],
  ['staff department workspace requires login', 'GET', '/staff/department-workspace', 401],
  ['staff department item creation requires login', 'POST', '/staff/department-workspace', 401],
  ['HR directory requires login', 'GET', '/staff/hr-directory', 401],
  ['admin overview requires login', 'GET', '/admin/overview', 401],
  ['admin users require login', 'GET', '/admin/users', 401],
  ['admin user status requires login', 'PATCH', '/admin/users/test/status', 401],
  ['admin registration payments require login', 'GET', '/admin/registration-payments', 401],
  ['admin registration approval requires login', 'POST', '/admin/registration-payments/test/approve', 401],
  ['admin deposits disabled', 'GET', '/admin/deposits', 410],
  ['admin deposit approval disabled', 'POST', '/admin/deposits/test/approve', 410],
  ['admin withdrawals require login', 'GET', '/admin/withdrawals', 401],
  ['admin withdrawal approval requires login', 'POST', '/admin/withdrawals/test/approve', 401],
  ['admin transactions require login', 'GET', '/admin/transactions', 401],
  ['admin referrals require login', 'GET', '/admin/referrals', 401],
  ['admin support inbox requires login', 'GET', '/admin/support-tickets', 401],
  ['admin support reply requires login', 'PATCH', '/admin/support-tickets/test-ticket', 401],
];

let failures = 0;
const originalConsoleError = console.error;
console.error = () => {}; // Expected 401 responses are part of these security checks.
for (const [label, method, path, expected] of cases) {
  const init = {
    method,
    headers: { Origin: origin, Accept: 'application/json' },
  };
  if (['POST', 'PATCH'].includes(method)) {
    init.headers['Content-Type'] = 'application/json';
    init.body = '{}';
  }
  const response = await worker.fetch(new Request(`https://local.test${path}`, init), {}, {});
  const passed = response.status === expected;
  console.log(`${passed ? 'PASS' : 'FAIL'} ${label}: expected ${expected}, got ${response.status}`);
  if (!passed) failures++;
}

console.error = originalConsoleError;

const preflight = await worker.fetch(new Request('https://local.test/api/member/profile', {
  method: 'OPTIONS',
  headers: {
    Origin: origin,
    'Access-Control-Request-Method': 'GET',
    'Access-Control-Request-Headers': 'authorization,content-type',
  },
}), {}, {});
const preflightPass = preflight.status === 204 && preflight.headers.get('Access-Control-Allow-Origin') === origin;
console.log(`${preflightPass ? 'PASS' : 'FAIL'} allowed-origin CORS preflight`);
if (!preflightPass) failures++;

const blocked = await worker.fetch(new Request('https://local.test/api/member/profile', {
  method: 'OPTIONS',
  headers: { Origin: 'https://untrusted.example', 'Access-Control-Request-Method': 'GET' },
}), {}, {});
const blockedPass = blocked.status === 403;
console.log(`${blockedPass ? 'PASS' : 'FAIL'} untrusted-origin CORS preflight blocked`);
if (!blockedPass) failures++;

if (failures) {
  console.error(`\n${failures} smoke test(s) failed.`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${cases.length + 2} local smoke tests passed.`);
}
