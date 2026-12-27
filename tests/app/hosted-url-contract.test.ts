import { execFile, execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { createServer as createProxy } from 'node:http';
import { createServer, request as httpsRequest } from 'node:https';
import { connect, type Server, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { buffer } from 'node:stream/consumers';
import { promisify } from 'node:util';
import { toNodeHandler } from 'better-auth/node';
import { createLocalJWKSet, jwtVerify } from 'jose';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createTestWalletGate } from './database-fixture';
import { ManagementBrowser, type TestGate } from './management-fixture';

const website = 'https://walletauth.dev';
const hosted = 'https://id.walletauth.dev';
const selfHosted = 'https://self-hosted.walletauth.test';
const issuer = hosted + '/api/auth';
const discovery = '/api/auth/.well-known/openid-configuration';
const applications = '/api/applications';
const execute = promisify(execFile);
const trust = new Set([website, hosted, selfHosted].map(origin => new URL(origin).hostname));
const services = new Map<string, TestGate>();
const trace: { origin: string; method: string; path: string; carriesCredentials: boolean }[] = [];
const servers: Server[] = [];
const connections = new Set<Socket>();
let root: string;
let certificate: Buffer;
let tlsPort: number;
let cliEnv: NodeJS.ProcessEnv;

async function listen(server: Server) {
  servers.push(server);
  server.on('connection', (socket: Socket) => {
    connections.add(socket);
    socket.once('close', () => connections.delete(socket));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a loopback listener.');
  return address.port;
}

async function service(origin: string) {
  const gate = await createTestWalletGate({
    origin, databasePath: join(root, new URL(origin).hostname + '.sqlite'),
    secret: 'isolated-url-contract-test-only-0123456789abcdef',
  });
  services.set(origin, gate);
  return new ManagementBrowser({ ...gate, handle: send }, origin);
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'walletauth-url-contract-'));
  const keyPath = join(root, 'key.pem');
  const certPath = join(root, 'fixture.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1',
    '-nodes', '-sha256', '-subj', '/CN=id.walletauth.dev', '-days', '1',
    '-addext', 'subjectAltName=' + [...trust].map(host => 'DNS:' + host).join(','),
    '-keyout', keyPath, '-out', certPath], { stdio: 'ignore' });
  certificate = await readFile(certPath);
  const guidance = await readFile('knowledge/public/reference/urls.md', 'utf8');
  tlsPort = await listen(createServer({ key: await readFile(keyPath), cert: certificate }, toNodeHandler(async request => {
    const url = new URL(request.url);
    trace.push({ origin: url.origin, method: request.method, path: url.pathname,
      carriesCredentials: request.headers.has('authorization') || request.headers.has('cookie') ||
        request.body !== null || url.search !== '' });
    if (url.origin === website && url.pathname === '/reference/urls/index.md' && request.method === 'GET') {
      return new Response(guidance, { headers: { 'content-type': 'text/markdown' } });
    }
    return services.get(url.origin)?.handle(request) ?? new Response(null, { status: 404 });
  })));
  // Route fixture authorities to loopback for the real CLI's HTTPS fetches.
  // Reject other destinations and leave the local OAuth callback outside the tunnel.
  const proxy = createProxy((_request, response) => response.writeHead(403).end());
  proxy.on('connect', (request, client, head) => {
    if (![...trust].some(host => request.url === host + ':443')) {
      client.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    const upstream = connect(tlsPort, '127.0.0.1', () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      upstream.write(head);
      upstream.pipe(client);
      client.pipe(upstream);
    });
    upstream.on('error', () => client.destroy());
    client.on('error', () => upstream.destroy());
    client.once('close', () => upstream.destroy());
    upstream.once('close', () => client.destroy());
  });
  const proxyUrl = 'http://127.0.0.1:' + await listen(proxy);
  cliEnv = { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_EXTRA_CA_CERTS: certPath, NODE_TLS_REJECT_UNAUTHORIZED: '1',
    HTTP_PROXY: proxyUrl, http_proxy: proxyUrl, HTTPS_PROXY: proxyUrl, https_proxy: proxyUrl,
    NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1' };
  await service(hosted);
});

afterAll(async () => {
  for (const socket of connections) socket.destroy();
  await Promise.all(servers.map(server => new Promise<void>(resolve => server.close(() => resolve()))));
  for (const gate of services.values()) gate.close();
  if (root) await rm(root, { recursive: true, force: true });
});

async function send(request: Request) {
  const { hostname, host, pathname, search } = new URL(request.url);
  const body = request.body ? Buffer.from(await request.arrayBuffer()) : undefined;
  const response = await new Promise<import('node:http').IncomingMessage>((resolve, reject) => {
    const transport = httpsRequest({ hostname: '127.0.0.1', servername: hostname, port: tlsPort,
      path: pathname + search, ca: certificate, method: request.method, agent: false,
      headers: { ...Object.fromEntries(request.headers), host, ...(body && { 'content-length': body.length }) },
    }, resolve);
    transport.once('error', reject);
    transport.end(body);
  });
  const headers = new Headers();
  for (let index = 0; index < response.rawHeaders.length; index += 2) {
    headers.append(response.rawHeaders[index], response.rawHeaders[index + 1]);
  }
  const bodyBytes = await buffer(response);
  return new Response(bodyBytes.length ? new Uint8Array(bodyBytes) : null, { status: response.statusCode, headers });
}

function cli(directory: string, ...args: string[]) {
  const child = spawn(process.execPath, ['--import', 'tsx', 'cli/index.ts', ...args, '--state-dir', directory],
    { env: cliEnv, stdio: ['ignore', 'pipe', 'pipe'], timeout: 20_000 });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  return { firstLine: () => lines.next(), done: once(child, 'close').then(([code]) => ({ code, stdout, stderr })),
    stop: () => child.kill() };
}

async function approveBrowserLogin(browser: ManagementBrowser, url: URL, permissions: Record<string, string[]>, accept: boolean) {
  expect(url.origin).toBe(hosted);
  expect(url.pathname).toBe('/api/auth/oauth2/authorize');
  const response = await browser.request(url.pathname + url.search);
  expect(response.status).toBe(302);
  const approvalLink = new URL(response.headers.get('location')!, hosted);
  expect(approvalLink.origin + approvalLink.pathname).toBe(hosted + '/');
  expect(approvalLink.hash).toMatch(/^#cli=.+/);
  const approvalPath = '/api/management/approval/' + approvalLink.hash.slice('#cli='.length);
  const decision = { accept, permissions, registration: false };
  expect((await send(new Request(hosted + applications))).status).toBe(401);
  const unsigned = new ManagementBrowser(browser.gate, hosted);
  expect((await unsigned.request(approvalPath, decision)).status).toBe(403);
  expect((await browser.request(approvalPath)).status).toBe(200);
  const approved = await browser.request(approvalPath, decision);
  expect(approved.status).toBe(200);
  const callback = new URL((await approved.json()).url);
  expect(callback.href.startsWith('http://127.0.0.1:')).toBe(true);
  expect((await fetch(callback)).ok).toBe(true);
  return approvalPath;
}

it('binds delegated browser and device listing to the identity service and keeps the website uncredentialed', async () => {
  const guide = await send(new Request(website + '/reference/urls/index.md'));
  expect(guide.ok).toBe(true);
  const source = await guide.text();
  for (const address of [website, hosted, issuer, hosted + applications]) expect(source).toContain(address);
  const browser = new ManagementBrowser({ ...services.get(hosted)!, handle: send }, hosted);
  await browser.login();
  const registered = await browser.register();
  expect(registered.status).toBe(201);
  const { application: { clientId } } = await registered.json();
  const permissions = { [clientId]: ['read'] };
  const start = trace.length;
  const directory = join(root, 'browser-cli');
  const login = cli(directory, 'login', '--origin', hosted, '--no-open');
  let approvalPath: string;
  try {
    const { value } = await login.firstLine();
    approvalPath = await approveBrowserLogin(browser, new URL(JSON.parse(value!).authorization_url), permissions, true);
    expect((await login.done).code).toBe(0);
    const listed = await cli(directory, 'list').done;
    expect(listed.code).toBe(0);
    expect(JSON.parse(listed.stdout).applications.map((app: { clientId: string }) => app.clientId)).toEqual([clientId]);
  } finally { login.stop(); }
  expect(trace.slice(start).map(({ method, path }) => method + ' ' + path)).toEqual([
    'GET /api/auth/oauth2/authorize', 'GET /api/applications', 'POST ' + approvalPath,
    'GET ' + approvalPath, 'POST ' + approvalPath, 'POST /api/auth/oauth2/token', 'GET /api/applications',
  ]);
  const beforeRebind = trace.length;
  expect((await cli(directory, 'login', '--origin', selfHosted, '--no-open').done).stderr).toMatch(/another profile/i);
  expect(trace).toHaveLength(beforeRebind);

  const deviceDirectory = join(root, 'device-cli');
  const device = cli(deviceDirectory, 'login', '--device', '--origin', hosted);
  try {
    const { value } = await device.firstLine();
    const { verification_uri_complete, user_code } = JSON.parse(value!);
    const url = new URL(verification_uri_complete);
    expect(url.origin + url.pathname).toBe(hosted + '/device');
    const review = await browser.request('/api/management/device', { action: 'review', user_code });
    expect(review.status).toBe(200);
    const decision = await browser.request('/api/management/device', {
      action: 'decide', user_code, accept: true, offline: true, confirmed: true, registration: false, permissions,
    });
    expect(decision.status).toBe(200);
    expect((await device.done).code).toBe(0);
    const listed = await cli(deviceDirectory, 'list').done;
    expect(listed.code).toBe(0);
    expect(JSON.parse(listed.stdout).applications.map((app: { clientId: string }) => app.clientId)).toEqual([clientId]);
  } finally { device.stop(); }

  const deniedDirectory = join(root, 'denied-cli');
  const denied = cli(deniedDirectory, 'login', '--origin', hosted, '--no-open');
  try {
    const { value } = await denied.firstLine();
    await approveBrowserLogin(browser, new URL(JSON.parse(value!).authorization_url), {}, false);
    expect((await denied.done).code).toBe(3);
    await expect(stat(join(deniedDirectory, 'default.json'))).rejects.toMatchObject({ code: 'ENOENT' });
  } finally { denied.stop(); }
  expect(trace.filter(entry => entry.origin === website)).toEqual([
    { origin: website, path: '/reference/urls/index.md', method: 'GET', carriesCredentials: false },
  ]);
  expect(trace.every(entry => entry.origin === website || entry.origin === hosted)).toBe(true);
}, 45_000);

it('publishes the exact anonymous issuer and preserves the verified subject on restart', async () => {
  const metadata = await send(new Request(hosted + discovery));
  expect(metadata.ok).toBe(true);
  expect(metadata.headers.get('content-type')).toMatch(/application\/json/);
  const advertised = await metadata.json();
  expect(advertised).toMatchObject({ issuer, authorization_endpoint: issuer + '/oauth2/authorize',
    token_endpoint: issuer + '/oauth2/token', revocation_endpoint: issuer + '/oauth2/revoke',
    userinfo_endpoint: issuer + '/oauth2/userinfo', jwks_uri: issuer + '/jwks',
    device_authorization_endpoint: issuer + '/device/code',
  });
  expect(advertised.grant_types_supported).not.toContain('urn:walletgate:oauth:grant-type:wallet-session');
  expect((await send(new Request(hosted + '/.well-known/openid-configuration'))).status).toBe(404);

  const gate = services.get(hosted)!;
  const browser = new ManagementBrowser({ ...gate, handle: send }, hosted);
  for (const invalidDomain of ['walletauth.dev', 'unrelated.example']) {
    const challenge = await browser.request('/api/challenge', { address: browser.account.address, chainId: 1 });
    expect(challenge.status).toBe(200);
    const { message } = await challenge.json();
    expect(message.startsWith('id.walletauth.dev wants you')).toBe(true);
    const altered = message.replace(/^id\.walletauth\.dev/, invalidDomain);
    const rejected = await browser.request('/api/verify', {
      message: altered, signature: await browser.account.signMessage({ message: altered }),
    });
    expect(rejected.status).toBe(401);
    expect((await browser.request('/api/session')).status).toBe(401);
  }
  await browser.login();
  const registration = await browser.register();
  expect(registration.status).toBe(201);
  const { application: { clientId }, clientSecret } = await registration.json();
  const redirectUri = 'https://rp.example/callback';
  async function identity(session: ManagementBrowser) {
    const verifier = randomBytes(32).toString('base64url');
    const query = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code',
      scope: 'openid', state: 'test-state', code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    });
    const authorization = await session.request('/api/auth/oauth2/authorize?' + query);
    expect(authorization.status).toBe(302);
    const view = new URL(authorization.headers.get('location')!, hosted);
    expect(view.origin + view.pathname).toBe(hosted + '/');
    expect(view.hash).toMatch(/^#authorize=.+/);
    const path = '/api/authorization/' + view.hash.slice('#authorize='.length);
    expect((await session.request(path)).status).toBe(200);
    const consent = await session.request(path, { accept: true });
    expect(consent.status).toBe(200);
    const callback = new URL((await consent.json()).url);
    expect(callback.origin + callback.pathname).toBe(redirectUri);
    expect(callback.searchParams.get('state')).toBe('test-state');
    const exchange = await send(new Request(advertised.token_endpoint, { method: 'POST',
      headers: { authorization: 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64') },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: callback.searchParams.get('code')!,
        code_verifier: verifier, redirect_uri: redirectUri }),
    }));
    expect(exchange.ok).toBe(true);
    const keys = createLocalJWKSet(await (await send(new Request(advertised.jwks_uri))).json());
    const { payload } = await jwtVerify((await exchange.json()).id_token, keys, { issuer, audience: clientId });
    return { issuer: payload.iss, subject: payload.sub };
  }
  const first = await identity(browser);
  expect(first).toEqual({ issuer, subject: browser.account.address.toLowerCase() });
  services.delete(hosted);
  gate.close();
  const restarted = await service(hosted);
  restarted.account = browser.account;
  await restarted.login();
  expect(await identity(restarted)).toEqual(first);
});

it('uses the self-hosted issuer for a separate authorized application read', async () => {
  const start = trace.length;
  const browser = await service(selfHosted);
  const metadata = await send(new Request(selfHosted + discovery));
  expect(metadata.ok).toBe(true);
  expect((await metadata.json()).issuer).toBe(selfHosted + '/api/auth');
  await browser.login();
  const registered = await browser.register();
  expect(registered.status).toBe(201);
  const { application: { clientId } } = await registered.json();
  const tokens = await browser.authorize({ [clientId]: ['read'] }, false);
  expect(tokens.issuer).toBe(selfHosted + '/api/auth');
  const response = await browser.api(applications + '/' + clientId, tokens.access_token);
  expect(response.status).toBe(200);
  expect((await response.json()).application.clientId).toBe(clientId);
  expect(trace.slice(start).every(entry => entry.origin === selfHosted)).toBe(true);
});

it('reports that the hosted profile is ineligible for autonomous CLI operations', async () => {
  const start = trace.length;
  const state = join(root, 'hosted-agent');
  const executable = process.env.AGENT_AUTH_TEST_EXECUTABLE;
  const init = ['init', '--origin', hosted];
  const env = { ...cliEnv, XDG_STATE_HOME: state };
  const attempt = executable ? execute(executable, init, { env }) : execute(process.execPath, [
    '--import', 'tsx', '--input-type=module', '-e',
    'import { runAgentCommand } from "./cli/agent-distribution.ts"; await runAgentCommand(process.argv.slice(1));',
    '--', ...init,
  ], { env });
  await expect(attempt).rejects.toMatchObject({ code: 3, stderr: expect.stringContaining('compatibility') });
  expect(trace.slice(start)).toEqual([{ origin: hosted, method: 'GET', path: discovery, carriesCredentials: false }]);
  await expect(stat(join(state, 'walletgate', 'agent-runtime.json'))).rejects.toMatchObject({ code: 'ENOENT' });
});
