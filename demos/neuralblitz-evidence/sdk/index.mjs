/**
 * NeuralBlitz Evidence SDK — verification-only candidate.
 * Wire profile: NB-EVIDENCE-DEMO/1 (restricted multiplication fixture format).
 * Caller MUST configure the expected key fingerprint independently.
 */
const encoder = new TextEncoder();
const DOMAIN = 'NB-EVIDENCE-DEMO/1\n';
export const SDK_VERSION = '0.2.0-candidate.1';
export const PROFILE = 'NB-EVIDENCE-DEMO/1';
export const MAX_BYTES = 32768;
export const MAX_TRUST_BYTES = 4096;
const MAX_DEPTH = 12;
const MAX_VALUES = 512;
const DIGEST = /^[0-9a-f]{64}$/;
const PRINTABLE = /^[\x20-\x7e]+$/;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
class InputError extends Error {
  constructor(code) { super(code); this.name = 'InputError'; this.code = code; }
}
/** JSON subset with an explicit byte/depth/value budget and duplicate detection.
 * No exponents, fractional numbers, negative zero, unsafe integers or lone surrogates.
 */
export function parseStrictJson(text, limit = MAX_BYTES) {
  if (typeof text !== 'string') throw new InputError('INPUT_NOT_TEXT');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_BYTES) throw new InputError('INVALID_LIMIT');
  if (text.length > limit || encoder.encode(text).length > limit) throw new InputError('INPUT_TOO_LARGE');
  let p = 0, count = 0;
  const fail = (code = 'MALFORMED_JSON') => { throw new InputError(code); };
  const ws = () => { while (p < text.length && ' \t\r\n'.includes(text[p])) p++; };
  const str = () => {
    if (text[p] !== '"') fail();
    const start = p++;
    while (p < text.length) {
      const c = text[p++];
      if (c === '"') {
        let s;
        try { s = JSON.parse(text.slice(start, p)); } catch { fail(); }
        if (!s.isWellFormed()) fail('INVALID_UNICODE');
        return s;
      }
      if (c === '\\') { if (p >= text.length) fail(); p++; }
      else if (c.charCodeAt(0) < 32) fail();
    }
    fail();
  };
  const value = (depth) => {
    if (depth > MAX_DEPTH) fail('DEPTH_LIMIT');
    if (++count > MAX_VALUES) fail('VALUE_LIMIT');
    ws();
    const c = text[p];
    if (c === '"') return str();
    if (c === '{') {
      p++; ws();
      const o = Object.create(null);
      if (text[p] === '}') { p++; return o; }
      while (true) {
        ws(); const k = str();
        if (own(o, k)) fail('DUPLICATE_KEY');
        ws(); if (text[p++] !== ':') fail();
        o[k] = value(depth + 1);
        ws(); if (text[p] === '}') { p++; return o; }
        if (text[p++] !== ',') fail();
      }
    }
    if (c === '[') {
      p++; ws(); const a = [];
      if (text[p] === ']') { p++; return a; }
      while (true) {
        a.push(value(depth + 1)); ws();
        if (text[p] === ']') { p++; return a; }
        if (text[p++] !== ',') fail();
      }
    }
    for (const [literal, result] of [['true', true], ['false', false], ['null', null]]) {
      if (text.startsWith(literal, p)) { p += literal.length; return result; }
    }
    const match = /^-?(?:0|[1-9][0-9]*)/.exec(text.slice(p));
    if (!match) fail();
    const token = match[0]; p += token.length;
    if (token === '-0' || /[.eE]/.test(text[p] ?? '') || !Number.isSafeInteger(Number(token))) fail('INVALID_NUMBER');
    return Number(token);
  };
  const result = value(0);
  ws(); if (p !== text.length) fail();
  return result;
}
const isRecord = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const exact = (o, ks) => isRecord(o) && Object.keys(o).length === ks.length && ks.every(k => own(o, k));
const id = (x) => typeof x === 'string' && x.length <= 120 && PRINTABLE.test(x);
const hex = (x) => typeof x === 'string' && DIGEST.test(x);
const int = (x, bound) => Number.isSafeInteger(x) && !Object.is(x,-0) && Math.abs(x) <= bound;
function bytes(s, n) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
  try {
    const raw = atob(s);
    if (raw.length !== n || btoa(raw) !== s) return null;
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  } catch { return null; }
}
function canonical(o) {
  if (o === null || typeof o !== 'object') return JSON.stringify(o);
  if (Array.isArray(o)) return '[' + o.map(canonical).join(',') + ']';
  return '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + canonical(o[k])).join(',') + '}';
}
const sha = async (value) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', value)), b => b.toString(16).padStart(2, '0')).join('');
const hashObject = (o) => sha(encoder.encode(canonical(o)));
function evidenceShape(b) {
  return exact(b,['schema','request','grant','receipt','signature','publicKey']) && b.schema === PROFILE &&
    exact(b.request,['id','principal','operation','a','b']) && id(b.request.id) && id(b.request.principal) && b.request.operation === 'multiply' && int(b.request.a,1e6) && int(b.request.b,1e6) &&
    exact(b.grant,['id','principal','capability','requestDigest']) && id(b.grant.id) && id(b.grant.principal) && id(b.grant.capability) && hex(b.grant.requestDigest) &&
    exact(b.receipt,['id','requestDigest','grantDigest','result','keyId','effectClass']) && id(b.receipt.id) && hex(b.receipt.requestDigest) && hex(b.receipt.grantDigest) && int(b.receipt.result,1e12) && hex(b.receipt.keyId) && id(b.receipt.effectClass) &&
    bytes(b.signature,64) !== null && bytes(b.publicKey,32) !== null;
}
function trustShape(t) {
  return exact(t,['schema','algorithm','publicKey','keyId','scope']) && t.schema === 'NB-DEMO-TRUST/1' && t.algorithm === 'Ed25519' && bytes(t.publicKey,32) !== null && hex(t.keyId) && t.scope === 'Disposable fixture only; not production trust';
}
export const CHECK_IDS = Object.freeze(['evidence_json','trust_json','evidence_schema','trust_schema','external_pin','request_binding','grant_binding','scope','signature','recomputation']);
/** Return a fixed-shape, stable-code report. No automatic trust, I/O, signing, or dispatch.
 * evidenceText and trustText are raw JSON strings; expectedKeyId is an independently supplied SHA-256 pin.
 * computed is withheld unless every required check passed.
 */
export async function verifyEvidence(evidenceText, trustText, expectedKeyId) {
  const checks = Object.fromEntries(CHECK_IDS.map(id => [id, {id, status:'not_run', code:'PREREQUISITE_FAILED'}]));
  const set = (id, valid, failure) => { checks[id] = {id, status:valid?'pass':'fail', code:valid?'OK':failure}; return valid; };
  let candidate = null, b, t;
  // Check parser failures independently; disallow untrusted object APIs.
  try { b = parseStrictJson(evidenceText); set('evidence_json', true); }
  catch (e) { set('evidence_json', false, e instanceof InputError ? e.code : 'INPUT_ERROR'); }
  try { t = parseStrictJson(trustText, MAX_TRUST_BYTES); set('trust_json', true); }
  catch (e) { set('trust_json', false, e instanceof InputError ? e.code : 'INPUT_ERROR'); }
  const report = () => {
    const resultChecks = CHECK_IDS.map(id => checks[id]);
    const valid = resultChecks.every(c => c.status === 'pass');
    return {schema:'NB-EVIDENCE-REPORT/1', sdkVersion:SDK_VERSION, profile:PROFILE, valid, checks:resultChecks, computed:valid?candidate:null, dispatch:false};
  };
  if (checks.evidence_json.status === 'pass') set('evidence_schema', evidenceShape(b), 'INVALID_EVIDENCE_SCHEMA');
  if (checks.trust_json.status === 'pass') set('trust_schema', trustShape(t), 'INVALID_TRUST_SCHEMA');
  if (checks.evidence_schema.status !== 'pass' || checks.trust_schema.status !== 'pass') return report();
  try {
    const key = bytes(t.publicKey, 32);
    const keyId = await sha(key);
    if (!set('external_pin', hex(expectedKeyId) && keyId === expectedKeyId && t.keyId === expectedKeyId && b.receipt.keyId === expectedKeyId && b.publicKey === t.publicKey, 'PIN_MISMATCH_OR_MISSING')) return report();
    const reqHash = await hashObject(b.request), grantHash = await hashObject(b.grant);
    set('request_binding', reqHash === b.receipt.requestDigest && reqHash === b.grant.requestDigest, 'REQUEST_BINDING_MISMATCH');
    set('grant_binding', grantHash === b.receipt.grantDigest, 'GRANT_BINDING_MISMATCH');
    set('scope', b.grant.capability === 'compute:multiply' && b.request.principal === b.grant.principal && b.receipt.effectClass === 'pure-computation', 'SCOPE_MISMATCH');
    const imported = await crypto.subtle.importKey('raw', key, {name:'Ed25519'}, false, ['verify']);
    set('signature', await crypto.subtle.verify({name:'Ed25519'}, imported, bytes(b.signature,64), encoder.encode(DOMAIN + canonical(b.receipt))), 'INVALID_SIGNATURE');
    candidate = b.request.a * b.request.b;
    set('recomputation', candidate === b.receipt.result, 'RESULT_MISMATCH');
  } catch {
    // Preserve prior failures; any crypto or computation error makes the result invalid.
    const first = CHECK_IDS.find(id => checks[id].status === 'not_run');
    if (first) set(first, false, 'CRYPTO_OR_VERIFIER_ERROR');
    else set('recomputation', false, 'CRYPTO_OR_VERIFIER_ERROR');
  }
  return report();
}
