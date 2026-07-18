// Mock "MCP tool" layer.
//
// In the real architecture (see spec) these functions would live inside a
// calm-mcp server and generate_meditation_script / generate_sleep_story would
// call the Claude API with a JSON-schema structured output. For this MVP we
// mirror the exact same input/output shapes with deterministic, rule-based
// generators so the rest of the app (player, schema, UI) can be built and
// verified without an API key. Swapping these internals for real Claude API
// calls later should not require touching app.js.

function pick(arr, rng = Math.random) {
  return arr[Math.floor(rng() * arr.length)];
}

function pickSeries(arr, count) {
  const out = [];
  let lastIdx = -1;
  for (let i = 0; i < count; i++) {
    let idx;
    do { idx = Math.floor(Math.random() * arr.length); } while (arr.length > 1 && idx === lastIdx);
    lastIdx = idx;
    out.push(arr[idx]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// (A) generate_meditation_script
// ---------------------------------------------------------------------------
const MEDITATION_CONTENT = {
  relax: {
    intro: [
      "편안한 자세를 찾아보세요. 앉아도 좋고, 누워도 좋습니다. 준비가 되면 눈을 가만히 감아주세요.",
      "지금 이 순간, 해야 할 일은 아무것도 없습니다. 잠시 모든 것을 내려놓고 여기에 머물러보세요.",
    ],
    body: [
      "어깨의 힘을 천천히 풀어주세요. 턱과 이마의 긴장도 함께 놓아줍니다.",
      "몸이 바닥이나 의자에 닿는 감각을 느껴보세요. 그 무게를 온전히 맡겨봅니다.",
      "숨을 들이쉴 때 가슴이 부드럽게 부풀고, 내쉴 때 자연스럽게 가라앉는 것을 느껴보세요.",
      "지금 떠오르는 생각이 있다면, 판단하지 말고 구름처럼 흘려보내주세요.",
      "발끝부터 정수리까지, 몸 전체가 조금씩 더 편안해지는 것을 상상해보세요.",
    ],
    closing: [
      "천천히 손가락과 발가락을 움직여보세요. 준비가 되면 눈을 뜨셔도 좋습니다.",
      "이 편안함을 잠시 더 간직한 채, 오늘 하루로 부드럽게 돌아가보세요.",
    ],
  },
  sleep: {
    intro: [
      "이제 하루를 내려놓을 시간입니다. 편안히 누워 이불의 온기를 느껴보세요.",
      "오늘 있었던 일들은 잠시 옆에 내려두어도 괜찮습니다. 지금은 쉬는 시간입니다.",
    ],
    body: [
      "눈꺼풀이 점점 무거워지는 것을 느껴보세요. 억지로 뜨려 하지 않아도 됩니다.",
      "숨을 내쉴 때마다 몸이 매트리스 속으로 조금씩 더 가라앉는다고 상상해보세요.",
      "머릿속의 소음이 서서히 멀어지고, 고요함이 그 자리를 채웁니다.",
      "천천히, 아주 천천히 호흡이 느려지고 있습니다. 서두를 필요 없습니다.",
      "지금 이 순간 안전하다는 걸 기억하세요. 몸과 마음이 잠으로 향하는 걸 허락해주세요.",
    ],
    closing: [
      "이대로 잠들어도 좋습니다. 편안한 밤 되세요.",
      "목소리는 여기서 멈추지만, 당신은 계속 편안히 쉬셔도 됩니다.",
    ],
  },
  focus: {
    intro: [
      "짧게 세 번, 깊게 호흡해보세요. 지금부터 몇 분은 오직 지금 이 순간에 집중하는 시간입니다.",
      "허리를 곧게 세우고, 시선을 부드럽게 내려주세요. 정신이 또렷해지는 것을 느껴봅니다.",
    ],
    body: [
      "호흡이 들어오고 나가는 지점, 콧끝의 감각에 주의를 모아보세요.",
      "생각이 흩어지면, 다시 부드럽게 호흡으로 주의를 돌려옵니다. 그것만으로 충분합니다.",
      "지금 이 순간의 소리, 온도, 감각을 있는 그대로 알아차려보세요.",
      "마음이 산만해지는 건 자연스러운 일입니다. 다시 돌아오는 연습이 바로 집중력입니다.",
    ],
    closing: [
      "눈을 뜨고 오늘 해야 할 일을 하나 떠올려보세요. 지금의 또렷함을 그대로 가져가봅니다.",
      "준비가 되었다면, 맑아진 정신으로 다시 시작해보세요.",
    ],
  },
  anxiety: {
    intro: [
      "지금 느끼는 감정, 충분히 그럴 수 있습니다. 잠시 저와 함께 호흡에 집중해볼까요.",
      "괜찮습니다. 지금 이 순간 당신은 안전합니다. 함께 천천히 호흡해보겠습니다.",
    ],
    body: [
      "코로 4초간 숨을 들이쉬고, 6초에 걸쳐 천천히 내쉬어보세요. 내쉬는 숨을 더 길게.",
      "발이 바닥에 닿아 있는 감각을 느껴보세요. 지금, 여기에 당신은 굳건히 서 있습니다.",
      "이 감정은 파도처럼 왔다가 지나갑니다. 지금은 그저 그 파도를 지켜봐도 괜찮습니다.",
      "어깨를 한 번 들었다가 툭 떨어뜨려보세요. 몸에 쌓인 긴장을 조금씩 풀어냅니다.",
    ],
    closing: [
      "잘하고 계십니다. 필요하면 언제든 다시 이 호흡으로 돌아오세요.",
      "지금의 안정감을 기억해두세요. 당신은 이 순간을 잘 지나가고 있습니다.",
    ],
  },
};

function toneFromKeyword(text = "") {
  const t = text.toLowerCase();
  if (/(불안|공황|panic|긴장|초조)/.test(t)) return "anxiety";
  if (/(잠|수면|취침|졸|자기\s*전|밤에)/.test(t)) return "sleep";
  if (/(집중|공부|업무|일)/.test(t)) return "focus";
  return "relax";
}

export function generateMeditationScript({ intent = "이완", durationMin = 10, tone } = {}) {
  const resolvedTone = tone || toneFromKeyword(intent);
  const content = MEDITATION_CONTENT[resolvedTone] || MEDITATION_CONTENT.relax;

  const bodyCount = Math.max(3, Math.min(10, Math.round(durationMin * 0.8)));
  const introPause = 6;
  const closingPause = 4;
  const bodyPauseBase = Math.max(12, Math.min(45, Math.round((durationMin * 60) / (bodyCount + 2))));

  const segments = [];
  segments.push({ text: pick(content.intro), pause_after_sec: introPause });
  for (const text of pickSeries(content.body, bodyCount)) {
    const jitter = Math.round(bodyPauseBase * (0.7 + Math.random() * 0.6));
    segments.push({ text, pause_after_sec: jitter });
  }
  segments.push({ text: pick(content.closing), pause_after_sec: closingPause });

  const estimatedSec = segments.reduce(
    (sum, s) => sum + s.pause_after_sec + Math.round(s.text.length / 6),
    0
  );

  const titleByTone = {
    relax: "마음을 편안히, 이완 명상",
    sleep: "잠들기 전, 마음 내려놓기",
    focus: "또렷한 집중을 위한 명상",
    anxiety: "지금 이 순간, 불안 진정 명상",
  };

  return {
    type: "guided_meditation",
    title: titleByTone[resolvedTone] || titleByTone.relax,
    tone: resolvedTone,
    duration_sec: durationMin * 60,
    estimated_actual_sec: estimatedSec,
    segments,
    voice_style: "calm_ko",
  };
}

// ---------------------------------------------------------------------------
// (B) generate_sleep_story
// ---------------------------------------------------------------------------
const SLEEP_STORY_THEMES = {
  travel: {
    title: "야간열차, 고요한 국경을 지나며",
    chapters: [
      "기차가 천천히 역을 빠져나갑니다. 창밖으로 마을의 불빛들이 하나둘 멀어지고, 객차 안은 낮고 규칙적인 바퀴 소리로 가득합니다.",
      "당신은 창가 자리에 앉아 담요를 두르고 있습니다. 유리창에 이마를 살짝 기대면, 차가운 감촉과 함께 기차의 미세한 진동이 전해집니다.",
      "저 멀리 산등성이 위로 낮게 뜬 달이 기차와 나란히 달리는 것처럼 보입니다. 시간은 이제 그다지 중요하지 않게 느껴집니다.",
      "복도를 지나가는 발소리도, 이따금 들리는 안내 방송도 점점 희미해집니다. 당신의 눈꺼풀이 기차의 리듬에 맞춰 천천히 무거워집니다.",
      "다음 역에 닿을 즈음이면, 당신은 이미 깊고 평화로운 잠 속에 있을 것입니다. 기차는 계속해서, 아주 천천히, 어둠 속을 나아갑니다.",
    ],
  },
  nature: {
    title: "이끼 낀 숲, 비 갠 오후",
    chapters: [
      "비가 막 그친 숲길을 걷고 있습니다. 나뭇잎 위에 맺힌 물방울이 이따금 툭, 하고 부드럽게 떨어집니다.",
      "발밑의 이끼는 촉촉하고 폭신합니다. 한 걸음 한 걸음마다 흙과 풀의 서늘한 냄새가 올라옵니다.",
      "저 멀리서 작은 새 한 마리가 낮게 지저귀고, 개울물이 돌 틈 사이로 조용히 흘러가는 소리가 들립니다.",
      "당신은 커다란 나무 아래 이끼 위에 자리를 잡고 눕습니다. 나뭇가지 사이로 부드러운 빛이 스며듭니다.",
      "바람이 나뭇잎을 스치는 소리가 자장가처럼 반복됩니다. 숲 전체가 당신을 천천히 잠으로 감싸 안습니다.",
    ],
  },
  classic: {
    title: "낡은 서재에서의 고전 낭독",
    chapters: [
      "벽난로의 낮은 불빛이 서재를 따뜻하게 비춥니다. 오래된 책장에서 종이 냄새가 은은하게 풍겨옵니다.",
      "빗소리가 창문을 가볍게 두드리는 가운데, 두꺼운 담요를 덮고 안락의자에 몸을 기댑니다.",
      "이야기는 서두르지 않습니다. 문장 하나하나가 마치 천천히 흐르는 강물처럼 이어집니다.",
      "페이지를 넘기는 소리, 벽난로의 장작이 타닥이는 소리만이 방을 채웁니다.",
      "이야기의 끝에 다다르기도 전에, 당신의 의식은 이미 부드럽게 흐려지고 있습니다. 남은 이야기는 꿈속에서 이어질지도 모릅니다.",
    ],
  },
};

export function generateSleepStory({ theme = "nature", durationMin = 15 } = {}) {
  const key = SLEEP_STORY_THEMES[theme] ? theme : "nature";
  const themeData = SLEEP_STORY_THEMES[key];
  const chapterCount = Math.max(2, Math.min(themeData.chapters.length, Math.round(durationMin / 4)));
  const chapters = themeData.chapters.slice(0, chapterCount).map((text, i) => ({
    index: i + 1,
    text,
    pause_after_sec: 10,
  }));

  return {
    type: "sleep_story",
    title: themeData.title,
    theme: key,
    duration_sec: durationMin * 60,
    chapters,
    voice_style: "calm_low_slow",
  };
}

// ---------------------------------------------------------------------------
// (C) generate_breathing_pattern — zero external dependency, purely rule-based
// ---------------------------------------------------------------------------
const BREATHING_PATTERNS = {
  relax: { label: "이완", inhale_sec: 4, hold_sec: 4, exhale_sec: 6, hold2_sec: 0, cycles: 6 },
  focus: { label: "집중 (박스 호흡)", inhale_sec: 4, hold_sec: 4, exhale_sec: 4, hold2_sec: 4, cycles: 6 },
  sleep: { label: "수면 (4-7-8)", inhale_sec: 4, hold_sec: 7, exhale_sec: 8, hold2_sec: 0, cycles: 4 },
  anxiety: { label: "불안 진정", inhale_sec: 4, hold_sec: 2, exhale_sec: 6, hold2_sec: 0, cycles: 8 },
};

export function generateBreathingPattern({ goal = "relax" } = {}) {
  const key = BREATHING_PATTERNS[goal] ? goal : "relax";
  return { type: "breathing_pattern", goal: key, ...BREATHING_PATTERNS[key] };
}

export const BREATH_GOALS = [
  { id: "relax", label: "이완" },
  { id: "focus", label: "집중" },
  { id: "sleep", label: "수면" },
  { id: "anxiety", label: "불안 진정" },
];

// ---------------------------------------------------------------------------
// (D) recommend_soundscape — synthesized noise, not licensed audio assets
// ---------------------------------------------------------------------------
export const SOUND_LIBRARY = [
  { id: "rain", name: "빗소리", emoji: "🌧️", kind: "rain", defaultVolume: 0.5,
    filter: { type: "bandpass", frequency: 2200, Q: 0.6 }, wobble: true },
  { id: "waves", name: "파도", emoji: "🌊", kind: "waves", defaultVolume: 0.5,
    filter: { type: "lowpass", frequency: 500 }, wobble: true },
  { id: "white", name: "화이트 노이즈", emoji: "📻", kind: "white", defaultVolume: 0.35, filter: null, wobble: false },
  { id: "pink", name: "핑크 노이즈 (수면)", emoji: "🌙", kind: "pink", defaultVolume: 0.4, filter: null, wobble: false },
  { id: "brown", name: "브라운 노이즈 (깊은 이완)", emoji: "🟤", kind: "brown", defaultVolume: 0.45, filter: null, wobble: false },
];

export function recommendSoundscape(queryText = "") {
  const t = queryText.toLowerCase();
  const matches = [];
  if (/(비|빗소리|우산|소나기)/.test(t)) matches.push("rain");
  if (/(파도|바다|해변|물결)/.test(t)) matches.push("waves");
  if (/(화이트|백색)/.test(t)) matches.push("white");
  if (/(핑크|분홍)/.test(t)) matches.push("pink");
  if (/(브라운|묵직|깊은)/.test(t)) matches.push("brown");

  const ids = matches.length ? matches : ["rain", "brown"];
  const assets = ids.map((id) => SOUND_LIBRARY.find((s) => s.id === id)).filter(Boolean);
  return {
    type: "soundscape_recommendation",
    asset_ids: ids,
    mix_recipe: assets.map((a) => ({ id: a.id, name: a.name, volume: a.defaultVolume })),
  };
}

// ---------------------------------------------------------------------------
// Intent router — stands in for the agent's tool-selection step
// ---------------------------------------------------------------------------
export function routeIntent(message) {
  const t = message.toLowerCase();

  if (/(이야기|스토리|동화|낭독)/.test(t)) {
    let theme = "nature";
    if (/(여행|기차|열차)/.test(t)) theme = "travel";
    else if (/(고전|낭독|책|서재)/.test(t)) theme = "classic";
    return {
      type: "sleep_story",
      params: { theme, durationMin: 15 },
      replyText: "잠들기 좋은 수면 스토리를 준비했어요. 아래에서 바로 들어보세요.",
    };
  }

  if (/(명상|meditation)/.test(t)) {
    const tone = toneFromKeyword(t);
    const durationMin = /(20분|20 min)/.test(t) ? 20 : /(5분)/.test(t) ? 5 : 10;
    return {
      type: "meditation",
      params: { tone, durationMin },
      replyText: `${durationMin}분짜리 가이드 명상을 준비했어요. 편하게 재생해보세요.`,
    };
  }

  if (/(호흡|숨|breath)/.test(t)) {
    let goal = "relax";
    if (/(불안|공황|긴장)/.test(t)) goal = "anxiety";
    else if (/(집중)/.test(t)) goal = "focus";
    else if (/(잠|수면)/.test(t)) goal = "sleep";
    return {
      type: "breathing",
      params: { goal },
      replyText: "지금 상태에 맞는 호흡 패턴을 만들었어요. 호흡 탭에서 버블을 따라 호흡해보세요.",
    };
  }

  if (/(비|빗소리|파도|바다|소리|사운드|노이즈|백색|화이트|자장)/.test(t)) {
    const rec = recommendSoundscape(t);
    return {
      type: "soundscape",
      params: { queryText: t },
      replyText: `${rec.mix_recipe.map((m) => m.name).join(", ")}를 섞어드렸어요. 사운드 탭에서 재생해보세요.`,
    };
  }

  if (/(불안|공황|초조|긴장)/.test(t)) {
    return {
      type: "breathing",
      params: { goal: "anxiety" },
      replyText: "지금 힘드시겠어요. 먼저 짧은 호흡으로 함께 진정해볼까요?",
    };
  }

  if (/(잠|수면|졸)/.test(t)) {
    return {
      type: "meditation",
      params: { tone: "sleep", durationMin: 10 },
      replyText: "잠들기 전 10분 명상을 준비했어요. 불을 끄고 편하게 들어보세요.",
    };
  }

  return {
    type: "unknown",
    params: {},
    replyText: "이렇게 말씀해주시면 더 잘 도와드릴 수 있어요: '자기 전 명상', '호흡 운동', '빗소리 듣고 싶어' 처럼요.",
  };
}

export const PROMPT_TEMPLATES = {
  bedtime_routine: {
    type: "meditation",
    params: { tone: "sleep", durationMin: 10 },
    replyText: "취침 루틴을 시작할게요. 10분 명상으로 하루를 마무리해보세요.",
  },
  panic_sos: {
    type: "breathing",
    params: { goal: "anxiety" },
    replyText: "지금 이 순간, 저와 함께 천천히 호흡해봐요. 괜찮아질 거예요.",
  },
  morning_focus: {
    type: "meditation",
    params: { tone: "focus", durationMin: 5 },
    replyText: "짧은 5분 집중 명상으로 하루를 또렷하게 시작해보세요.",
  },
};

export const MOOD_OPTIONS = [
  { id: "calm", label: "평온", emoji: "😌" },
  { id: "anxious", label: "불안", emoji: "😟" },
  { id: "stressed", label: "스트레스", emoji: "😣" },
  { id: "sad", label: "슬픔", emoji: "😢" },
  { id: "energized", label: "활기참", emoji: "⚡" },
];

const DAILY_SUGGESTION_BY_MOOD = {
  calm: { type: "soundscape", params: { queryText: "파도" }, title: "평온함을 이어가는 파도 소리" },
  anxious: { type: "breathing", params: { goal: "anxiety" }, title: "불안을 가라앉히는 호흡 운동" },
  stressed: { type: "meditation", params: { tone: "relax", durationMin: 10 }, title: "긴장을 푸는 10분 이완 명상" },
  sad: { type: "meditation", params: { tone: "relax", durationMin: 8 }, title: "마음을 다독이는 이완 명상" },
  energized: { type: "meditation", params: { tone: "focus", durationMin: 5 }, title: "활력을 집중으로 이어가는 명상" },
};

export function getDailySuggestion(mood) {
  return DAILY_SUGGESTION_BY_MOOD[mood] || null;
}
