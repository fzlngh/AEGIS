import assert from 'node:assert/strict';
import { SYNTHETIC_SAMPLES, runLocalPromptScan } from '../src/utils/scanner.ts';

function assertLocalInvariants(label: string, result: ReturnType<typeof runLocalPromptScan>, rawSecrets: string[]) {
  for (let i = 0; i < result.findings.length; i += 1) {
    const f = result.findings[i];
    assert.ok(
      f.status === 'detected' || f.status === 'needs_review',
      `[${label}] Local scanner must NEVER emit confirmed_leak or blocked, got ${f.status}`,
    );
    assert.ok(f.line >= 1 && f.column >= 1, `[${label}] Line/column must be 1-indexed`);
    assert.ok(f.start >= 0 && f.end > f.start, `[${label}] Invalid range [${f.start}, ${f.end}]`);
    if (i > 0) {
      assert.ok(
        result.findings[i - 1].end <= f.start,
        `[${label}] Overlapping findings detected between ${result.findings[i - 1].id} and ${f.id}`,
      );
    }
    for (const secret of rawSecrets) {
      assert.ok(
        !f.maskedSnippet.includes(secret),
        `[${label}] maskedSnippet leaked raw secret: ${secret}`,
      );
    }
  }
  for (const secret of rawSecrets) {
    assert.ok(
      !result.sanitizedPlaceholder.includes(secret),
      `[${label}] sanitizedPlaceholder leaked raw secret: ${secret}`,
    );
    assert.ok(
      !result.sanitizedPartial.includes(secret),
      `[${label}] sanitizedPartial leaked raw secret: ${secret}`,
    );
  }
}

// 1. Sample 1: API key (exact mask sk-••••••123), bearer token, email, internal host & IP
const s1 = runLocalPromptScan(SYNTHETIC_SAMPLES[0].text);
assert.equal(s1.findings.length, 5, `Expected 5 findings in sample 1, got ${s1.findings.length}`);
const s1Key = s1.findings.find((f) => f.ruleName === 'PG-DEMO-KEY-01' && f.maskedSnippet.startsWith('sk-'));
assert.ok(s1Key, 'Expected sk- API key detection in sample 1');
assert.equal(s1Key.maskedSnippet, 'sk-••••••123', 'Expected exact PRD mask sk-••••••123');
assert.ok(s1.findings.some((f) => f.category === 'email'), 'Expected email detection');
const s1Host = s1.findings.find((f) => f.category === 'internal_network' && f.maskedSnippet.includes('.internal.example'));
assert.ok(s1Host, 'Expected .internal.example hostname detection');
assert.ok(!s1Host.maskedSnippet.includes('staging'), 'Expected internal hostname middle part to be hidden');
assert.ok(s1.findings.some((f) => f.category === 'internal_network' && f.maskedSnippet === '10.24.•••.42'), 'Expected masked 10.24.•••.42');
assertLocalInvariants('sample-1', s1, [
  'sk-demo-EXAMPLE123',
  'EXAMPLE123',
  'token_demo_8842XYZ9AB',
  '8842XYZ',
  'budi.contoh@acme.example',
  'api-staging.internal.example',
  '10.24.18.42',
]);

// 2. Sample 2: NIK, phone, email, db_pass, private IP
const s2 = runLocalPromptScan(SYNTHETIC_SAMPLES[1].text);
assert.equal(s2.findings.length, 5, `Expected 5 findings in sample 2, got ${s2.findings.length}`);
assert.ok(s2.findings.some((f) => f.category === 'identity_id'), 'Expected NIK detection');
assert.ok(s2.findings.some((f) => f.category === 'phone'), 'Expected phone detection');
assert.ok(s2.findings.some((f) => f.category === 'email'), 'Expected email detection');
assert.ok(s2.findings.some((f) => f.category === 'credentials'), 'Expected credentials detection');
assert.ok(s2.findings.some((f) => f.category === 'internal_network'), 'Expected private IP detection');
assertLocalInvariants('sample-2', s2, [
  '3174000000001234',
  '00000000',
  '+62 812-0000-1234',
  'rina.contoh@pelanggan.example',
  'demoPass!992',
  '192.168.10.25',
]);

// 3. Sample 3: safe prompt -> 0 findings, exact unchanged text
const s3 = runLocalPromptScan(SYNTHETIC_SAMPLES[2].text);
assert.equal(s3.findings.length, 0, 'Safe prompt should have 0 findings');
assert.equal(s3.sanitizedPlaceholder, SYNTHETIC_SAMPLES[2].text, 'Safe prompt placeholder unchanged');
assert.equal(s3.sanitizedPartial, SYNTHETIC_SAMPLES[2].text, 'Safe prompt partial unchanged');

// 4. Empty input -> 0 findings, 0 lines
const s4 = runLocalPromptScan('');
assert.equal(s4.findings.length, 0);
assert.equal(s4.lineCount, 0);
assert.equal(s4.charCount, 0);

// 5. Additional API keys, JWT, quoted password, JSON credential, access_token
const jwt =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZW1vLTEyMzQiLCJyb2xlIjoiZGV2In0.DEMO_SIG_987654321';
const extraInput = [
  `ghp=ghp_DEMOtokenValue12345`,
  `aws=AKIAIOSFODNN7EXAMPLE`,
  `slack=xoxb-0000000000-0000000000-DEMOslackToken99`,
  `stripe=sk_test_DEMOstripeKey999`,
  `proj=sk-proj-DEMOprojKey555 live=sk-live-DEMOliveKey666 test=sk-test-DEMOtestKey777`,
  `Authorization: Bearer ${jwt}`,
  `Authorization: Bearer plainBearerDemo987654`,
  `password="my demo secret 42"`,
  `{"client_secret": "demoClientSecret77", "access_token": "demoAccessToken88"}`,
  `db=db.prod.internal ip=172.16.5.20 bad=172.32.0.1 invalid=10.999.1.1`,
  `hp1=6281312345678 hp2=0812-3456-7890`,
].join('\n');

const s5 = runLocalPromptScan(extraInput);
assert.ok(s5.findings.some((f) => f.ruleName === 'PG-DEMO-JWT-01'), 'Expected JWT rule match');
assert.ok(s5.findings.some((f) => f.ruleName === 'PG-DEMO-BEARER-02'), 'Expected Bearer rule match');
assert.equal(
  s5.findings.filter((f) => f.category === 'credentials').length,
  3,
  'Expected 3 credential matches (quoted password, JSON client_secret, JSON access_token)',
);
assert.ok(
  s5.findings.some((f) => f.maskedSnippet.startsWith('ghp_')),
  'Expected ghp_ masked snippet',
);
assert.ok(
  s5.findings.some((f) => f.maskedSnippet.startsWith('AKIA')),
  'Expected AKIA masked snippet',
);
assert.ok(
  s5.findings.some((f) => f.maskedSnippet.startsWith('xoxb-')),
  'Expected xoxb- masked snippet',
);
assert.ok(
  s5.findings.some((f) => f.maskedSnippet.startsWith('sk_')),
  'Expected sk_ masked snippet',
);
assert.equal(
  s5.findings.filter((f) => f.category === 'phone').length,
  2,
  'Expected both 62 and 08 Indonesian phone variants',
);
assert.ok(
  s5.findings.some((f) => f.category === 'internal_network' && f.maskedSnippet === '••••.internal'),
  'Expected db.prod.internal masked cleanly without leaking prod',
);
assert.ok(
  s5.findings.some((f) => f.category === 'internal_network' && f.maskedSnippet === '172.16.•••.20'),
  'Expected 172.16.5.20 masked cleanly',
);
assert.ok(s5.sanitizedPlaceholder.includes('172.32.0.1'), 'Non-RFC1918 172.32.0.1 should be untouched');
assert.ok(s5.sanitizedPlaceholder.includes('10.999.1.1'), 'Invalid IP 10.999.1.1 should be untouched');
assertLocalInvariants('extra-patterns', s5, [
  'ghp_DEMOtokenValue12345',
  'DEMOtokenValue',
  'AKIAIOSFODNN7EXAMPLE',
  'IOSFODNN7',
  'xoxb-0000000000-0000000000-DEMOslackToken99',
  'DEMOslackToken',
  'sk_test_DEMOstripeKey999',
  'sk-proj-DEMOprojKey555',
  'sk-live-DEMOliveKey666',
  'sk-test-DEMOtestKey777',
  jwt,
  'eyJzdWIiOiJkZW1vLTEyMzQiLCJyb2xlIjoiZGV2In0',
  'plainBearerDemo987654',
  'my demo secret 42',
  'demoClientSecret77',
  'demoAccessToken88',
  'db.prod.internal',
  'prod.internal',
  '172.16.5.20',
  '6281312345678',
  '0812-3456-7890',
]);

// 6. Overlap deduplication determinism
const overlapInput = [
  `api_secret=sk-demo-OVERLAP999`,
  `admin@service-alpha.internal.example`,
].join('\n');
const s6 = runLocalPromptScan(overlapInput);
assert.equal(s6.findings.length, 2, `Expected 2 non-overlapping winners, got ${s6.findings.length}`);
assert.equal(s6.findings[0].category, 'api_key', 'api_key should win overlap tie over generic credentials');
assert.equal(s6.findings[1].category, 'email', 'email (medium) should win overlap over internal_network (low)');
assertLocalInvariants('overlap-dedupe', s6, [
  'sk-demo-OVERLAP999',
  'admin@service-alpha.internal.example',
]);

// 7. Security audit regressions (#12 & #14)
const auditInput = [
  `Authorization: Bearer abcd123456+efgh/ijkl==`,
  `{"password":"foo\\"barSecret123"}`,
  `db_pass=p@ss(word)1234`,
  `db_password: "prefixedDbPass99"`,
  `auth_token=demoAuthToken777`,
  `Authorization: Bearer Ab12Cd34Ef`,
  `short=sk-123456`,
  `live=sk_live_DEMOstripeKey999`,
  `mail=admin@payroll-secret.internal.example`,
  `NIK: 3174 0000 0000 1234`,
  `tel1=(+62) 812-0000-1234 tel2=0812.3456.7890`,
].join('\n');
const s7 = runLocalPromptScan(auditInput);
assert.equal(s7.findings.length, 12, `Expected 12 findings in audit regression set, got ${s7.findings.length}`);
assert.ok(
  s7.findings.some((f) => f.ruleName === 'PG-DEMO-BEARER-02' && f.maskedSnippet === 'abc••••••l=='),
  'Expected RFC 6750 Bearer token (+/=) fully captured and masked',
);
assert.ok(
  s7.findings.some((f) => f.ruleName === 'PG-DEMO-BEARER-02' && f.maskedSnippet === '••••••••'),
  'Expected short 10-char Bearer token fully masked',
);
assert.ok(
  s7.findings.some((f) => f.ruleName === 'PG-DEMO-KEY-01' && f.maskedSnippet === 'sk-••••••'),
  'Expected short sk-123456 masked to prefix-only sk-••••••',
);
assert.ok(
  s7.findings.some((f) => f.ruleName === 'PG-DEMO-KEY-01' && f.maskedSnippet === 'sk_••••••999'),
  'Expected sk_live_ key matched and masked',
);
assert.equal(
  s7.findings.filter((f) => f.category === 'credentials').length,
  4,
  'Expected 4 credential matches (escaped JSON password, paren password, db_password, auth_token)',
);
const internalMail = s7.findings.find((f) => f.category === 'email');
assert.ok(internalMail, 'Expected email match on admin@payroll-secret.internal.example');
assert.equal(
  internalMail.maskedSnippet,
  'ad••••@pay••••.internal.example',
  'Expected internal domain inside email to be masked',
);
assert.ok(
  s7.findings.some((f) => f.category === 'identity_id' && f.maskedSnippet === '3174••••••••1234'),
  'Expected spaced NIK masked cleanly',
);
assert.ok(
  s7.findings.some((f) => f.category === 'phone' && f.maskedSnippet === '+62 ••••-1234'),
  'Expected (+62) phone masked cleanly',
);
assert.ok(
  s7.findings.some((f) => f.category === 'phone' && f.maskedSnippet === '08••-••••-7890'),
  'Expected dotted 08 phone masked cleanly',
);
assertLocalInvariants('audit-regressions', s7, [
  'abcd123456+efgh/ijkl==',
  '+efgh/ijkl==',
  'foo\\"barSecret123',
  'barSecret123',
  'p@ss(word)1234',
  ')1234',
  'prefixedDbPass99',
  'demoAuthToken777',
  'Ab12Cd34Ef',
  '123456',
  'sk_live_DEMOstripeKey999',
  'admin@payroll-secret.internal.example',
  'payroll-secret',
  '3174 0000 0000 1234',
  '(+62) 812-0000-1234',
  '0812.3456.7890',
]);

console.log(
  `PASS: verify-scanner (s1=${s1.findings.length}, s2=${s2.findings.length}, s3=${s3.findings.length}, s4=0, s5=${s5.findings.length}, s6=${s6.findings.length}, s7=${s7.findings.length})`,
);
