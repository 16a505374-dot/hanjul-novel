# 📚 한줄소설

> **테마 한 줄만 던지면, 소설이 시작됩니다.**

한 줄짜리 테마(예: *“소드마스터가 소설 속 아카데미 꼴찌로 빙의”*)를 던지면 1화부터 **완결(12화)**까지 저절로 써 주고, 다음 화를 이어 쓰고, **오디오북처럼 귀로 읽어 주는** 무료 웹 앱(PWA)입니다. 옆 탭 **🎨 웹툰**에서 같은 아이디어로 세로 스크롤 웹툰(4/6/8컷)도 만들 수 있어요.

- **바로 열기**: <https://16a505374-dot.github.io/hanjul-novel/>
- 비용 0원: 서버 없음 · 빌드 도구 없음 · API 키 없이도 **데모 모드**로 바로 체험
- 안드로이드 크롬에서 열고 **⋮ → 홈 화면에 추가**하면 앱처럼 실행됩니다. (아이폰은 사파리 공유 → 홈 화면에 추가)

---

## ✨ 무엇을 할 수 있나요?

| 화면 | 기능 |
|---|---|
| ✍️ 만들기 | 장르·테마 칩 **28종**(장르 10 + 직업·클래스 7 + 종족 6 + 세계관·소재 5) 복수 선택 · 한 줄 테마 입력(160자) · 분량(짧게/보통/길게/**📚 초장편 5,000~8,000자+**) · 문체 3종 · **생성 회차 수 `1화 / 3화 / 5화 ⭐(기본 추천) / 10화 / 완결(12화)`** · 주인공 이름 · 예시 6개 · 🎲 랜덤 테마 |
| 📖 리더 + 오디오북 | 회차 표시·**완결 배지**, 설정 요약·앞 화 줄거리, 글자 크기 A−/A+, 다크 서재 ↔ 종이책 모드, **접이식 오디오 플레이어**(기본은 얇은 1줄 미니 바 — `▶/⏸`·진행 바·`🎛 조절 ▾` 탭으로 배속·목소리·이어 듣기·정지·`🔊 소리 테스트` 펼침, 바깥 본문 탭하면 닫힘), 문단 하이라이트 + 자동 스크롤, 문단 탭 재생, **리더 연속 집필(`1/3/5 ⭐/10화` 선택 후 `➕ N화 연속 쓰기`)**, `🏁 완결까지 쓰기`, **`📖 전체 화 이어 보기`(전 화를 한 권처럼 이어 읽기·듣기)**, 완결 후 `✨ 외전 쓰기` |
| 🎨 웹툰 | 아이디어 한 줄 + 테마 칩 28종 + 컷 수(`4컷`/`6컷`/`8컷`) → 테마별 인라인 SVG 아트·나레이션 박스·대사 말풍선·효과음이 들어간 **세로 스크롤 웹툰** 생성(데모, 무료) · `📖 이 소설로 웹툰 컷 만들기` · `hanjul_webtoons` 보관함(보기/삭제) |
| 📚 내 서재 | 작품 목록(제목·태그·회차 수·최근 수정), 회차별 바로가기, 이어 읽기, **TXT 파일 내보내기**, 삭제(확인 후) |
| ⚙️ 설정 | 생성 방식 3종, Gemini API 키·모델, 프록시 URL·토큰, `연결 테스트`, Cloudflare Workers 프록시 가이드, **오디오북 음성 엔진**(`기기 무료 음성` / `AI 오디오북`) + `🔊 소리 테스트`, 기본 배속·자동 스크롤·기본 테마, 전체 데이터 초기화 |

모든 데이터(작품·설정·API 키)는 **이 기기의 브라우저(localStorage)에만** 저장됩니다. 계정도, 서버도 없습니다.

---

## 🧠 소설 생성 방식 3가지 (설정에서 선택)

### 1) 🎭 데모 모드 — 무료 · 키 불필요 (기본)
- 앱에 내장된 **스토리 엔진**(장르별 세계관 10종 + 회차별 서사 단계 10종: 새로운 그림자 → 벽 앞에서 → 동료의 비밀 → 무너지는 균형 → 뒤집힌 진실 → 눈뜨는 각성 → 전초전 → 심연의 문 → 마지막 간수 → 결전 전야 → **최후의 결전 + 에필로그 (완)**)이 4화~20화 이상 장편과 완결까지 커버합니다.
- 장르를 섞으면(예: 학원 × 소드마스터 × 회귀) 장르별 문장이 자연스럽게 섞이고, 앞 화의 줄거리·주인공 이름·설정 키워드가 다음 화로 이어집니다.
- 인터넷이 없어도 동작합니다. **진짜 AI의 자유로운 맞춤 집필**은 아래 Gemini를 연결하면 됩니다.

### 2) ✨ Gemini API 직접 연결 — 무료 티어
1. <https://aistudio.google.com/apikey> 접속 → Google 로그인 → **Create API key** → 키 상세에서 **Copy key**로 전체 복사 (`AIza…` 또는 새 형식 `AQ.…`)
2. 앱 **설정 → 소설 생성 방식 → Gemini API 직접 연결** 선택 → 키 붙여넣기
   - **`AQ.…` 새 키**: 자동으로 **Interactions API**(`POST /v1beta/interactions`, `x-goog-api-key` 헤더)로 호출하고, 모델이 기본값이면 최신 `gemini-4-hydrogen`으로 자동 전환합니다.
   - **`AIza…` 기존 키**: 지금처럼 `generateContent` 경로를 사용하며 기본 모델은 `gemini-2.5-flash`입니다.
3. **🔌 연결 테스트** → “✅ 연결 성공!” 확인 후 만들기 시작

- 키는 이 브라우저의 `localStorage`에만 저장되고 소설을 만들 때 Google 서버(`generativelanguage.googleapis.com`)로만 전송됩니다.
- Interactions API 요청은 `store: false`(서버에 대화 저장 안 함)로 보내고, 응답은 최신 `steps[].content[].text`(구형 `outputs`도 방어적으로 호환)에서 읽습니다.
- 무료 티어 한도(429)에 걸리면 잠시 뒤 다시 시도하거나, 오류 창에서 **“🎭 데모 모드로 대신 쓰기”**를 누르면 이어서 완성됩니다.
- 모델 이름은 바꿀 수 있습니다(`gemini-4-hydrogen`, `gemini-4-carbon`, `gemini-3.8-flash`, `gemini-2.5-flash`, `gemini-2.5-flash-lite` 등). 모델을 찾지 못하면(400/404) Interactions 호출은 `gemini-4-hydrogen`으로 한 번 자동 재시도합니다.

### 3) 🛡️ 프록시 서버 URL — Cloudflare Workers(무료)
API 키를 앱에 넣지 않고 Worker 비밀값에 숨기고 싶을 때 씁니다. `worker/gemini-proxy.js` 파일이 그대로 Worker 코드입니다.

1. <https://dash.cloudflare.com/> 가입 → **Workers & Pages → Create → Worker** → 이름 입력 후 **Deploy**
2. **Edit code**에서 기존 코드를 지우고 [`worker/gemini-proxy.js`](worker/gemini-proxy.js) 내용을 붙여넣기 → **Deploy**
3. Worker **Settings → Variables and Secrets**에 비밀값 추가
   - `GEMINI_API_KEY` = Gemini 키 (필수 — `AIza…`와 `AQ.…` 새 형식 모두 지원. `AQ.…`는 Worker가 자동으로 `/v1beta/interactions` + `x-goog-api-key`로 호출)
   - `ACCESS_TOKEN` = 앱에서 함께 보낼 임의의 비밀번호 (선택 — 남의 호출을 막고 싶을 때)
   - `ALLOWED_ORIGIN` = `https://16a505374-dot.github.io` (선택 — CORS 허용 출처, 기본 `*`)
4. Worker 주소(`https://이름.계정.workers.dev`)를 앱 **설정 → 프록시 서버 URL**에 붙여넣고 *(ACCESS_TOKEN을 넣었다면 접근 토큰에도 같은 값)* **연결 테스트**

Worker는 `POST /`(또는 `/generate`) `{ prompt, maxTokens, temperature, json, jobId? }` → `{ text, finishReason }` 형태로 응답하고(v1.6부터 `maxTokens` 상한 32768, 기본 16384 — 모델이 400으로 거부하면 16384→8192로 자동 폴백), `GET /health`로 배포 버전(`{ ok, version }`)을 확인할 수 있습니다. v1.7부터 `jobId`(본문 또는 `X-Hanjul-Job` 헤더)를 보내면 완성본을 Cache API에 10분간 보관해, 같은 `jobId`로 다시 요청하면 Gemini를 재호출하지 않고 즉시 돌려줍니다(`X-Hanjul-Cache: HIT`, 본문 `cached: true`).
`POST /tts` `{ text, format: 'json' | 'binary' }` → `{ audio(base64), mimeType }` 또는 오디오 바이너리로 AI 오디오북(성우급 TTS)을 돌려줍니다.
- `OPENAI_API_KEY`가 있으면 OpenAI `gpt-4o-mini-tts`(mp3)를 우선 사용, 없으면 `GEMINI_API_KEY`로 Gemini TTS(`gemini-2.5-flash-preview-tts`, WAV 변환)를 사용합니다. `AQ.…` 키는 Interactions API TTS(`gemini-3.8-flash-lite-tts`, WAV)를 사용합니다.
- `POST /image`는 나중에 웹툰 컷 이미지 API를 붙일 스켈레톤(현재 501)입니다.

---

## 🔊 오디오북(음성 읽기) 안내

- 기본은 브라우저·기기의 **무료 TTS**(Web Speech API / `speechSynthesis`)입니다. 요금·서버 없음.
- **iOS 사파리 대응**: `▶ 재생`·문단 탭 핸들러 안에서 `speak()`를 **동기로 즉시** 호출하고, 문장/문단 경계는 `onend` 체인으로 지연 없이 이어 읽습니다(타이머 콜백 발화는 iOS가 차단). 일시정지는 `cancel` 후 위치를 기억했다가 재개 시 다시 발화하는 안전한 방식을 씁니다. `voice` 지정 오류 시 `lang: 'ko-KR'`만으로 즉시 재시도합니다.
- 소리가 안 들리면 아이폰 **측면 무음(진동) 스위치**를 해제하거나 볼륨을 올려 주세요. 재생 중 `onstart`가 오지 않으면 안내가 뜨고, 플레이어 `🎛 조절` 안의 **`🔊 소리 테스트`**로 바로 확인할 수 있습니다.
- **AI 오디오북(성우급 TTS)**: 설정 → 오디오북 음성 엔진에서 `AI 오디오북`을 고르면 문단마다 `/tts`(프록시) 또는 Gemini TTS 직접 호출로 받은 오디오를 `<audio>`로 재생합니다(배속·일시정지·다음 화 이어 듣기 연동). 프록시 URL·Gemini 키가 없거나 요청이 실패하면 **자동으로 무료 기기 음성**으로 이어서 읽습니다.
- 문단을 탭하면 그 문단 처음부터, `🎛 조절` 패널의 ⏮ ⏭ 로 문단 이동, ⏸ 일시정지, ⏹ 정지. 한국어 음성이 2개 이상이면 **목소리 선택** 드롭다운이 나타납니다.

---

## 📁 파일 구조

```
index.html              화면 골격 (만들기 / 리더 / 웹툰 / 내 서재 / 설정 + 접이식 플레이어 + 모달)
styles.css              다크 서재(기본) + 종이책 모드 테마 · 모바일 퍼스트
app.js                  데모 스토리 엔진 · 상태/저장 · Gemini/프록시 호출 · 리더/TTS · 서재 · 설정
manifest.json           PWA 매니페스트 (홈 화면 추가용)
icon.svg, icon-*.png    앱 아이콘 (192/512/maskable)
worker/gemini-proxy.js  Cloudflare Workers 무료 프록시 예시 코드
README.md               이 문서
```

빌드 도구가 필요 없습니다. 순수 HTML/CSS/JS이므로 GitHub Pages 등 아무 정적 호스팅에나 그대로 올리면 됩니다.

---

## 🔐 개인정보 · 보안

- 서버가 없습니다. 소설·웹툰, 설정, API 키는 모두 브라우저 `localStorage`(키 이름 `hanjul.novel.v1`, 웹툰은 `hanjul_webtoons`)에만 있습니다.
- Gemini 직접 연결 시에만 입력한 프롬프트가 Google 서버로 전송됩니다. 프록시 모드에서는 사용자가 지정한 Worker 주소로만 전송됩니다.
- 소설 본문·제목·태그 등 모든 출력은 `textContent`로만 렌더링해 HTML/스크립트 인젝션을 막습니다.
- 브라우저 데이터를 지우거나 **설정 → 전체 초기화**를 누르면 저장된 소설과 키가 함께 사라집니다. 중요한 소설은 서재/리더의 **TXT로 저장**을 사용하세요.

---

## 🛠️ 개발 메모

- 최소 문법 검증: `node --check app.js` (또는 브라우저에서 콘솔 에러 없음 확인)
- JSON 검증: `python3 -m json.tool manifest.json`
- 생성 응답은 JSON(`responseMimeType: application/json`, Interactions API는 `response_format: { type: 'text', mime_type: 'application/json' }`)을 요청하고, 펜스·앞뒤 잡문이 섞여도 `{…}`를 추출해 파싱합니다.
- `gemini-2.5-flash` 계열(AIza 키의 `generateContent`)은 `thinkingConfig.thinkingBudget = 0`으로 빠르게 호출하고, 모델이 그 옵션을 거부(400)하면 자동으로 빼고 재시도합니다.
- Interactions API(`AQ.…` 키 또는 `gemini-4-*`/`gemini-3.*`/`-latest` 모델)는 `max_output_tokens`와 `thinking_level: 'low'`(지원 모델만)로 호출하고, `response_format`·`thinking_level`·모델 이름이 400/404로 거부되면 해당 옵션을 빼거나 `gemini-4-hydrogen`으로 자동 재시도합니다. `max_output_tokens`/`maxOutputTokens`가 400으로 거부되면 16384 → 8192로 낮춰 재시도합니다.
- v1.6: **📚 초장편**은 문단 28~36개·문단당 5~8문장·5,000~8,000자 이상을 요구하는 전용 프롬프트(묘사·대화·심리 생략 금지)와 `maxTokens: 24576`으로 호출합니다. 연속 집필은 화마다 `localStorage`에 즉시 저장하며, 화면의 `⏳ 2 / 5화 집필 중…` 진행 표시와 `⏹ 중단` 버튼을 제공합니다. 중간에 429·오류·중단이 나도 완성된 화는 서재에 남고 몇 화까지 저장됐는지 안내합니다.
- v1.7: 집필 중에는 Screen Wake Lock으로 화면이 꺼지지 않게 잡고(다시 보이면 재요청, 완료·중단·오류 시 해제, 미지원 브라우저는 무시), 연속 생성 중에는 `localStorage`의 `hj_pending_run`(`{ workId, nextN, totalEnd, plannedEnd, lengthId, ts, jobId, jobN }`)에 진행 상태를 기록합니다. iOS 백그라운드 전환으로 요청이 끊겨도(AbortError·네트워크 오류) 실패 모달 대신 `visibilitychange`·앱 로드 시 `🔄 백그라운드에서 멈춘 제N화부터 이어 쓰고 있어요` 토스트와 함께 남은 화를 자동으로 이어 씁니다. `⏹ 중단`이나 정상 완료 시에만 상태를 비웁니다. 한 화씩 `jobId`를 함께 보내 Worker Cache API에 보관해 두므로, 돌아와 이어 쓸 때 같은 화를 두 번 생성하지 않습니다.
- v1.7: **연재 설정·인물 일관성** — 2화부터 프롬프트 최상단에 `[절대 고정 설정 — 임의 변경 금지]`(작품 제목·세계관·주인공 이름/소개·사용자가 고른 종족·직업·세계관·기본 신분·인물 캐논)을 넣어 주인공의 이름·성별·직업·신분(성기사/성녀 등)이 화마다 바뀌지 않게 고정하고, 직전 화의 마지막 3문단을 함께 넣어 장면·시점·말투·호칭을 잇습니다. 각 화 응답의 선택 필드 `cast`(주요 인물과 역할)는 `work.canon`에 누적 저장되어 다음 화 프롬프트로 전달되며, `canon`이 없는 기존 작품도 그대로 이어 쓸 수 있습니다.
- API 오류 메시지 매핑: 400(키/모델), 401·403(권한 · 새 AQ. 키는 활성화까지 1분), 404(모델), 429(무료 한도), 5xx(서버) → 친절한 안내 + `다시 시도` / `데모 모드로 대신 쓰기`.

---

## 📜 라이선스

개인 용도 자유 사용. 폰트는 Google Fonts의 **Gowun Batang · Noto Sans KR**(OFL)을 불러옵니다.
