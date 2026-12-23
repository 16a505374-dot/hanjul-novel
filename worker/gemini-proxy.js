/**
 * 한줄소설 — Cloudflare Workers 무료 프록시 (Gemini API 키 숨김용)
 * ---------------------------------------------------------------------------
 * 이 Worker는 Gemini API 키를 Worker의 비밀값(Secret)에 숨겨 두고,
 * 앱(브라우저)은 이 Worker 주소만 호출하게 해 줍니다.
 *
 * [배포 방법 — 약 3분]
 *  1. https://dash.cloudflare.com/ 가입 → 왼쪽 메뉴 Workers & Pages → Create → Worker
 *  2. 이름을 정하고 Deploy → Edit code → 기존 코드를 모두 지우고 이 파일 내용을 그대로 붙여넣기 → Deploy
 *  3. Worker → Settings → Variables and Secrets 에서
 *       - GEMINI_API_KEY : Gemini API 키 (Type: Secret)
 *       - ACCESS_TOKEN   : (선택) 앱에서 이 토큰을 함께 보내야만 호출되게 하는 비밀번호 (Type: Secret)
 *       - ALLOWED_ORIGIN : (선택) 허용할 웹 출처. 예) https://16a505374-dot.github.io  (기본값 *)
 *       - GEMINI_MODEL   : (선택) 기본 모델. 기본값 gemini-2.5-flash
 *  4. Worker 주소(https://<이름>.<계정>.workers.dev)를 한줄소설 앱의
 *     설정 → 프록시 서버 URL 에 붙여넣고 [연결 테스트]를 누릅니다.
 *
 * [요청 형식]  POST  { "prompt": "...", "maxTokens": 8192, "temperature": 0.95, "json": true }
 * [응답 형식]  200   { "text": "...", "finishReason": "STOP" }
 *              4xx/5xx { "error": { "message": "...", "status": "...", "code": 429 } }
 * ---------------------------------------------------------------------------
 */

const DEFAULT_MODEL = 'gemini-2.5-flash';

function corsHeaders(env) {
  return {
    'Access-Control-Allow-Origin': (env && env.ALLOWED_ORIGIN) ? env.ALLOWED_ORIGIN : '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
}

function json(data, status, env) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, corsHeaders(env))
  });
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
    if (!env.GEMINI_API_KEY) {
      return json({ error: 'Worker 비밀값 GEMINI_API_KEY 가 설정되지 않았습니다. Settings → Variables and Secrets 에서 추가하세요.' }, 500, env);
    }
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
};
