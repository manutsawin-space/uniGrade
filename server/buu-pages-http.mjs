export const SESSION_COOKIE = '__Host-unigrade-reg';
const COOKIE_MAX_AGE = 400 * 24 * 60 * 60;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

class SessionError extends Error {
  constructor(code, message, status = 502) {
    super(message);
    this.name = 'RegError';
    this.code = code;
    this.status = status;
  }
}
const isRegErr = err => Boolean(err && (err.name === 'RegError' || err instanceof SessionError));

const json = (status, data, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, private',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
    ...headers
  }
});

const toHex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const fromHex = hex => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};
const toBase64Url = bytes => {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = str => {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

const sha256Hex = async value => {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(String(value)));
  return toHex(new Uint8Array(digest));
};

const importSessionKey = async secret => {
  if (!secret || !/^[a-f0-9]{64}$/.test(secret)) {
    throw new SessionError('REG_SESSION_UNAVAILABLE', 'ระบบอัปเดตอัตโนมัติยังไม่พร้อม กรุณาลองใหม่', 503);
  }
  return crypto.subtle.importKey('raw', fromHex(secret), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
};

export async function sealSessionWeb(payload, host, secret) {
  const key = await importSessionKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedWithTag = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: encoder.encode(host), tagLength: 128 },
      key,
      encoder.encode(JSON.stringify(payload))
    )
  );
  // Store as [iv(12) | authTag(16) | ciphertext] to match server/reg-session.mjs format.
  const ciphertext = encryptedWithTag.subarray(0, encryptedWithTag.length - 16);
  const tag = encryptedWithTag.subarray(encryptedWithTag.length - 16);
  const packed = new Uint8Array(12 + 16 + ciphertext.length);
  packed.set(iv, 0);
  packed.set(tag, 12);
  packed.set(ciphertext, 28);
  const token = toBase64Url(packed);
  if (token.length > 3700) throw new SessionError('REG_SESSION_TOO_LARGE', 'เซสชัน REG มีขนาดเกินกำหนด', 502);
  return token;
}

export async function openSessionWeb(token, host, secret, now = Date.now()) {
  try {
    if (!token || token.length > 3700) throw Error();
    const key = await importSessionKey(secret);
    const bytes = fromBase64Url(token);
    if (bytes.length < 29) throw Error();
    const iv = bytes.subarray(0, 12);
    const tag = bytes.subarray(12, 28);
    const ciphertext = bytes.subarray(28);
    const combined = new Uint8Array(ciphertext.length + 16);
    combined.set(ciphertext, 0);
    combined.set(tag, ciphertext.length);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: encoder.encode(host), tagLength: 128 },
      key,
      combined
    );
    const data = JSON.parse(decoder.decode(plain));
    if (
      data.v !== 1 || !Number.isFinite(data.born) || data.born > now ||
      !/^[a-f0-9]{64}$/.test(data.accountKey) || !/^[a-f0-9]{64}$/.test(data.ownerHash) ||
      !Array.isArray(data.jar) || data.jar.length > 20 || !data.credentials ||
      !/^\d{8,12}$/.test(data.credentials.username) ||
      typeof data.credentials.password !== 'string' || !data.credentials.password || data.credentials.password.length > 256
    ) throw Error();
    for (const [k, c] of data.jar) {
      if (
        typeof k !== 'string' || c.host !== 'reg.buu.ac.th' ||
        !(c.path === '/' || c.path === '/registrar' || String(c.path).startsWith('/registrar/')) ||
        typeof c.value !== 'string' || /[\r\n;]/.test(c.value)
      ) throw Error();
    }
    return data;
  } catch (error) {
    if (isRegErr(error) && error.code === 'REG_SESSION_UNAVAILABLE') throw error;
    throw new SessionError('REG_SESSION_EXPIRED', 'เซสชัน REG หมดอายุ กรุณาเข้าสู่ระบบใหม่เพื่ออัปเดตอัตโนมัติ', 401);
  }
}

const clearCookieHeader = () =>
  `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

const sessionCookieHeader = token =>
  `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${COOKIE_MAX_AGE}`;

async function readLimitedJson(request, maxBytes) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > maxBytes) throw Object.assign(new Error('too large'), { status: 413 });
  const text = await request.text();
  if (encoder.encode(text).length > maxBytes) throw Object.assign(new Error('too large'), { status: 413 });
  return JSON.parse(text);
}

async function rememberFetchedSessionWeb(client, accountKey, ownerKey, host, born, credentials, secret, endSession) {
  try {
    const payload = { v: 1, jar: [...client.jar], accountKey, ownerHash: await sha256Hex(ownerKey), born, credentials };
    const token = await sealSessionWeb(payload, host, secret);
    await openSessionWeb(token, host, secret);
    return { session: { remembered: true }, cookie: sessionCookieHeader(token) };
  } catch (error) {
    if (!isRegErr(error)) throw error;
    if (endSession) await endSession(client);
    return {
      session: { remembered: false, rememberWarning: 'ดึงข้อมูลสำเร็จ แต่จำบัญชี REG บนอุปกรณ์นี้ไม่ได้ ครั้งถัดไปให้เชื่อมต่อใหม่' },
      cookie: clearCookieHeader()
    };
  }
}

const resolveSecret = env => env?.REG_SESSION_KEY || globalThis.process?.env?.REG_SESSION_KEY || '';

export function createBuuGradesPagesHandler({ load } = {}) {
  const attempts = new Map();
  return async ({ request, env = {} }) => {
    if (request.method !== 'POST') return json(405, { error: 'ใช้ POST เพื่อเชื่อมต่อ REG' }, { Allow: 'POST' });
    const reqUrl = new URL(request.url);
    const origin = request.headers.get('origin');
    if (!origin || origin !== reqUrl.origin) return json(403, { error: 'กรุณาเชื่อมต่อจากหน้า UniGrade โดยตรง' });
    if (!String(request.headers.get('content-type') || '').startsWith('application/json')) return json(415, { error: 'รูปแบบคำขอไม่ถูกต้อง' });

    let body;
    try {
      body = await readLimitedJson(request, 4096);
    } catch (error) {
      return json(error.status === 413 ? 413 : 400, { error: error.status === 413 ? 'คำขอมีขนาดเกินกำหนด' : 'รูปแบบคำขอไม่ถูกต้อง' });
    }
    if (!body || typeof body.username !== 'string' || typeof body.password !== 'string' || !/^\d{8,12}$/.test(body.username) || !body.password || body.password.length > 256) {
      return json(400, { error: 'กรอกรหัสนิสิตและรหัสผ่าน REG ให้ครบถ้วน' });
    }

    const now = Date.now();
    for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
    const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '';
    const rateKey = await sha256Hex(`${body.username}:${ip}`);
    const bucket = attempts.get(rateKey) || { until: now + 60000, count: 0 };
    if (++bucket.count > 5 || attempts.size > 10000) {
      return json(429, { error: 'ลองเชื่อมต่อบ่อยเกินไป กรุณารอ 1 นาที' }, { 'Retry-After': '60' });
    }
    attempts.set(rateKey, bucket);

    const { RegClient, fetchGrades, endRegSession } = await load();
    const client = new RegClient({ timeoutMs: 10000 });
    const retain = body.remember !== false && typeof body.ownerKey === 'string' && body.ownerKey.length > 0 && body.ownerKey.length <= 180;
    try {
      const data = await fetchGrades(client, body.username, body.password, {
        calendarOnly: body.mode === 'calendar',
        retainSession: retain
      });
      const accountKey = await sha256Hex(body.username);
      let session = { remembered: false };
      let setCookie = clearCookieHeader();
      if (retain) {
        const saved = await rememberFetchedSessionWeb(
          client, accountKey, body.ownerKey, reqUrl.host, Date.now(),
          { username: body.username, password: body.password },
          resolveSecret(env), endRegSession
        );
        session = saved.session;
        setCookie = saved.cookie;
      }
      console.info('BUU REG import REG_IMPORT_READY', { hasGrades: data.terms.length > 0, hasCalendar: Boolean(data.calendar) });
      return json(200, { ...data, accountKey, ...session }, { 'Set-Cookie': setCookie });
    } catch (error) {
      const regErr = isRegErr(error);
      const status = regErr ? error.status : 502;
      const code = regErr ? error.code : 'REG_UNAVAILABLE';
      if (status >= 500) console.warn('BUU REG import', code, regErr ? error.loginResult ?? '' : '');
      if (retain && endRegSession) await endRegSession(client);
      return json(status, { error: regErr ? error.message : 'เชื่อมต่อ REG ไม่สำเร็จ กรุณาลองใหม่', code });
    } finally {
      body.password = '';
      client.jar?.clear();
    }
  };
}

export function createBuuRefreshPagesHandler({ load } = {}) {
  const requests = new Map();
  return async ({ request, env = {} }) => {
    if (request.method !== 'POST') return json(405, { error: 'ใช้ POST เพื่ออัปเดต REG' }, { Allow: 'POST' });
    const reqUrl = new URL(request.url);
    if (request.headers.get('origin') !== reqUrl.origin) return json(403, { error: 'กรุณาอัปเดตจากหน้า UniGrade โดยตรง' });
    if (!String(request.headers.get('content-type') || '').startsWith('application/json')) return json(415, { error: 'รูปแบบคำขอไม่ถูกต้อง' });

    let body;
    try {
      body = await readLimitedJson(request, 2048);
    } catch (error) {
      return json(error.status === 413 ? 413 : 400, { error: error.status === 413 ? 'คำขอเกินขนาดที่รองรับ' : 'คำขอไม่ถูกต้อง' });
    }
    if (!body || typeof body.ownerKey !== 'string' || !body.ownerKey || body.ownerKey.length > 180 || !/^[a-f0-9]{64}$/.test(body.accountKey || '')) {
      return json(400, { error: 'กรุณาเชื่อมต่อบัญชี REG ก่อนอัปเดต' });
    }

    const { RegClient, isStudentPage, fetchGrades, endRegSession } = await load();
    const client = new RegClient({ timeoutMs: 10000 });
    const secret = resolveSecret(env);
    try {
      const cookieVal = String(request.headers.get('cookie') || '')
        .split(';')
        .map(s => s.trim())
        .find(s => s.startsWith(SESSION_COOKIE + '='))
        ?.slice(SESSION_COOKIE.length + 1);
      const session = await openSessionWeb(cookieVal, reqUrl.host, secret);
      if (session.ownerHash !== await sha256Hex(body.ownerKey) || session.accountKey !== body.accountKey) {
        throw new SessionError('REG_ACCOUNT_MISMATCH', 'บัญชีที่เชื่อมต่อ REG เปลี่ยนไป กรุณาเข้าสู่ระบบใหม่', 401);
      }
      client.jar = new Map(session.jar);

      if (body.disconnect) {
        try { if (client.jar.size) await client.request('/registrar/logout.asp'); } catch {}
        return json(200, { ok: true }, { 'Set-Cookie': clearCookieHeader() });
      }

      const now = Date.now();
      for (const [k, at] of requests) if (now - at > 60000) requests.delete(k);
      const rateKey = session.accountKey + session.ownerHash;
      if (requests.has(rateKey) && now - requests.get(rateKey) < 30000) {
        return json(429, { error: 'กรุณารอ 30 วินาทีก่อนอัปเดตอีกครั้ง' }, { 'Retry-After': '30' });
      }
      if (requests.size > 10000) return json(503, { error: 'ระบบไม่พร้อมชั่วคราว กรุณาลองใหม่' });
      requests.set(rateKey, now);

      let page = await client.request('/registrar/student.asp');
      let signedInAgain = false;
      const signIn = async () => {
        signedInAgain = true;
        client.jar.clear();
        return (await client.login(session.credentials.username, session.credentials.password)).page;
      };
      if (!isStudentPage(page)) page = await signIn();
      const read = authenticatedPage => fetchGrades(client, null, null, {
        authenticatedPage,
        retainSession: true,
        calendarOnly: body.calendarOnly === true
      });
      let data;
      try {
        data = await read(page);
      } catch (error) {
        if (signedInAgain || !isRegErr(error) || error.status !== 401) throw error;
        data = await read(await signIn());
      }
      const saved = await rememberFetchedSessionWeb(
        client, session.accountKey, body.ownerKey, reqUrl.host, session.born, session.credentials, secret, endRegSession
      );
      return json(200, { ...data, accountKey: session.accountKey, ...saved.session }, { 'Set-Cookie': saved.cookie });
    } catch (error) {
      const regErr = isRegErr(error);
      const headers = {};
      if (regErr && error.status === 401) headers['Set-Cookie'] = clearCookieHeader();
      if (body.disconnect) return json(200, { ok: true }, { 'Set-Cookie': clearCookieHeader() });
      const status = regErr ? error.status : 502;
      const code = regErr ? error.code : 'REG_UNAVAILABLE';
      if (status >= 500) console.warn('BUU REG refresh', code, regErr ? error.loginResult ?? '' : '');
      return json(status, { error: regErr ? error.message : 'อัปเดต REG ไม่สำเร็จ กรุณาลองใหม่', code }, headers);
    } finally {
      client.jar?.clear();
    }
  };
}
