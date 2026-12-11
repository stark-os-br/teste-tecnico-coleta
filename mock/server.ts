/**
 * SocialGraph — simulador local da API social usada pela coleta.
 *
 * Simula o comportamento de uma API de rede social de verdade:
 * limite de chamadas por app e por conta, bloqueio para quem insiste
 * depois do 429, tokens que expiram e são renovados (OAuth com rotação
 * e detecção de reuso), tokens revogados, falhas passageiras, lentidão
 * e respostas corrompidas. Contrato em docs/socialgraph-api.md.
 *
 * Endpoints com prefixo /__ não existem na API real: servem para você
 * inspecionar e zerar o simulador enquanto desenvolve.
 *
 * Não altere este arquivo — ele não faz parte da solução.
 */

// Perfil de contas (n = últimos 5 dígitos do externalId)
const RULES = {
  revoked: (n: number) => n % 20 === 7,
  noPermission: (n: number) => n % 30 === 13,
  alwaysDown: (n: number) => n === 59,
  expiring: (n: number) => n % 12 === 2,
  transient: (n: number) => n % 10 === 3,
  slow: (n: number) => n % 15 === 5,
  corrupt: (n: number) => n % 25 === 11,
};

const PORT = Number(process.env.PORT ?? 4010);
const WINDOW_MS = 10_000;
const APP_LIMIT = 30;
const ACCOUNT_LIMIT = 3;
const PENALTY_THRESHOLD = 10;
const PENALTY_MS = 60_000;

type Session = { access: string; refresh: string; usedRefresh: Set<string>; gen: number; revoked: boolean };

const state = {
  total: 0,
  byAccount: new Map<string, number>(),
  attempts: new Map<string, number>(),
  appWindow: { id: -1, count: 0, rejected: 0 },
  accountWindows: new Map<string, { id: number; count: number }>(),
  peakAppPerWindow: 0,
  rateLimited: 0,
  blockedUntil: 0,
  penalties: 0,
  blockedHits: 0,
  sessions: new Map<string, Session>(),
  refreshCalls: new Map<string, number>(),
  refreshReuse: 0,
};

function reset() {
  state.total = 0;
  state.byAccount.clear();
  state.attempts.clear();
  state.appWindow = { id: -1, count: 0, rejected: 0 };
  state.accountWindows.clear();
  state.peakAppPerWindow = 0;
  state.rateLimited = 0;
  state.blockedUntil = 0;
  state.penalties = 0;
  state.blockedHits = 0;
  state.sessions.clear();
  state.refreshCalls.clear();
  state.refreshReuse = 0;
}

const accountNumber = (externalId: string) => Number.parseInt(externalId.slice(-5), 10);

function session(externalId: string): Session {
  let s = state.sessions.get(externalId);
  if (!s) {
    const n = accountNumber(externalId);
    s = {
      // Contas "expiring" começam com o access token já vencido.
      access: RULES.expiring(n) ? '__expirado__' : `tok_${externalId}`,
      refresh: `rt_${externalId}`,
      usedRefresh: new Set(),
      gen: 0,
      revoked: RULES.revoked(n),
    };
    state.sessions.set(externalId, s);
  }
  return s;
}

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function retryAfterSeconds(now: number) {
  return Math.max(1, Math.ceil((WINDOW_MS - (now % WINDOW_MS)) / 1000));
}

/** Conta a chamada nas janelas de limite. Devolve uma resposta 429 se estourou. */
function rateLimit(externalId: string | null): { blocked?: Response; usage: Record<string, string> } {
  const now = Date.now();
  if (now < state.blockedUntil) {
    state.blockedHits++;
    return {
      usage: {},
      blocked: json(
        429,
        { error: { code: 368, message: 'App bloqueado temporariamente por excesso de chamadas após limite' } },
        { 'retry-after': String(Math.ceil((state.blockedUntil - now) / 1000)) },
      ),
    };
  }
  const windowId = Math.floor(now / WINDOW_MS);
  if (state.appWindow.id !== windowId) state.appWindow = { id: windowId, count: 0, rejected: 0 };
  state.appWindow.count++;
  state.peakAppPerWindow = Math.max(state.peakAppPerWindow, state.appWindow.count);

  let accCount = 0;
  if (externalId) {
    let acc = state.accountWindows.get(externalId);
    if (!acc || acc.id !== windowId) {
      acc = { id: windowId, count: 0 };
      state.accountWindows.set(externalId, acc);
    }
    accCount = ++acc.count;
  }

  const usage = { 'x-app-usage': JSON.stringify({ call_count: Math.round((state.appWindow.count / APP_LIMIT) * 100) }) };
  if (state.appWindow.count > APP_LIMIT || accCount > ACCOUNT_LIMIT) {
    state.rateLimited++;
    state.appWindow.rejected++;
    if (state.appWindow.rejected > PENALTY_THRESHOLD) {
      state.blockedUntil = now + PENALTY_MS;
      state.penalties++;
    }
    const isApp = state.appWindow.count > APP_LIMIT;
    return {
      usage,
      blocked: json(
        429,
        { error: { code: isApp ? 4 : 32, message: isApp ? 'Limite de chamadas do app atingido' : 'Limite de chamadas da conta atingido' } },
        { 'retry-after': String(retryAfterSeconds(now)), ...usage },
      ),
    };
  }
  return { usage };
}

async function insights(req: Request, externalId: string, date: string | null) {
  state.total++;
  state.byAccount.set(externalId, (state.byAccount.get(externalId) ?? 0) + 1);

  if (!req.headers.get('x-app-id')) return json(400, { error: { code: 100, message: 'Header X-App-Id é obrigatório' } });

  const rl = rateLimit(externalId);
  if (rl.blocked) return rl.blocked;
  const usage = rl.usage;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return json(400, { error: { code: 100, message: 'Parâmetro date (YYYY-MM-DD) é obrigatório' } });
  }
  const n = accountNumber(externalId);
  if (!Number.isFinite(n)) return json(404, { error: { code: 803, message: 'Conta não encontrada' } });

  const key = `${externalId}:${date}`;
  const attempt = (state.attempts.get(key) ?? 0) + 1;
  state.attempts.set(key, attempt);

  const s = session(externalId);
  const auth = req.headers.get('authorization') ?? '';
  if (s.revoked) {
    return json(401, { error: { code: 190, error_subcode: 460, message: 'Sessão revogada pelo usuário' } }, usage);
  }
  if (auth !== `Bearer ${s.access}`) {
    // Token antigo de uma sessão que já foi renovada, ou o token inicial vencido.
    return json(401, { error: { code: 190, error_subcode: 463, message: 'Token de acesso expirado' } }, usage);
  }

  if (RULES.noPermission(n)) return json(403, { error: { code: 10, message: 'Aplicativo sem permissão para esta conta' } }, usage);
  if (RULES.alwaysDown(n)) return json(503, { error: { code: 2, message: 'Serviço temporariamente indisponível' } }, usage);
  if (RULES.transient(n) && attempt <= 2) {
    return json(attempt === 1 ? 500 : 503, { error: { code: 1, message: 'Erro desconhecido' } }, usage);
  }
  if (RULES.slow(n) && attempt === 1) await sleep(12_000);
  if (RULES.corrupt(n) && attempt === 1) {
    return new Response('{"data":{"followers":12', { status: 200, headers: { 'content-type': 'application/json', ...usage } });
  }

  const seed = n * 7919 + (Number(date.replaceAll('-', '')) % 1000);
  return json(
    200,
    { data: { followers: 1000 + (seed % 9000), reach: 200 + (seed % 5000), impressions: 400 + (seed % 12000) } },
    usage,
  );
}

async function oauthToken(req: Request) {
  state.total++;
  if (!req.headers.get('x-app-id')) return json(400, { error: 'invalid_request', error_description: 'Header X-App-Id é obrigatório' });
  const rl = rateLimit(null);
  if (rl.blocked) return rl.blocked;

  const body = (await req.json().catch(() => ({}))) as { grant_type?: string; refresh_token?: string };
  if (body.grant_type !== 'refresh_token' || !body.refresh_token) {
    return json(400, { error: 'invalid_request', error_description: 'grant_type=refresh_token e refresh_token são obrigatórios' });
  }
  const m = body.refresh_token.match(/^rt_(\d+)/);
  if (!m) return json(400, { error: 'invalid_grant', error_description: 'refresh token desconhecido' });
  const externalId = m[1];
  const s = session(externalId);
  state.refreshCalls.set(externalId, (state.refreshCalls.get(externalId) ?? 0) + 1);

  if (s.revoked) return json(400, { error: 'invalid_grant', error_description: 'sessão revogada' });
  if (s.usedRefresh.has(body.refresh_token)) {
    // Detecção de reuso: alguém usou um refresh token que já tinha sido trocado.
    state.refreshReuse++;
    s.revoked = true;
    return json(400, { error: 'invalid_grant', error_description: 'refresh token reutilizado — sessão revogada por segurança' });
  }
  if (body.refresh_token !== s.refresh) return json(400, { error: 'invalid_grant', error_description: 'refresh token inválido' });

  s.usedRefresh.add(s.refresh);
  s.gen++;
  s.access = `tok_${externalId}_g${s.gen}`;
  s.refresh = `rt_${externalId}_g${s.gen}`;
  return json(200, { access_token: s.access, refresh_token: s.refresh, expires_in: 3600 }, rl.usage);
}

Bun.serve({
  port: PORT,
  idleTimeout: 60,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/__stats') {
      return json(200, {
        total: state.total,
        peakAppPerWindow: state.peakAppPerWindow,
        appLimitPerWindow: APP_LIMIT,
        rateLimited: state.rateLimited,
        penalties: state.penalties,
        blockedHits: state.blockedHits,
        refreshReuse: state.refreshReuse,
        refreshCalls: Object.fromEntries(state.refreshCalls),
        byAccount: Object.fromEntries(state.byAccount),
      });
    }
    if (url.pathname === '/__reset' && req.method === 'POST') {
      reset();
      return json(200, { ok: true });
    }
    const m = url.pathname.match(/^\/v1\/accounts\/([^/]+)\/insights$/);
    if (m && req.method === 'GET') return insights(req, m[1], url.searchParams.get('date'));
    if (url.pathname === '/v1/oauth/token' && req.method === 'POST') return oauthToken(req);
    if (url.pathname === '/health') return json(200, { ok: true });
    return json(404, { error: { code: 803, message: 'Rota não encontrada' } });
  },
});

console.log(`SocialGraph (simulador) ouvindo em :${PORT}`);
