/**
 * 한줄소설 — Cloudflare Workers 무료 프록시 (Gemini API 키 숨김용 + AI 오디오북 TTS)
 * v1.7: 단건 응답 임시 보관(Cache API + ctx.waitUntil) — 요청에 jobId(또는 X-Hanjul-Job 헤더)가 있으면
 *       완성본을 최대 10분간 캐시에 보관해, 앱이 백그라운드에서 끊겼다 같은 jobId로 다시 요청해도
 *       Gemini를 재호출해 토큰/한도를 두 번 쓰지 않고 캐시된 완성본을 즉시 돌려줍니다.
 * v1.6: 📚 초장편(5,000~8,000자+) 대응 — maxTokens 상한 16384 → 32768,
 *       모델이 토큰 상한을 400으로 거부하면 16384 → 8192로 안전 폴백, GET /health 버전 확인.
 * ---------------------------------------------------------------------------
 * 이 Worker는 API 키를 Worker의 비밀값(Secret)에 숨겨 두고,
 * 앱(브라우저)은 이 Worker 주소만 호출하게 해 줍니다.
 *
 * [배포 방법 — 약 3분]
 *  1. https://dash.cloudflare.com/ 가입 → 왼쪽 메뉴 Workers & Pages → Create → Worker
 *  2. 이름을 정하고 Deploy → Edit code → 기존 코드를 모두 지우고 이 파일 내용을 그대로 붙여넣기 → Deploy
 *  3. Worker → Settings → Variables and Secrets 에서
 *       - GEMINI_API_KEY   : Gemini API 키 (Type: Secret) — 소설 생성(/generate) + Gemini TTS(/tts)에 사용
 *                            AIza… 기존 키는 generateContent, AQ.… 새 키(Google AI Studio 신형)는
 *                            자동으로 Interactions API(/v1beta/interactions, x-goog-api-key)로 호출합니다.
 *       - OPENAI_API_KEY   : (선택) OpenAI 키. 있으면 /tts 가 OpenAI gpt-4o-mini-tts / tts-1 (mp3)을 우선 사용
 *       - ACCESS_TOKEN     : (선택) 앱에서 이 토큰을 함께 보내야만 호출되게 하는 비밀번호 (Type: Secret)
 *       - ALLOWED_ORIGIN   : (선택) 허용할 웹 출처. 예) https://16a505374-dot.github.io  (기본값 *)
 *       - GEMINI_MODEL     : (선택) 소설 생성 모델. 기본값 gemini-2.5-flash (AQ. 키는 gemini-4-hydrogen)
 *       - GEMINI_FALLBACK_MODELS : (선택) AQ. 키에서 기본 모델이 503(high demand)·500·429로 막히면
 *                            자동으로 다시 시도할 모델 목록(쉼표 구분). 기본값 gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-flash-latest,gemini-2.5-flash
 *       - GEMINI_TTS_MODEL : (선택) Gemini TTS 모델. 기본값 gemini-2.5-flash-preview-tts (AQ. 키는 gemini-3.8-flash-lite-tts)
 *       - GEMINI_TTS_VOICE : (선택) Gemini TTS 목소리. 기본값 Kore (Aoede, Puck, Charon, Sulafat, Achird 등)
 *       - OPENAI_TTS_MODEL : (선택) 기본값 gpt-4o-mini-tts (tts-1 도 가능)
 *       - OPENAI_TTS_VOICE : (선택) 기본값 nova (alloy, echo, fable, onyx, shimmer, coral 등)
 *  4. Worker 주소(https://<이름>.<계정>.workers.dev)를 한줄소설 앱의
 *     설정 → 프록시 서버 URL 에 붙여넣고 [연결 테스트]를 누릅니다.
 *
 * [라우트]
 *  GET  /health                         Worker 버전 확인 (200 { ok, worker, version, maxTokensCap, jobCache, jobCacheTtl })
 *  POST /            (또는 /generate)  소설 생성
 *      요청 { "prompt": "...", "maxTokens": 16384, "temperature": 0.95, "json": true, "jobId": "(선택) 화별 작업 ID" }
 *           jobId는 본문 또는 X-Hanjul-Job 헤더로 전달. 같은 jobId로 10분 안에 다시 요청하면
 *           Gemini를 다시 부르지 않고 캐시된 완성본을 반환(응답 헤더 X-Hanjul-Cache: HIT, 본문 cached: true).
 *      응답 200 { "text": "...", "finishReason": "STOP" }
 *  POST /tts                            AI 오디오북 (성우급 TTS)
 *      요청 { "text": "읽을 문장", "format": "json" | "binary", "voice": "(선택)" }
 *      응답 200  format=json   → { "audio": "<base64>", "mimeType": "audio/mpeg" | "audio/wav" }
 *               format=binary → 오디오 바이너리 (Content-Type: audio/mpeg | audio/wav)
 *              4xx/5xx        → { "error": { "message": "...", "code": 429 } }
 *  POST /image                          (준비 중 스켈레톤) 웹툰 컷 이미지 생성 — 아래 참고
 * ---------------------------------------------------------------------------
 */

const WORKER_VERSION = '1.7';
// v1.7: jobId 단건 응답을 Cache API에 보관하는 시간(초) — 앱으로 돌아와 자동 이어쓰기할 때 재호출 없이 재사용
const JOB_CACHE_TTL = 600;
const JOB_CACHE_PREFIX = '/__hanjul_job_cache/';
const jobInflight = new Map();   // 같은 jobId 요청이 이미 진행 중이면 결과를 함께 기다린다
const MAX_OUTPUT_TOKENS_CAP = 32768;      // v1.6: 초장편(5,000~8,000자+) 대응 상한
const MAX_OUTPUT_TOKENS_DEFAULT = 16384;  // 기본값도 16384 이상으로 상향
const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_INTERACTIONS_MODEL = 'gemini-4-hydrogen';
// Interactions API(AQ. 키) 자동 폴백 순서 — 2026-12-24 실제 키로 gemini-flash-lite-latest·gemini-3.1-flash-lite 응답 확인.
// 기본 모델이 503(high demand)·500·429(한도/과부하)를 돌려주면 이 순서대로 다시 시도한다.
const INTERACTIONS_FALLBACK_MODELS = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash'];
const DEFAULT_TTS_MODEL = 'gemini-2.5-flash-preview-tts';
const DEFAULT_INTERACTIONS_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const DEFAULT_TTS_VOICE = 'Kore';
const DEFAULT_OPENAI_TTS_MODEL = 'gpt-4o-mini-tts';
const DEFAULT_OPENAI_TTS_VOICE = 'nova';
const INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

function isAuthKey(key) {
  return String(key || '').trim().indexOf('AQ.') === 0;
}

// 과부하·일시 장애·한도 초과처럼 다른 모델로 다시 시도해 볼 만한 오류인지 판단한다.
function isOverloadOrRateError(status, message) {
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) return true;
  return /high demand|spikes in demand|overloaded|over capacity|temporarily|unavailable|try again later|rate limit|quota/i.test(String(message || ''));
}

function fallbackInteractionsModels(env) {
  const raw = (env && typeof env.GEMINI_FALLBACK_MODELS === 'string') ? env.GEMINI_FALLBACK_MODELS : '';
  const list = raw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  return list.length ? list : INTERACTIONS_FALLBACK_MODELS;
}

function supportsInteractionsThinkingLevel(model) {
  const m = String(model || '').trim().toLowerCase();
  if (!m) return false;
  if (/^gemini-2\./.test(m) || /^gemma-/.test(m)) return false;
  return /^gemini-(?:4(?:$|[-.])|helium|carbon|neon|argon|3(?:\.\d+)?(?:$|[-.])|flash-latest$|flash-lite-latest$|pro-latest$)/.test(m);
}

function interactionErrorText(data) {
  if (!data) return '';
  if (data.error) {
    if (typeof data.error === 'string') return data.error;
    if (data.error.message) return String(data.error.message);
  }
  if (Array.isArray(data.errors) && data.errors[0]) {
    return String(data.errors[0].message || data.errors[0].status || data.errors[0].code || '');
  }
  return '';
}

function collectTextFromContent(content, out) {
  if (!content) return;
  if (typeof content === 'string') { out.push(content); return; }
  if (Array.isArray(content)) {
    content.forEach(function (block) {
      if (typeof block === 'string') { out.push(block); return; }
      if (!block || typeof block !== 'object') return;
      if (typeof block.text === 'string' && (!block.type || block.type === 'text')) out.push(block.text);
    });
    return;
  }
  if (typeof content === 'object' && typeof content.text === 'string' && (!content.type || content.type === 'text')) {
    out.push(content.text);
  }
}

// Interactions API 응답: steps(model_output.content[].text) 우선, 예전 outputs·최상위 text도 방어적으로 읽는다.
function extractInteractionText(data) {
  const status = String((data && data.status) || '').toLowerCase();
  if (status === 'failed' || status === 'cancelled') {
    const em = interactionErrorText(data);
    return { error: 'AI 응답 생성에 실패했습니다' + (em ? ': ' + em : ''), code: 502 };
  }
  if (status === 'requires_action') {
    return { error: 'AI가 추가 동작을 요구했습니다(도구 호출). 다시 시도해 주세요.', code: 502 };
  }
  const texts = [];
  const steps = (data && Array.isArray(data.steps)) ? data.steps : [];
  steps.forEach(function (step) {
    if (!step || step.type !== 'model_output') return;
    collectTextFromContent(step.content, texts);
  });
  if (!texts.length && data && Array.isArray(data.outputs)) {
    data.outputs.forEach(function (o) {
      if (typeof o === 'string') texts.push(o);
      else if (o && typeof o.text === 'string' && (!o.type || o.type === 'text')) texts.push(o.text);
      else if (o && o.content) collectTextFromContent(o.content, texts);
    });
  }
  if (!texts.length && data && typeof data.text === 'string') texts.push(data.text);
  if (!texts.length && data && typeof data.output_text === 'string') texts.push(data.output_text);
  const text = texts.join('');
  const finishReason = (status === 'incomplete' || status === 'requires_continuation') ? 'MAX_TOKENS' : 'STOP';
  if (!text.trim()) {
    const em = interactionErrorText(data);
    return { error: em || 'Gemini가 빈 응답을 반환했습니다.', code: 502, finishReason: finishReason };
  }
  return { text: text, finishReason: finishReason };
}

function extractInteractionAudio(data) {
  let audio = null;
  const steps = (data && Array.isArray(data.steps)) ? data.steps : [];
  steps.forEach(function (st) {
    if (!st || st.type !== 'model_output' || !Array.isArray(st.content)) return;
    st.content.forEach(function (b) { if (b && b.type === 'audio' && b.data) audio = b; });
  });
  if (!audio && data && Array.isArray(data.outputs)) {
    data.outputs.forEach(function (b) { if (b && b.type === 'audio' && b.data) audio = b; });
  }
  return audio;
}

function corsHeaders(env, extra) {
  return Object.assign({
    'Access-Control-Allow-Origin': (env && env.ALLOWED_ORIGIN) ? env.ALLOWED_ORIGIN : '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Hanjul-Job',
    'Access-Control-Expose-Headers': 'X-Hanjul-Cache',
    'Access-Control-Max-Age': '86400'
  }, extra || {});
}

function json(data, status, env) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, corsHeaders(env))
  });
}

function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(String(b64 || ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Gemini TTS 는 16-bit PCM(base64)으로 오므로 앞에 WAV 헤더를 붙여 브라우저 <audio> 가 재생하게 한다
function pcmToWav(pcmBytes, sampleRate) {
  const rate = sampleRate || 24000;
  const len = pcmBytes.length;
  const buf = new ArrayBuffer(44 + len);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  function wstr(off, str) { for (let i = 0; i < str.length; i++) bytes[off + i] = str.charCodeAt(i); }
  wstr(0, 'RIFF'); view.setUint32(4, 36 + len, true); wstr(8, 'WAVE');
  wstr(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  wstr(36, 'data'); view.setUint32(40, len, true);
  bytes.set(pcmBytes, 44);
  return bytes;
}

function mimeRate(mime) {
  const m = String(mime || '').match(/rate=(\d+)/i);
  return m ? Number(m[1]) : 24000;
}

function audioResponse(out, status, env, body, mime) {
  if (body && body.format === 'basic') { /* 알 수 없는 값은 json 이 기본 */ }
  if (body && body.format === 'binary') {
    return new Response(out, {
      status: status || 200,
      headers: Object.assign({ 'Content-Type': mime || 'audio/mpeg', 'Cache-Control': 'no-store' }, corsHeaders(env))
    });
  }
  return json({ audio: bytesToBase64(out instanceof Uint8Array ? out : new Uint8Array(out)), mimeType: mime || 'audio/mpeg' }, status || 200, env);
}

async function handleTts(body, env, request) {
  const text = (body && typeof body.text === 'string') ? body.text.trim() : '';
  if (!text) return json({ error: { message: 'text 가 비어 있습니다.', code: 400 } }, 400, env);
  if (text.length > 4000) return json({ error: { message: 'text 가 너무 깁니다(최대 4,000자). 문단 단위로 나눠 보내세요.', code: 413 } }, 413, env);

  // 1) OpenAI TTS (mp3) — OPENAI_API_KEY 가 있으면 우선 사용
  if (env.OPENAI_API_KEY) {
    const model = (typeof body.model === 'string' && body.model.trim()) ? body.model.trim() : (env.OPENAI_TTS_MODEL || DEFAULT_OPENAI_TTS_MODEL);
    const voice = (typeof body.voice === 'string' && body.voice.trim()) ? body.voice.trim() : (env.OPENAI_TTS_VOICE || DEFAULT_OPENAI_TTS_VOICE);
    let res;
    try {
      res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + env.OPENAI_API_KEY },
        body: JSON.stringify({ model: model, voice: voice, input: text, response_format: 'mp3' })
      });
    } catch (err) {
      return json({ error: { message: 'OpenAI TTS 호출에 실패했습니다: ' + String((err && err.message) || err), code: 502 } }, 502, env);
    }
    if (!res.ok) {
      let d = null;
      try { d = await res.json(); } catch (err) { d = null; }
      const msg = (d && d.error && d.error.message) || ('OpenAI TTS 오류 (HTTP ' + res.status + ')');
      return json({ error: { message: msg, code: res.status } }, res.status, env);
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    return audioResponse(buf, 200, env, body, 'audio/mpeg');
  }

  // 2) Gemini TTS — GEMINI_API_KEY 사용
  //    AQ.… 새 키는 Interactions API(/v1beta/interactions, x-goog-api-key)의 TTS 모델을 사용한다.
  if (!env.GEMINI_API_KEY) {
    return json({ error: { message: 'Worker 비밀값이 없습니다. Settings → Variables and Secrets 에 GEMINI_API_KEY(또는 OPENAI_API_KEY)를 추가하세요.', code: 501 } }, 501, env);
  }
  const authKey = isAuthKey(env.GEMINI_API_KEY);
  const model = (typeof body.model === 'string' && body.model.trim())
    ? body.model.trim()
    : (env.GEMINI_TTS_MODEL || (authKey ? DEFAULT_INTERACTIONS_TTS_MODEL : DEFAULT_TTS_MODEL));
  const voiceName = (typeof body.voice === 'string' && body.voice.trim()) ? body.voice.trim() : (env.GEMINI_TTS_VOICE || DEFAULT_TTS_VOICE);

  if (authKey) {
    const interactionPayload = {
      model: model,
      input: [{
        type: 'user_input',
        content: [{
          type: 'text',
          text: text,
          annotations: [{ type: 'speech_metadata', style: '자연스럽고 감정을 살린 한국어 성우 오디오북 낭독' }]
        }]
      }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: voiceName }] },
      store: false
    };
    let ires;
    try {
      ires = await fetch(INTERACTIONS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': String(env.GEMINI_API_KEY).trim() },
        body: JSON.stringify(interactionPayload)
      });
    } catch (err) {
      return json({ error: { message: 'Gemini TTS 호출에 실패했습니다: ' + String((err && err.message) || err), code: 502 } }, 502, env);
    }
    let idata = null;
    try { idata = await ires.json(); } catch (err) { idata = null; }
    if (!ires.ok) {
      const e = (idata && idata.error && typeof idata.error === 'object') ? idata.error : {};
      return json({ error: { message: e.message || interactionErrorText(idata) || ('Gemini TTS 오류 (HTTP ' + ires.status + ')'), status: e.status || '', code: ires.status } }, ires.status, env);
    }
    const audioBlock = extractInteractionAudio(idata);
    if (!audioBlock) {
      return json({ error: { message: 'Gemini TTS 가 오디오를 반환하지 않았습니다 (모델 이름·무료 한도 확인).', code: 502 } }, 502, env);
    }
    const mime = audioBlock.mime_type || audioBlock.mimeType || 'audio/wav';
    const raw = base64ToBytes(audioBlock.data);
    if (/pcm|l16/i.test(mime)) {
      return audioResponse(pcmToWav(raw, mimeRate(mime)), 200, env, body, 'audio/wav');
    }
    return audioResponse(raw, 200, env, body, mime);
  }

  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
  const payload = {
    contents: [{ role: 'user', parts: [{ text: '한국어 성우처럼 자연스럽게, 장면에 맞는 감정을 살려 낭독하세요:\n' + text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName } } }
    }
  };
  let res;
  try {
    res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': String(env.GEMINI_API_KEY).trim() }, body: JSON.stringify(payload) });
  } catch (err) {
    return json({ error: { message: 'Gemini TTS 호출에 실패했습니다: ' + String((err && err.message) || err), code: 502 } }, 502, env);
  }
  let data = null;
  try { data = await res.json(); } catch (err) { data = null; }
  if (!res.ok) {
    const e = data && data.error ? data.error : {};
    return json({ error: { message: e.message || ('Gemini TTS 오류 (HTTP ' + res.status + ')'), status: e.status || '', code: res.status } }, res.status, env);
  }
  const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  let inline = null;
  parts.forEach(function (p) { if (p && p.inlineData && p.inlineData.data) inline = p.inlineData; });
  if (!inline) {
    return json({ error: { message: 'Gemini TTS 가 오디오를 반환하지 않았습니다 (모델 이름·무료 한도 확인).', code: 502 } }, 502, env);
  }
  const pcm = base64ToBytes(inline.data);
  const wav = pcmToWav(pcm, mimeRate(inline.mimeType));
  return audioResponse(wav, 200, env, body, 'audio/wav');
}

async function handleGenerateInteractions(prompt, env, opts) {
  const key = String(env.GEMINI_API_KEY || '').trim();
  const requestedModel = opts.model || DEFAULT_INTERACTIONS_MODEL;
  const wantJson = !!opts.wantJson;

  // 후보 순서: 요청한 모델 → (다르면) 기본 모델 → 여유 모델 폴백 목록 (중복 제거)
  const candidates = [requestedModel];
  [DEFAULT_INTERACTIONS_MODEL].concat(fallbackInteractionsModels(env)).forEach(function (m) {
    if (m && candidates.indexOf(m) < 0) candidates.push(m);
  });

  async function request(m, flags) {
    const payload = { model: m, input: prompt, store: false };
    const gc = { max_output_tokens: Math.max(64, Math.min(Math.round(flags.maxTokens), 65536)) };
    if (flags.useResponseFormat) payload.response_format = { type: 'text', mime_type: 'application/json' };
    if (flags.useThinking) gc.thinking_level = 'low';
    if (Object.keys(gc).length) payload.generation_config = gc;
    const res = await fetch(INTERACTIONS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(payload)
    });
    let data = null;
    try { data = await res.json(); } catch (err) { data = null; }
    return { res: res, data: data };
  }

  let failure = null;
  let lastModel = requestedModel;

  for (let ci = 0; ci < candidates.length; ci++) {
    const model = candidates[ci];
    lastModel = model;
    const flags = { useResponseFormat: wantJson, useThinking: supportsInteractionsThinkingLevel(model), maxTokens: opts.maxTokens };
    let out = null;
    let netErr = '';
    try {
      out = await request(model, flags);
      let guard = 0;
      while (!out.res.ok && guard < 5) {
        guard++;
        const status = out.res.status;
        const msg = interactionErrorText(out.data);
        // 503(high demand)·500·429 등 → 이 모델은 접고 다음 여유 모델로 폴백
        if (isOverloadOrRateError(status, msg)) break;
        // v1.6: max_output_tokens 상한 초과 400 → 16384 → 8192로 낮춰 재시도
        if (status === 400 && flags.maxTokens > 8192 && /max[_ ]?output[_ ]?tokens|too many tokens|exceeds|maximum/i.test(msg)) {
          flags.maxTokens = (flags.maxTokens > 16384) ? 16384 : 8192;
          out = await request(model, flags);
          continue;
        }
        if (status === 400 && flags.useResponseFormat && /response_format|response format|mime_type|mime type|unknown name|invalid json/i.test(msg)) {
          flags.useResponseFormat = false;
          out = await request(model, flags);
          continue;
        }
        if (status === 400 && flags.useThinking && /thinking|unknown name|invalid/i.test(msg)) {
          flags.useThinking = false;
          out = await request(model, flags);
          continue;
        }
        break;
      }
    } catch (err) {
      netErr = String((err && err.message) || err);
      out = null;
    }

    if (out && out.res.ok) {
      const parsed = extractInteractionText(out.data);
      if (!parsed.error) {
        return json({
          text: parsed.text,
          finishReason: parsed.finishReason || 'STOP',
          model: model,
          fallback: model !== requestedModel
        }, 200, env);
      }
      // 빈 응답 등 → 다음 후보로
      failure = { status: parsed.code || 502, statusText: '', message: parsed.error };
      continue;
    }

    if (!out) {
      failure = { status: 502, statusText: '', message: 'Gemini API 호출에 실패했습니다: ' + netErr };
      continue;
    }

    const e = (out.data && out.data.error) || {};
    const status = out.res.status;
    const msg = e.message || interactionErrorText(out.data) || ('Gemini API 오류 (HTTP ' + status + ')');
    failure = { status: status, statusText: e.status || '', message: msg };
    // 과부하·한도·모델 없음은 다음 후보로, 그 밖의 4xx(키 오류 등)는 바로 종료
    if (isOverloadOrRateError(status, msg) || status === 404) continue;
    break;
  }

  if (failure) {
    const st = failure.status || 502;
    return json({
      error: {
        message: failure.message,
        status: failure.statusText || '',
        code: st,
        triedModels: candidates,
        lastModel: lastModel
      }
    }, st, env);
  }
  return json({ error: { message: 'Gemini API 오류', code: 502 } }, 502, env);
}

async function handleGenerate(body, env) {
  const prompt = (body && typeof body.prompt === 'string') ? body.prompt : '';
  if (!prompt.trim()) return json({ error: 'prompt 가 비어 있습니다.' }, 400, env);
  if (prompt.length > 40000) return json({ error: 'prompt 가 너무 깁니다(최대 40,000자).' }, 413, env);

  const authKey = isAuthKey(env.GEMINI_API_KEY);
  const model = (body && typeof body.model === 'string' && body.model.trim())
    ? body.model.trim()
    : (env.GEMINI_MODEL || (authKey ? DEFAULT_INTERACTIONS_MODEL : DEFAULT_MODEL));

  const wantJson = !(body && body.json === false);
  const maxTokens = (body && typeof body.maxTokens === 'number')
    ? Math.min(Math.max(Math.round(body.maxTokens), 64), MAX_OUTPUT_TOKENS_CAP)
    : MAX_OUTPUT_TOKENS_DEFAULT;

  // AQ.… 새 키는 Interactions API(/v1beta/interactions, x-goog-api-key)를 사용한다.
  if (authKey) {
    return handleGenerateInteractions(prompt, env, { model: model, wantJson: wantJson, maxTokens: maxTokens });
  }

  const generationConfig = {
    temperature: (body && typeof body.temperature === 'number') ? body.temperature : 0.95,
    topP: 0.95,
    maxOutputTokens: maxTokens
  };
  if (wantJson) generationConfig.responseMimeType = 'application/json';
  // gemini-2.5-flash 계열은 thinking을 꺼서 응답을 빠르고 안정적으로 (지원 안 하면 아래에서 자동 재시도)
  if (/^gemini-2\.5-flash(?!-lite)/i.test(model)) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/'
    + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(env.GEMINI_API_KEY);

  async function callGemini() {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: generationConfig
      })
    });
    let data = null;
    try { data = await res.json(); } catch (err) { data = null; }
    return { res: res, data: data };
  }

  let out;
  try {
    out = await callGemini();
    let guard = 0;
    while (!out.res.ok && out.res.status === 400 && guard < 4) {
      guard++;
      const msg = (out.data && out.data.error && out.data.error.message) ? out.data.error.message : '';
      // v1.6: maxOutputTokens 상한 초과 400 → 16384 → 8192로 낮춰 재시도
      if (generationConfig.maxOutputTokens > 8192 && /max[_ ]?output[_ ]?tokens|too many tokens|exceeds|maximum/i.test(msg)) {
        generationConfig.maxOutputTokens = (generationConfig.maxOutputTokens > 16384) ? 16384 : 8192;
        out = await callGemini();
        continue;
      }
      if (generationConfig.thinkingConfig && /think|unknown name|invalid/i.test(msg)) {
        delete generationConfig.thinkingConfig;
        out = await callGemini();
        continue;
      }
      break;
    }
  } catch (err) {
    return json({ error: { message: 'Gemini API 호출에 실패했습니다: ' + String((err && err.message) || err), code: 502 } }, 502, env);
  }

  if (!out.res.ok) {
    const e = (out.data && out.data.error) || {};
    return json({
      error: {
        message: e.message || ('Gemini API 오류 (HTTP ' + out.res.status + ')'),
        status: e.status || '',
        code: out.res.status
      }
    }, out.res.status, env);
  }

  const cand = out.data && out.data.candidates && out.data.candidates[0];
  const text = (cand && cand.content && Array.isArray(cand.content.parts))
    ? cand.content.parts.map(function (p) { return p.text || ''; }).join('')
    : '';
  if (!text.trim()) {
    const block = out.data && out.data.promptFeedback && out.data.promptFeedback.blockReason;
    return json({ error: { message: block ? ('안전 정책으로 차단되었습니다: ' + block) : 'Gemini가 빈 응답을 반환했습니다.', code: 502 } }, 502, env);
  }
  return json({ text: text, finishReason: (cand && cand.finishReason) || 'STOP' }, 200, env);
}

// ---------------------------------------------------------------------------
// v1.7: jobId 단건 응답 임시 보관 (Cache API + ctx.waitUntil)
// ---------------------------------------------------------------------------
function sanitizeJobId(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  return s.slice(0, 160);
}

function jobCacheKey(request, jobId) {
  let origin = 'https://hanjul-proxy.invalid';
  try { origin = new URL(request.url).origin; } catch (err) { origin = 'https://hanjul-proxy.invalid'; }
  return new Request(origin + JOB_CACHE_PREFIX + encodeURIComponent(jobId), { method: 'GET' });
}

function jobJson(text, status, env, cached) {
  return new Response(text, {
    status: status || 200,
    headers: Object.assign({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Hanjul-Cache': cached ? 'HIT' : 'MISS'
    }, corsHeaders(env))
  });
}

// jobId가 있는 생성 요청:
//  1) 캐시에 완성본이 있으면 Gemini를 다시 부르지 않고 즉시 반환
//  2) 같은 jobId가 이미 진행 중이면 그 결과를 함께 기다림(중복 호출 방지)
//  3) 처음 요청이면 생성 → 성공(200) 시 Cache API에 최대 10분 보관 (ctx.waitUntil로 수명 연장)
// 캐시를 쓸 수 없거나 실패하면 일반 생성(handleGenerate)으로 그대로 진행한다.
async function handleGenerateWithJob(request, body, env, ctx, jobId) {
  let cache = null;
  try {
    if (typeof caches !== 'undefined' && caches && caches.default) cache = caches.default;
  } catch (err) { cache = null; }
  const cacheKey = jobCacheKey(request, jobId);

  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        let text = await hit.text();
        try {
          const parsed = JSON.parse(text);
          if (parsed && typeof parsed === 'object') {
            parsed.cached = true;
            parsed.jobId = jobId;
            text = JSON.stringify(parsed);
          }
        } catch (err) { /* 원문 그대로 반환 */ }
        return jobJson(text, 200, env, true);
      }
    } catch (err) { /* 캐시 조회 실패 → 일반 생성으로 폴백 */ }
  }

  let pending = jobInflight.get(jobId);
  if (!pending) {
    pending = (async function () {
      try {
        const res = await handleGenerate(body, env);
        const text = await res.text();
        if (res.status === 200 && cache) {
          try {
            await cache.put(cacheKey, new Response(text, {
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'public, max-age=' + JOB_CACHE_TTL
              }
            }));
          } catch (err) { /* 보관 실패 — 다음 요청은 새로 생성 */ }
        }
        return { status: res.status, text: text };
      } catch (err) {
        return {
          status: 502,
          text: JSON.stringify({ error: { message: 'Gemini 호출 처리 중 오류: ' + String((err && err.message) || err), code: 502 } })
        };
      }
    })().then(function (out) {
      jobInflight.delete(jobId);
      return out;
    });
    jobInflight.set(jobId, pending);
    // 클라이언트(iPhone)가 앱 전환으로 요청을 끊어도 Worker가 끝까지 받아 캐시에 남기도록 수명을 연장한다
    if (ctx && typeof ctx.waitUntil === 'function') {
      try { ctx.waitUntil(pending.then(function () {}, function () {})); } catch (err) { /* 무시 */ }
    }
  }

  let out;
  try { out = await pending; } catch (err) {
    return json({ error: { message: 'Gemini 호출 처리 중 오류: ' + String((err && err.message) || err), code: 502 } }, 502, env);
  }
  let text = out.text;
  if (out.status === 200) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        parsed.jobId = jobId;
        text = JSON.stringify(parsed);
      }
    } catch (err) { /* 원문 그대로 반환 */ }
  }
  return jobJson(text, out.status, env, false);
}

export default {
  async fetch(request, env, ctx) {
    env = env || {};
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }
    // v1.7: 배포 버전 확인용 (키·비밀값 없이 공개 정보만)
    if (request.method === 'GET') {
      let gp = '/';
      try { gp = new URL(request.url).pathname || '/'; } catch (err) { gp = '/'; }
      gp = gp.replace(/\/+$/, '') || '/';
      if (gp === '/health') {
        return json({ ok: true, worker: 'hanjul-proxy', version: WORKER_VERSION, maxTokensCap: MAX_OUTPUT_TOKENS_CAP, jobCache: true, jobCacheTtl: JOB_CACHE_TTL }, 200, env);
      }
      return json({ error: 'POST 요청만 지원합니다.' }, 405, env);
    }
    if (request.method !== 'POST') {
      return json({ error: 'POST 요청만 지원합니다.' }, 405, env);
    }

    let path = '/';
    try { path = new URL(request.url).pathname || '/'; } catch (err) { path = '/'; }
    path = path.replace(/\/+$/, '') || '/';

    if (env.ACCESS_TOKEN) {
      const auth = request.headers.get('Authorization') || '';
      if (auth !== 'Bearer ' + env.ACCESS_TOKEN) {
        return json({ error: '접근 토큰이 올바르지 않습니다. 앱 설정의 접근 토큰을 확인하세요.' }, 401, env);
      }
    }

    let body;
    try {
      body = await request.json();
    } catch (err) {
      return json({ error: 'JSON 본문을 읽을 수 없습니다.' }, 400, env);
    }

    // ---- AI 오디오북 TTS ----
    if (/\/tts$/i.test(path)) {
      return handleTts(body || {}, env, request);
    }

    // ---- 웹툰 컷 이미지 (스켈레톤) ----
    // 나중에 이미지 생성 API(예: Gemini 이미지 생성 모델 / OpenAI images)를 붙일 자리.
    // 요청 예: { "prompt": "컷 장면 설명", "style": "webtoon", "size": "1024x1024" }
    // 응답 예: { "image": "<base64>", "mimeType": "image/png" }
    if (/\/image$/i.test(path)) {
      return json({
        error: {
          message: '이미지 생성(/image)은 아직 준비 중입니다. 지금은 앱의 데모 웹툰(인라인 SVG 아트)으로 바로 만들 수 있어요.',
          code: 501
        }
      }, 501, env);
    }

    // ---- 소설 생성 (/ 또는 /generate) ----
    if (!env.GEMINI_API_KEY) {
      return json({ error: 'Worker 비밀값 GEMINI_API_KEY 가 설정되지 않았습니다. Settings → Variables and Secrets 에서 추가하세요.' }, 500, env);
    }
    const jobId = sanitizeJobId((body && body.jobId) || request.headers.get('X-Hanjul-Job') || '');
    if (jobId) return handleGenerateWithJob(request, body || {}, env, ctx, jobId);
    return handleGenerate(body || {}, env);
  }
};
