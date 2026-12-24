/**
 * 한줄소설 — Cloudflare Workers 무료 프록시 (Gemini API 키 숨김용 + AI 오디오북 TTS)
 * ---------------------------------------------------------------------------
 * 이 Worker는 API 키를 Worker의 비밀값(Secret)에 숨겨 두고,
 * 앱(브라우저)은 이 Worker 주소만 호출하게 해 줍니다.
 *
 * [배포 방법 — 약 3분]
 *  1. https://dash.cloudflare.com/ 가입 → 왼쪽 메뉴 Workers & Pages → Create → Worker
 *  2. 이름을 정하고 Deploy → Edit code → 기존 코드를 모두 지우고 이 파일 내용을 그대로 붙여넣기 → Deploy
 *  3. Worker → Settings → Variables and Secrets 에서
 *       - GEMINI_API_KEY   : Gemini API 키 (Type: Secret) — 소설 생성(/generate) + Gemini TTS(/tts)에 사용
 *       - OPENAI_API_KEY   : (선택) OpenAI 키. 있으면 /tts 가 OpenAI gpt-4o-mini-tts / tts-1 (mp3)을 우선 사용
 *       - ACCESS_TOKEN     : (선택) 앱에서 이 토큰을 함께 보내야만 호출되게 하는 비밀번호 (Type: Secret)
 *       - ALLOWED_ORIGIN   : (선택) 허용할 웹 출처. 예) https://16a505374-dot.github.io  (기본값 *)
 *       - GEMINI_MODEL     : (선택) 소설 생성 모델. 기본값 gemini-2.5-flash
 *       - GEMINI_TTS_MODEL : (선택) Gemini TTS 모델. 기본값 gemini-2.5-flash-preview-tts
 *       - GEMINI_TTS_VOICE : (선택) Gemini TTS 목소리. 기본값 Kore (Aoede, Puck, Charon, Sulafat, Achird 등)
 *       - OPENAI_TTS_MODEL : (선택) 기본값 gpt-4o-mini-tts (tts-1 도 가능)
 *       - OPENAI_TTS_VOICE : (선택) 기본값 nova (alloy, echo, fable, onyx, shimmer, coral 등)
 *  4. Worker 주소(https://<이름>.<계정>.workers.dev)를 한줄소설 앱의
 *     설정 → 프록시 서버 URL 에 붙여넣고 [연결 테스트]를 누릅니다.
 *
 * [라우트]
 *  POST /            (또는 /generate)  소설 생성
 *      요청 { "prompt": "...", "maxTokens": 8192, "temperature": 0.95, "json": true }
 *      응답 200 { "text": "...", "finishReason": "STOP" }
 *  POST /tts                            AI 오디오북 (성우급 TTS)
 *      요청 { "text": "읽을 문장", "format": "json" | "binary", "voice": "(선택)" }
 *      응답 200  format=json   → { "audio": "<base64>", "mimeType": "audio/mpeg" | "audio/wav" }
 *               format=binary → 오디오 바이너리 (Content-Type: audio/mpeg | audio/wav)
 *              4xx/5xx        → { "error": { "message": "...", "code": 429 } }
 *  POST /image                          (준비 중 스켈레톤) 웹툰 컷 이미지 생성 — 아래 참고
 * ---------------------------------------------------------------------------
 */

const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_TTS_MODEL = 'gemini-2.5-flash-preview-tts';
const DEFAULT_TTS_VOICE = 'Kore';
const DEFAULT_OPENAI_TTS_MODEL = 'gpt-4o-mini-tts';
const DEFAULT_OPENAI_TTS_VOICE = 'nova';

function corsHeaders(env, extra) {
  return Object.assign({
    'Access-Control-Allow-Origin': (env && env.ALLOWED_ORIGIN) ? env.ALLOWED_ORIGIN : '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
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

  // 2) Gemini TTS (PCM → WAV) — GEMINI_API_KEY 사용
  if (!env.GEMINI_API_KEY) {
    return json({ error: { message: 'Worker 비밀값이 없습니다. Settings → Variables and Secrets 에 GEMINI_API_KEY(또는 OPENAI_API_KEY)를 추가하세요.', code: 501 } }, 501, env);
  }
  const model = (typeof body.model === 'string' && body.model.trim()) ? body.model.trim() : (env.GEMINI_TTS_MODEL || DEFAULT_TTS_MODEL);
  const voiceName = (typeof body.voice === 'string' && body.voice.trim()) ? body.voice.trim() : (env.GEMINI_TTS_VOICE || DEFAULT_TTS_VOICE);
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(env.GEMINI_API_KEY);
  const payload = {
    contents: [{ role: 'user', parts: [{ text: '한국어 성우처럼 자연스럽게, 장면에 맞는 감정을 살려 낭독하세요:\n' + text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName } } }
    }
  };
  let res;
  try {
    res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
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

async function handleGenerate(body, env) {
  const prompt = (body && typeof body.prompt === 'string') ? body.prompt : '';
  if (!prompt.trim()) return json({ error: 'prompt 가 비어 있습니다.' }, 400, env);
  if (prompt.length > 40000) return json({ error: 'prompt 가 너무 깁니다(최대 40,000자).' }, 413, env);

  const model = (body && typeof body.model === 'string' && body.model.trim())
    ? body.model.trim()
    : (env.GEMINI_MODEL || DEFAULT_MODEL);

  const wantJson = !(body && body.json === false);
  const generationConfig = {
    temperature: (body && typeof body.temperature === 'number') ? body.temperature : 0.95,
    topP: 0.95,
    maxOutputTokens: (body && typeof body.maxTokens === 'number')
      ? Math.min(Math.max(Math.round(body.maxTokens), 64), 16384)
      : 8192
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
    if (!out.res.ok && out.res.status === 400 && generationConfig.thinkingConfig) {
      const msg = (out.data && out.data.error && out.data.error.message) ? out.data.error.message : '';
      if (/think|unknown name|invalid/i.test(msg)) {
        delete generationConfig.thinkingConfig;
        out = await callGemini();
      }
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

export default {
  async fetch(request, env) {
    env = env || {};
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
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
    return handleGenerate(body || {}, env);
  }
};
