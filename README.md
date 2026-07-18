# Calm 앱 MVP — 웹 프로토타입

`Calm 앱 핵심 기능 MVP 기술명세서`(교육용)를 기반으로, Claude API 키 없이도 지금 바로 브라우저에서
동작을 확인할 수 있도록 만든 웹 프로토타입입니다.

> ⚠️ 교육용 데모입니다. Calm.com, Inc.과 무관하며, 의료적 조언을 대체하지 않습니다.

## 실행 방법

```
node serve.js
```

브라우저에서 http://localhost:4321 접속. (또는 Claude Code의 미리보기 기능으로 `calm-mvp-web`
launch 설정을 실행)

## 구현 범위

문서의 Phase 0/1을 웹 프로토타입으로 먼저 검증하는 방향으로 진행했습니다. 실제 Claude API·외부
TTS 없이, **동일한 도구(tool) 입출력 계약을 그대로 흉내낸 규칙 기반(mock) 로직**으로 4대 핵심
기능과 에이전트 대화 흐름을 구현했습니다.

| 화면 | 내용 |
|---|---|
| 홈 | 기분 체크인 → 오늘의 추천 카드, 취침 루틴/불안 SOS/아침 집중 퀵 액션 |
| 대화(Chat) | 자연어 입력 → 의도 라우팅 → 추천 카드(CTA) → 플레이어/화면 연결 |
| 가이드 명상 / 수면 스토리 | 세그먼트 단위 스크립트 생성 → 순차 재생 플레이어(진행바, 이전/다음) |
| 호흡 운동 | 목표별 호흡 패턴 생성(이완/집중/수면/불안 진정) → 애니메이션 버블 |
| 사운드스케이프 | 빗소리/파도/화이트·핑크·브라운 노이즈 믹서 |
| 보관함 | 세션 기록·기분 기록 히스토리 |
| 설정 | TTS 음성 선택, 속도 조절, 데이터 초기화 |

## 핵심 설계 포인트

- **외부 API 키 불필요**: 명상 스크립트·수면 스토리·호흡 패턴·사운드 추천을 모두
  [src/mockAgent.js](src/mockAgent.js)의 규칙 기반 함수로 생성합니다. 함수 시그니처는 문서의
  MCP 도구(`generate_meditation_script`, `generate_sleep_story`, `generate_breathing_pattern`,
  `recommend_soundscape`)와 동일한 입출력 형태를 따르므로, 추후 내부 구현만 실제 Claude API
  Structured Output 호출로 교체하면 됩니다.
- **실제 음성 재생**: 문서에서 지적한 "Claude는 TTS가 없다"는 갭을, 별도 유료 TTS 없이
  브라우저 내장 Web Speech API([src/audio.js](src/audio.js))로 메워 지금 바로 소리를 들을 수
  있게 했습니다.
- **합성 사운드스케이프**: 라이선스가 필요한 실제 오디오 자산 대신, Web Audio API로 화이트/
  핑크/브라운 노이즈를 직접 생성해 재생합니다(저작권 이슈 없음).
- **세션/기분 기록**: localStorage에 저장하며, 문서의 `Session`/`MoodLog` 데이터 모델 구조를
  단순화해 반영했습니다([src/storage.js](src/storage.js)).
- **외부 의존성 없는 서버**: npm install 없이 Node 내장 `http` 모듈만으로 정적 서버를 구성했습니다
  ([serve.js](serve.js)).

## 파일 구조

```
index.html          화면 마크업 (홈/대화/호흡/사운드/보관함/설정 + 플레이어 오버레이)
styles.css           다크 테마, 모바일 폰 프레임 UI
serve.js             의존성 없는 정적 파일 서버
.claude/launch.json  Claude Code 미리보기용 실행 설정
src/
  mockAgent.js        MCP 도구 목업(명상/수면스토리/호흡/사운드 생성 + 의도 라우터)
  audio.js            TTS 래퍼(Web Speech API) + 노이즈 합성 엔진(Web Audio API)
  storage.js          세션/기분 기록 localStorage 저장소
  app.js              화면 라우팅 및 전체 UI 이벤트 배선
```

## 검증 완료 항목

브라우저 자동화로 실제 클릭·입력을 통해 아래 흐름을 확인했습니다.

- 기분 체크인 → 추천 카드 갱신 → 시작 시 해당 화면/플레이어로 이동
- 채팅 자연어 입력 → 의도 라우팅(명상/수면스토리/호흡/사운드 정확히 분기) → CTA → 플레이어 오픈
- 명상/수면 스토리 플레이어: 세그먼트 이동, 진행바, 닫기, 세션 자동 저장
- 호흡 운동: 목표별 패턴 생성, 애니메이션 재생, 전체 사이클 완료 시 완료 세션 저장
- 사운드스케이프: 레이어 on/off, 볼륨 조절 (콘솔 에러 없이 정상 작동)
- 보관함: 세션/기분 탭 실데이터 렌더링
- 설정: 음성 목록/속도 조절, 데이터 초기화

작업 중 "자기 전 명상"처럼 "자기 전" 표현이 수면 톤으로 인식되지 않던 라우팅 버그를 발견해
`toneFromKeyword` 정규식에 반영·수정했습니다.

## 다음 단계 (문서 Phase 1로 승격 시)

1. `mockAgent.js`의 생성 함수 내부를 Claude API 호출(`output_config.format`로 스키마 강제)로 교체
2. 실시간 명상은 ElevenLabs 등 저지연 TTS, 사전 생성 수면 스토리는 저비용 배치 TTS로 이원화
3. 검증된 도구 로직을 calm-mcp 서버(Streamable HTTP)로 승격, React Native 앱과 연동
