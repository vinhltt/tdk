// Case tables of the push redaction: what stays, what is replaced, and the two residues that are accepted on purpose.
// The generated cross-product lives in `tracker-push-redaction-matrix.ts`.

export const KEY_BLOCK = ['-----BEGIN PRIVATE', 'KEY-----\nsampleKeyBytes\n-----END PRIVATE', 'KEY-----'].join(' ');
export const TOKEN = `${'gh'}p_${'A'.repeat(36)}`;
export const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.ZmFicmljYXRlZFNpZ25hdHVyZQ';
export const AWS_ID = `${'AKIA'}${'Q'.repeat(16)}`;
export const ENV = '[REDACTED:env-value]';
export const GH = '[REDACTED:github-token]';

/** Kept byte for byte, zero redactions, alone and joined by LF or CRLF. */
export const KEPT: string[] = [
  'Fix token: refresh flow', 'Password: reset via email', 'Secret: store in vault',
  'SC-001: Session token: expires after 15 minutes', 'GET /api/v1/users returns 200', 'Boundary: /api/v1/users only',
  'Source: [spec](https://git.sample.internal/sample/app/-/blob/main/spec.md)', 'Password: required',
  'Logs go to /home/sample/app/logs', 'API: v2', 'Auth: OAuth2', 'Auth: OAuth2.0', 'Refresh token: 30d',
  'SC-002: Refresh token: 30d', 'Session: 30-minute', 'Token: 15-minute expiry', 'Session token: RS256-signed JWT',
  'API_VERSION=v2beta1', 'SESSION_TIMEOUT=30m', 'TOKEN_TTL=3600s', 'AUTH_MODE=oauth2-pkce', 'PASSWORD_MIN_LENGTH=12chars',
  'sort_key=created_at', 'token == null', 'password === confirmPassword', 'token => validate(token)',
  'if (password != null)', 'secret += 1', 'see sk-fix-login-redirect-flow-2 branch', 'token: null',
  'password=<your-password1>', 'TOKEN=$GITHUB_TOKEN_2', 'API_KEY=${SAMPLE_API_KEY_1}', 'api_key=YOUR_API_KEY',
  'token: {{ secrets.TOKEN1 }}', 'password: ********', 'Authorization: Bearer <token>', 'Authorization: Bearer token',
  'ssh://git@git.sample.internal/sample/app1.git', 'git clone https://oauth2:$GITLAB_TOKEN@gitlab.sample.com/sample/app.git',
  'token: /api/v1/token2', 'Token: https://auth.sample.com/oauth2/v2/token', 'GET /api/v1/users?token=<token>',
  'https://sample.com/cb?token=abc', 'https://sample.com/api/v2?page=2&sort=name1234', 'auth.ts:12 trailing',
  'See src/token-service2.ts:45', 'key: value12345', 'Primary key: user_id1234', 'Token [REDACTED:token] expires after 15 minutes',
  'password: [REDACTED:env-value]', '`password: reset via email`', '`/tdk-plan sample-1`', 'Run `/usr/local/bin/sample --verbose` now',
  'db.sample.internal:5432', '10.0.0.5/24', 'x /a/b\\ c /d/e', '**Token:** refresh flow',
  '| Token: 15-minute expiry |', '| Token | refresh flow |', "It's the token: abc12345xyz for staging", 'Token: access+refresh', 'Token: opaque/JWT',
  'secret=os.environ["SECRET"]', 'const token = jwt.sign(payload, key)', 'const token = process.env[envKey] || process.env.API_TOKEN;', 'const envKey = `API_TOKEN_${name}`;',
  'https://[REDACTED:token]@github.com/sample/app.git',
  '"Authorization": "Bearer <token>"', '"Authorization": "Bearer ${TOKEN}"', '"Authorization": "Bearer token"',
];

/** `[input, output, redactions]`: the credential is replaced and every other byte stays. */
export const REDACTED: Array<[string, string, number]> = [
  ['password=hunter2sample', `password=${ENV}`, 1],
  ['API_KEY=sk-sample1234567890abcdef', 'API_KEY=[REDACTED:api-key]', 1],
  [`note ${TOKEN} end`, `note ${GH} end`, 1],
  ['https://user:pass@sample.example.com/x', '[REDACTED:basic-auth-url]', 1],
  [KEY_BLOCK, '[REDACTED:private-key-block]', 1],
  [`before\n${KEY_BLOCK}\nafter`, 'before\n[REDACTED:private-key-block]\nafter', 1],
  [`Token: ${TOKEN} (expires 2026-12)`, `Token: ${GH} (expires 2026-12)`, 1],
  [`GITHUB_TOKEN: ${TOKEN} # personal`, `GITHUB_TOKEN: ${GH} # personal`, 1],
  [`GH_TOKEN: ${TOKEN}, rotate monthly`, `GH_TOKEN: ${GH}, rotate monthly`, 1],
  [`Run \`/usr/local/bin/sample --token ${TOKEN}\` now`, `Run \`/usr/local/bin/sample --token ${GH}\` now`, 1],
  [`Run "/opt/sample/deploy ${TOKEN}"`, `Run "/opt/sample/deploy ${GH}"`, 1],
  [`See file:///home/sample/${TOKEN}`, `See file:///home/sample/${GH}`, 1],
  ['password: hunter2sample ', `password: ${ENV} `, 1],
  ['password: hunter2sample  ', `password: ${ENV}  `, 1],
  ['token:\n  hunter2sample', `token:\n  ${ENV}`, 1],
  ['password: hunter2sample\r\nnext', `password: ${ENV}\r\nnext`, 1],
  [`- Is \`DB_PASSWORD=Sup3rS3cret9\` ok?\n- CI uses ${TOKEN} here.`, `- Is \`DB_PASSWORD=${ENV}\` ok?\n- CI uses ${GH} here.`, 2],
  ['`DB_PASSWORD=Sup3rS3cret9`', `\`DB_PASSWORD=${ENV}\``, 1],
  [`\`DB_PASSWORD=Sup3rS3cret9\`\nmore \` text ${TOKEN}`, `\`DB_PASSWORD=${ENV}\`\nmore \` text ${GH}`, 2],
  ['- Is `TOKEN=abc123def456` ok?\n- password=hunter2sample', `- Is \`TOKEN=${ENV}\` ok?\n- password=${ENV}`, 2],
  [`- Is \`DB_PASSWORD=Sup3rS3cret9\` ok?\n${KEY_BLOCK}`, `- Is \`DB_PASSWORD=${ENV}\` ok?\n[REDACTED:private-key-block]`, 2],
  [`- set DB_PASSWORD=Sup3rS3cret9" ok\n- CI uses ${TOKEN} here.`, `- set DB_PASSWORD=${ENV}" ok\n- CI uses ${GH} here.`, 2],
  [`- Is \`DB_PASSWORD: Sup3rS3cret9\` ok?\n- CI uses ${TOKEN} here.`, `- Is \`DB_PASSWORD: ${ENV}\` ok?\n- CI uses ${GH} here.`, 2],
  ['`API_KEY=sk-sample1234567890abcdef`', '`API_KEY=[REDACTED:api-key]`', 1],
  ['**Password:** hunter2sample', `**Password:** ${ENV}`, 1],
  ['**Password**: hunter2sample', `**Password**: ${ENV}`, 1],
  ['{"token":"abc12345xyz"}', `{"token":"${ENV}"}`, 1],
  ['"apiKey": "abc12345xyz",', `"apiKey": "${ENV}",`, 1],
  ['password = "hunter2sample"', `password = "${ENV}"`, 1],
  ['password=hunter2sample # staging', `password=${ENV} # staging`, 1],
  ['(password=hunter2sample).', `(password=${ENV}).`, 1],
  ['--password=hunter2sample', `--password=${ENV}`, 1],
  ['API key: abc12345xyz', `API key: ${ENV}`, 1],
  ['clientSecret: abc12345xyz', `clientSecret: ${ENV}`, 1],
  ['GET /api/v1/users?token=abc12345xyz', `GET /api/v1/users?token=${ENV}`, 1],
  [`Authorization: Bearer ${JWT}`, 'Authorization: Bearer [REDACTED:jwt]', 1],
  ['Authorization: Bearer abc123def456ghi', 'Authorization: Bearer [REDACTED:bearer]', 1],
  ['curl -H "Authorization: Bearer abc123def456ghi" https://api.sample.com/x', 'curl -H "Authorization: Bearer [REDACTED:bearer]" https://api.sample.com/x', 1],
  [`https://api.sample.com/hooks/${TOKEN}/x`, `https://api.sample.com/hooks/${GH}/x`, 1],
  ['https://proxy.sample.com/fetch?url=https://user:pass@sample.example.com/x', 'https://proxy.sample.com/fetch?url=[REDACTED:basic-auth-url]', 1],
  ['postgres://sample:pass@db.sample.internal/app.', '[REDACTED:db-url].', 1],
  ['[link](https://user:pass@sample.example.com/x)', '[link]([REDACTED:basic-auth-url])', 1],
  ['https://sample.com/file?X-Amz-Signature=abcdef0123456789', '[REDACTED:signed-url]', 1],
  [AWS_ID, '[REDACTED:aws-key-id]', 1],
  ["curl -H 'Authorization: Bearer abc123def456ghi' https://api.sample.com/x", "curl -H 'Authorization: Bearer [REDACTED:bearer]' https://api.sample.com/x", 1],
  ["curl -H 'Accept: x' -H 'Authorization: Bearer abc123def456ghi' https://api.sample.com/x", "curl -H 'Accept: x' -H 'Authorization: Bearer [REDACTED:bearer]' https://api.sample.com/x", 1],
  ["curl --header 'PRIVATE-TOKEN: glpat-abcdefghij0123456789' https://gitlab.sample.com/api/v4/projects", `curl --header 'PRIVATE-TOKEN: ${ENV}' https://gitlab.sample.com/api/v4/projects`, 1],
  ["Don't set 'password: hunter2sample' here, it's wrong", `Don't set 'password: ${ENV}' here, it's wrong`, 1],
  ['{"password":"hunter2sample","user":"bob"}', `{"password":"${ENV}","user":"bob"}`, 1],
  ["{ password: 'hunter2sample', user: 'bob' }", `{ password: '${ENV}', user: 'bob' }`, 1],
  ['Request body: `{"password":"hunter2sample","user":"bob"}`', `Request body: \`{"password":"${ENV}","user":"bob"}\``, 1],
  ['| password: hunter2sample |', `| password: ${ENV} |`, 1],
  ['| DB_PASSWORD: Sup3rS3cret9 | staging |', `| DB_PASSWORD: ${ENV} | staging |`, 1],
  ['password: "Correct-Horse!Battery"', `password: "${ENV}"`, 1],
  ['https://sample.com/cb?auth=abc123def456', '[REDACTED:signed-url]', 1],
  ['_Password_: hunter2sample', `_Password_: ${ENV}`, 1],
  ['__Password__: hunter2sample', `__Password__: ${ENV}`, 1],
  [`git clone https://${TOKEN}@github.com/sample/app.git`, `git clone https://${GH}@github.com/sample/app.git`, 1],
  ['Password=Sup3rS3cret9;Database=app', `Password=${ENV};Database=app`, 1],
  ['grant=1&password=hunter2sample&grant_type=password', `grant=1&password=${ENV}&grant_type=password`, 1],
  ['-----BEGIN PGP PRIVATE KEY BLOCK-----\nsampleKeyBytes\n-----END PGP PRIVATE KEY BLOCK-----', '[REDACTED:private-key-block]', 1],
  [`github_pat_${'A'.repeat(30)}`, '[REDACTED:github-token]', 1],
  ['[REDACTED:token] GET /api/v1/users password=hunter2sample', `[REDACTED:token] GET /api/v1/users password=${ENV}`, 1],
  ['x /a/b\\ c /d/e password=hunter2sample', `x /a/b\\ c /d/e password=${ENV}`, 1],
  ['"Authorization": "Bearer abc123def456ghi"', '"Authorization": "Bearer [REDACTED:bearer]"', 1],
  ["headers: { Authorization: 'Bearer abc123def456ghi' }", "headers: { Authorization: 'Bearer [REDACTED:bearer]' }", 1],
  ['Authorization: "Bearer abc123def456ghi"', 'Authorization: "Bearer [REDACTED:bearer]"', 1],
  ["fetch(url, { headers: { 'Authorization': 'Bearer abc123def456ghi' } })", "fetch(url, { headers: { 'Authorization': 'Bearer [REDACTED:bearer]' } })", 1],
  ['`{"headers": {"Authorization": "Bearer abc123def456ghi"}}`', '`{"headers": {"Authorization": "Bearer [REDACTED:bearer]"}}`', 1],
  ['Authorization: Basic dXNlcjpwYXNz', 'Authorization: Basic [REDACTED:basic-auth]', 1],
  ['"Authorization": "Basic dXNlcjpwYXNz"', '"Authorization": "Basic [REDACTED:basic-auth]"', 1],
  ['https://gitlab.sample.com/api/v4/projects?private_token=abc123def456', '[REDACTED:signed-url]', 1],
  ['https://sample.com/oauth/token?client_secret=abc123def456', '[REDACTED:signed-url]', 1],
  ['https://sample.com/cb?refresh_token=abc123def456', '[REDACTED:signed-url]', 1],
  ['https://sample.com/x?access_key=abc123def456', '[REDACTED:signed-url]', 1],
  ['https://sample.com/x?id_token=abc123def456', '[REDACTED:signed-url]', 1],
  ['https://sample.com/cb#access_token=abc123def456&token_type=bearer', '[REDACTED:signed-url]', 1],
  ['curl -d "{\\"password\\":\\"hunter2sample\\"}" https://api.sample.com/login', `curl -d "{\\"password\\":\\"${ENV}\\"}" https://api.sample.com/login`, 1],
  ['PASSWORD := hunter2sample', `PASSWORD := ${ENV}`, 1],
  // Escaped value quotes inside a shell or JSON string: the `\` stays, only the value goes.
  ['bash -c "API_KEY=\\"abc123def456ghi\\" ./run"', `bash -c "API_KEY=\\"${ENV}\\" ./run"`, 1],
  ['docker run -e "DB_PASSWORD=\\"abc123def456ghi\\"" img', `docker run -e "DB_PASSWORD=\\"${ENV}\\"" img`, 1],
  ['ssh host "export API_TOKEN=\\"abc123def456ghi\\""', `ssh host "export API_TOKEN=\\"${ENV}\\""`, 1],
  ['echo "token=\\"abc123def456ghi\\""', `echo "token=\\"${ENV}\\""`, 1],
  ['curl -H "password: \\"abc123def456ghi\\"" u', `curl -H "password: \\"${ENV}\\"" u`, 1],
  ['curl -d "{password: \\"abc123def456ghi\\"}" u', `curl -d "{password: \\"${ENV}\\"}" u`, 1],
  ['curl -H "Authorization: \\"Bearer abc123def456ghi\\"" u', 'curl -H "Authorization: \\"Bearer [REDACTED:bearer]\\"" u', 1],
];

/** Kept unchanged on purpose: a credential-looking line the push does not recognize. The report shows no count for them. */
export const ACCEPTED_FAIL_OPEN: string[] = [
  'Password: hunter2sample (staging)', 'set password: hunter2sample then login', 'api_key: "abc 123"',
  'password: correcthorsebattery', 'password=changeme', 'token: abc-123', 'api_key: tiny-fake',
  'export DATABASE_PASSWORD=another-fake-value', 'token: 123456', '| password | hunter2sample |', '--password hunter2sample',
  'token:\n\nhunter2sample', 'token:abc12345xyz', 'password: P@ss!word#x', 'Password: 12345678',
  'password: hunter2sample # staging', '`DB_PASSWORD`: Sup3rS3cret9',
  'Authorization: Bearer abcdefghijklmnopqrst', 'Authorization: Token abcdefghijklmnopqrst', 'Authorization: Bearer abc123def456ghi (staging)',
];

/** Replaced on purpose although they are not credentials; the count shows in the run report. `[input, output]`. */
export const ACCEPTED_OVER_REDACTION: Array<[string, string]> = [
  ['Secret: AES-256-GCM', `Secret: ${ENV}`],
  ['Token: JWT-RS256', `Token: ${ENV}`],
  ['sort_key=created_at2', `sort_key=${ENV}`],
  ['token=v2', `token=${ENV}`],
  ['token: "v2"', `token: "${ENV}"`],
  ['const token = getToken();', `const token = ${ENV};`],
  ['secret = secrets.token_hex(32)', `secret = ${ENV}`],
  ['https://sample.com/x?next_token=abc123def456', '[REDACTED:signed-url]'],
  ['"token": "opaque/JWT"', `"token": "${ENV}"`],
  ['see -----BEGIN PRIVATE KEY----- header\nrest of text', 'see [REDACTED:private-key-block]'],
  // A word of 8 or more characters after `Basic` reads as base64 and is replaced, whatever it means.
  ['Authorization: Basic PLACEHOLDER', 'Authorization: Basic [REDACTED:basic-auth]'],
  ['Authorization: Basic username', 'Authorization: Basic [REDACTED:basic-auth]'],
  ['Authorization: Basic CREDENTIALS', 'Authorization: Basic [REDACTED:basic-auth]'],
];

/** Secrets that a carrier holds: the text, the marker that replaces it, and the part that must not survive. */
export const SECRETS: Array<{ text: string; replaced: string; value: string }> = [
  { text: TOKEN, replaced: GH, value: TOKEN },
  { text: JWT, replaced: '[REDACTED:jwt]', value: JWT },
  { text: 'sk-sample1234567890abcdef', replaced: '[REDACTED:api-key]', value: 'sk-sample1234567890abcdef' },
  { text: 'xoxb-1234-sampleSample', replaced: '[REDACTED:slack-token]', value: 'xoxb-1234-sampleSample' },
  { text: 'https://user:pass@sample.example.com/x', replaced: '[REDACTED:basic-auth-url]', value: 'user:pass' },
  { text: 'password=hunter2sample', replaced: `password=${ENV}`, value: 'hunter2sample' },
  { text: 'password: hunter2sample', replaced: `password: ${ENV}`, value: 'hunter2sample' },
  { text: 'Authorization: Bearer abc123def456ghi', replaced: 'Authorization: Bearer [REDACTED:bearer]', value: 'abc123def456ghi' },
  { text: '"token":"abc12345xyz"', replaced: `"token":"${ENV}"`, value: 'abc12345xyz' },
  { text: 'PRIVATE-TOKEN: glpat-abcdefghij0123456789', replaced: `PRIVATE-TOKEN: ${ENV}`, value: 'glpat-abcdefghij0123456789' },
  { text: '"Authorization": "Bearer abc123def456ghi"', replaced: '"Authorization": "Bearer [REDACTED:bearer]"', value: 'abc123def456ghi' },
  { text: 'Authorization: Basic dXNlcjpwYXNz', replaced: 'Authorization: Basic [REDACTED:basic-auth]', value: 'dXNlcjpwYXNz' },
];

/**
 * Carriers with a quote that never closes (`§` is where the secret goes). The output is the carrier with the secret
 * replaced, one replacement, except for the secrets listed here, which the open quote swallows and which stay as they are.
 */
export const OPEN_CARRIERS = ['password: "abc §', "SECRET='open §"];
export const OPEN_CARRIER_KEPT: Array<[string, string]> = [
  ['password: "abc §', '"token":"abc12345xyz"'], ['password: "abc §', '"Authorization": "Bearer abc123def456ghi"'],
];
