import {
  generateMeditationScript,
  generateSleepStory,
  generateBreathingPattern,
  recommendSoundscape,
  routeIntent,
  PROMPT_TEMPLATES,
  MOOD_OPTIONS,
  BREATH_GOALS,
  SOUND_LIBRARY,
  getDailySuggestion,
} from "./mockAgent.js";
import { tts, noiseEngine } from "./audio.js";
import { saveSession, markSessionCompleted, getSessions, saveMood, getMoods, clearAll } from "./storage.js";

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------
const screens = document.querySelectorAll(".screen");
const tabItems = document.querySelectorAll(".tab-item");

function nav(name) {
  screens.forEach((s) => s.classList.toggle("active", s.dataset.screen === name));
  tabItems.forEach((t) => t.classList.toggle("active", t.dataset.nav === name));
  if (name === "library") renderLibrary();
}

document.querySelectorAll("[data-nav]").forEach((el) => {
  el.addEventListener("click", () => nav(el.dataset.nav));
});
document.getElementById("settingsBtn").addEventListener("click", () => nav("settings"));

nav("home");

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------
let toastTimer = null;
function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------
const greetingEl = document.getElementById("greeting");
(function setGreeting() {
  const h = new Date().getHours();
  const label = h < 6 ? "깊은 밤이에요 🌙" : h < 12 ? "좋은 아침이에요 ☀️" : h < 18 ? "편안한 오후예요 🌤️" : "포근한 저녁이에요 🌆";
  greetingEl.textContent = label;
})();

let selectedMood = null;
let dailySuggestion = null;

const moodRow = document.getElementById("moodRow");
MOOD_OPTIONS.forEach((m) => {
  const btn = document.createElement("button");
  btn.className = "mood-btn";
  btn.innerHTML = `<span class="emoji">${m.emoji}</span><span>${m.label}</span>`;
  btn.addEventListener("click", () => {
    selectedMood = m.id;
    document.querySelectorAll(".mood-btn").forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
    saveMood(m.id);
    dailySuggestion = getDailySuggestion(m.id);
    const dailyTitle = document.getElementById("dailyTitle");
    const dailyStartBtn = document.getElementById("dailyStartBtn");
    if (dailySuggestion) {
      dailyTitle.textContent = dailySuggestion.title;
      dailyStartBtn.disabled = false;
    }
    showToast(`기분을 기록했어요: ${m.label}`);
  });
  moodRow.appendChild(btn);
});

document.getElementById("dailyStartBtn").addEventListener("click", () => {
  if (dailySuggestion) runAgentAction(dailySuggestion);
});

document.querySelectorAll(".quick-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const template = PROMPT_TEMPLATES[btn.dataset.prompt];
    if (template) {
      showToast(template.replyText);
      runAgentAction(template);
    }
  });
});

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------
const chatLog = document.getElementById("chatLog");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");

function appendBubble(text, who) {
  const div = document.createElement("div");
  div.className = `bubble ${who}`;
  div.textContent = text;
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
  return div;
}

function appendAgentBubble(result) {
  const div = document.createElement("div");
  div.className = "bubble agent";
  const p = document.createElement("div");
  p.textContent = result.replyText;
  div.appendChild(p);
  if (result.type !== "unknown") {
    const cta = document.createElement("button");
    cta.className = "bubble-cta";
    cta.textContent = ctaLabel(result.type);
    cta.addEventListener("click", () => runAgentAction(result));
    div.appendChild(cta);
  }
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function ctaLabel(type) {
  return {
    meditation: "명상 재생하기",
    sleep_story: "수면 스토리 듣기",
    breathing: "호흡 운동 시작하기",
    soundscape: "사운드 재생하기",
  }[type] || "열기";
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  appendBubble(text, "user");
  chatInput.value = "";
  const result = routeIntent(text);
  setTimeout(() => appendAgentBubble(result), 300);
});

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    chatInput.value = chip.dataset.msg;
    chatForm.requestSubmit();
  });
});

// ---------------------------------------------------------------------------
// Agent action dispatcher — routes a tool result to the right screen/player
// ---------------------------------------------------------------------------
function runAgentAction(result) {
  switch (result.type) {
    case "meditation": {
      const script = generateMeditationScript(result.params);
      openPlayer("meditation", script);
      break;
    }
    case "sleep_story": {
      const story = generateSleepStory(result.params);
      openPlayer("sleep_story", story);
      break;
    }
    case "breathing": {
      nav("breathing");
      selectBreathGoal(result.params.goal);
      break;
    }
    case "soundscape": {
      nav("soundscape");
      const rec = recommendSoundscape(result.params.queryText || "");
      applySoundscapeRecommendation(rec);
      break;
    }
    default:
      showToast(result.replyText || "무엇을 도와드릴까요?");
  }
}

// ---------------------------------------------------------------------------
// Breathing screen
// ---------------------------------------------------------------------------
const breathGoalRow = document.getElementById("breathGoalRow");
const breathBubble = document.getElementById("breathBubble");
const breathPhaseLabel = document.getElementById("breathPhaseLabel");
const breathInfo = document.getElementById("breathInfo");
const breathStartBtn = document.getElementById("breathStartBtn");
const breathStopBtn = document.getElementById("breathStopBtn");

let currentBreathPattern = null;
let breathTimer = null;
let breathRunning = false;

BREATH_GOALS.forEach((g) => {
  const btn = document.createElement("button");
  btn.className = "goal-btn";
  btn.textContent = g.label;
  btn.dataset.goal = g.id;
  btn.addEventListener("click", () => selectBreathGoal(g.id));
  breathGoalRow.appendChild(btn);
});

function selectBreathGoal(goalId) {
  currentBreathPattern = generateBreathingPattern({ goal: goalId });
  document.querySelectorAll(".goal-btn").forEach((b) => b.classList.toggle("selected", b.dataset.goal === goalId));
  breathInfo.textContent = `들숨 ${currentBreathPattern.inhale_sec}초 · 멈춤 ${currentBreathPattern.hold_sec}초 · 날숨 ${currentBreathPattern.exhale_sec}초` +
    (currentBreathPattern.hold2_sec ? ` · 멈춤 ${currentBreathPattern.hold2_sec}초` : "") +
    ` · ${currentBreathPattern.cycles}회 반복`;
  breathStartBtn.disabled = false;
  stopBreathing();
}

function runBreathPhase(phases, i, cycleLeft) {
  if (!breathRunning) return;
  if (i >= phases.length) {
    if (cycleLeft <= 1) {
      finishBreathing();
      return;
    }
    runBreathPhase(phases, 0, cycleLeft - 1);
    return;
  }
  const phase = phases[i];
  breathPhaseLabel.textContent = phase.label;
  breathBubble.style.transitionDuration = `${phase.sec}s`;
  breathBubble.style.transform = `scale(${phase.scale})`;
  tts.speak(phase.label);
  breathTimer = setTimeout(() => runBreathPhase(phases, i + 1, cycleLeft), phase.sec * 1000);
}

function buildPhases(p) {
  const phases = [];
  phases.push({ label: "들이쉬기", sec: p.inhale_sec, scale: 1.35 });
  if (p.hold_sec > 0) phases.push({ label: "멈추기", sec: p.hold_sec, scale: 1.35 });
  phases.push({ label: "내쉬기", sec: p.exhale_sec, scale: 0.85 });
  if (p.hold2_sec > 0) phases.push({ label: "멈추기", sec: p.hold2_sec, scale: 0.85 });
  return phases;
}

breathStartBtn.addEventListener("click", () => {
  if (!currentBreathPattern || breathRunning) return;
  breathRunning = true;
  breathStartBtn.disabled = true;
  breathStopBtn.disabled = false;
  const phases = buildPhases(currentBreathPattern);
  runBreathPhase(phases, 0, currentBreathPattern.cycles);
});

breathStopBtn.addEventListener("click", () => stopBreathing());

function stopBreathing() {
  breathRunning = false;
  clearTimeout(breathTimer);
  tts.stop();
  breathBubble.style.transitionDuration = "1s";
  breathBubble.style.transform = "scale(1)";
  breathPhaseLabel.textContent = "시작";
  breathStartBtn.disabled = !currentBreathPattern;
  breathStopBtn.disabled = true;
}

function finishBreathing() {
  saveSession({
    type: "breathing",
    title: `${currentBreathPattern.label} 호흡 운동`,
    duration_sec: currentBreathPattern.cycles * buildPhases(currentBreathPattern).reduce((s, p) => s + p.sec, 0),
    completed: true,
  });
  showToast("호흡 운동을 마쳤어요. 잘하셨어요!");
  stopBreathing();
}

// ---------------------------------------------------------------------------
// Soundscape screen
// ---------------------------------------------------------------------------
const soundMixer = document.getElementById("soundMixer");
const soundLayerState = new Map();

SOUND_LIBRARY.forEach((s) => {
  const row = document.createElement("div");
  row.className = "sound-layer";
  row.innerHTML = `
    <div class="sound-layer-top">
      <div class="sound-layer-name">${s.emoji} ${s.name}</div>
      <button class="sound-toggle" data-id="${s.id}"></button>
    </div>
    <input type="range" min="0" max="1" step="0.05" value="${s.defaultVolume}" data-vol="${s.id}" />
  `;
  soundMixer.appendChild(row);
  soundLayerState.set(s.id, { on: false, volume: s.defaultVolume });
});

soundMixer.addEventListener("click", (e) => {
  const toggle = e.target.closest(".sound-toggle");
  if (!toggle) return;
  const id = toggle.dataset.id;
  const state = soundLayerState.get(id);
  state.on = !state.on;
  toggle.classList.toggle("on", state.on);
  const asset = SOUND_LIBRARY.find((s) => s.id === id);
  if (state.on) {
    noiseEngine.start(id, asset.kind, { volume: state.volume, filter: asset.filter, wobble: asset.wobble });
  } else {
    noiseEngine.stop(id);
  }
});

soundMixer.addEventListener("input", (e) => {
  const slider = e.target.closest("[data-vol]");
  if (!slider) return;
  const id = slider.dataset.vol;
  const vol = parseFloat(slider.value);
  soundLayerState.get(id).volume = vol;
  noiseEngine.setVolume(id, vol);
});

function applySoundscapeRecommendation(rec) {
  noiseEngine.stopAll();
  soundLayerState.forEach((state, id) => {
    state.on = false;
    document.querySelector(`.sound-toggle[data-id="${id}"]`)?.classList.remove("on");
  });
  rec.mix_recipe.forEach(({ id, volume }) => {
    const asset = SOUND_LIBRARY.find((s) => s.id === id);
    if (!asset) return;
    const state = soundLayerState.get(id);
    state.on = true;
    state.volume = volume;
    document.querySelector(`.sound-toggle[data-id="${id}"]`)?.classList.add("on");
    const slider = document.querySelector(`[data-vol="${id}"]`);
    if (slider) slider.value = volume;
    noiseEngine.start(id, asset.kind, { volume, filter: asset.filter, wobble: asset.wobble });
  });
  showToast("추천 사운드를 재생할게요.");
}

document.getElementById("soundStopAllBtn").addEventListener("click", () => {
  noiseEngine.stopAll();
  soundLayerState.forEach((state, id) => {
    state.on = false;
    document.querySelector(`.sound-toggle[data-id="${id}"]`)?.classList.remove("on");
  });
});

// ---------------------------------------------------------------------------
// Meditation / Sleep Story player
// ---------------------------------------------------------------------------
const playerOverlay = document.getElementById("playerOverlay");
const playerKind = document.getElementById("playerKind");
const playerTitle = document.getElementById("playerTitle");
const playerText = document.getElementById("playerText");
const playerProgressFill = document.getElementById("playerProgressFill");
const playerSegmentIndex = document.getElementById("playerSegmentIndex");
const playerPlayBtn = document.getElementById("playerPlayBtn");
const playerMeta = document.getElementById("playerMeta");

let playerItems = [];
let playerIndex = 0;
let playerPlaying = false;
let playerAdvanceTimer = null;
let playerCurrentSession = null;

function openPlayer(kind, data) {
  playerItems = kind === "meditation"
    ? data.segments
    : data.chapters.map((c) => ({ text: c.text, pause_after_sec: c.pause_after_sec }));
  playerIndex = 0;
  playerPlaying = false;

  playerKind.textContent = kind === "meditation" ? "가이드 명상" : "수면 스토리";
  playerTitle.textContent = data.title;
  playerMeta.textContent = kind === "meditation"
    ? `약 ${Math.round(data.duration_sec / 60)}분 · 톤: ${data.tone}`
    : `약 ${Math.round(data.duration_sec / 60)}분 · 테마: ${data.theme}`;
  playerPlayBtn.textContent = "재생";

  playerCurrentSession = saveSession({
    type: kind,
    title: data.title,
    duration_sec: data.duration_sec,
    generated_script: data,
  });

  renderPlayerSegment();
  playerOverlay.classList.remove("hidden");
}

function renderPlayerSegment() {
  const item = playerItems[playerIndex];
  playerText.textContent = item.text;
  playerSegmentIndex.textContent = `${playerIndex + 1} / ${playerItems.length}`;
  playerProgressFill.style.width = `${(playerIndex / Math.max(1, playerItems.length - 1)) * 100}%`;
}

function playerAdvance() {
  if (playerIndex < playerItems.length - 1) {
    playerIndex++;
    renderPlayerSegment();
    if (playerPlaying) speakCurrentSegment();
  } else {
    playerPlaying = false;
    playerPlayBtn.textContent = "다시 재생";
    if (playerCurrentSession) markSessionCompleted(playerCurrentSession.session_id);
    showToast("세션을 완료했어요.");
  }
}

function speakCurrentSegment() {
  const item = playerItems[playerIndex];
  tts.speak(item.text, {
    onEnd: () => {
      if (!playerPlaying) return;
      playerAdvanceTimer = setTimeout(() => {
        if (playerPlaying) playerAdvance();
      }, (item.pause_after_sec || 1) * 1000);
    },
  });
}

playerPlayBtn.addEventListener("click", () => {
  if (playerPlaying) {
    playerPlaying = false;
    playerPlayBtn.textContent = "재생";
    tts.stop();
    clearTimeout(playerAdvanceTimer);
  } else {
    if (playerIndex >= playerItems.length - 1 && playerPlayBtn.textContent === "다시 재생") {
      playerIndex = 0;
      renderPlayerSegment();
    }
    playerPlaying = true;
    playerPlayBtn.textContent = "일시정지";
    speakCurrentSegment();
  }
});

document.getElementById("playerPrevBtn").addEventListener("click", () => {
  tts.stop();
  clearTimeout(playerAdvanceTimer);
  playerIndex = Math.max(0, playerIndex - 1);
  renderPlayerSegment();
  if (playerPlaying) speakCurrentSegment();
});

document.getElementById("playerNextBtn").addEventListener("click", () => {
  tts.stop();
  clearTimeout(playerAdvanceTimer);
  playerIndex = Math.min(playerItems.length - 1, playerIndex + 1);
  renderPlayerSegment();
  if (playerPlaying) speakCurrentSegment();
});

document.getElementById("playerCloseBtn").addEventListener("click", () => {
  tts.stop();
  clearTimeout(playerAdvanceTimer);
  playerPlaying = false;
  playerOverlay.classList.add("hidden");
});

// ---------------------------------------------------------------------------
// Library
// ---------------------------------------------------------------------------
const libraryList = document.getElementById("libraryList");
let libraryTab = "sessions";

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    libraryTab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderLibrary();
  });
});

const TYPE_LABEL = {
  guided_meditation: "가이드 명상",
  meditation: "가이드 명상",
  sleep_story: "수면 스토리",
  breathing: "호흡 운동",
};

const MOOD_LABEL = Object.fromEntries(MOOD_OPTIONS.map((m) => [m.id, `${m.emoji} ${m.label}`]));

function renderLibrary() {
  libraryList.innerHTML = "";
  if (libraryTab === "sessions") {
    const sessions = getSessions();
    if (!sessions.length) {
      libraryList.innerHTML = `<div class="empty-state">아직 완료한 세션이 없어요. 홈에서 세션을 시작해보세요.</div>`;
      return;
    }
    sessions.forEach((s) => {
      const div = document.createElement("div");
      div.className = "library-item";
      const date = new Date(s.created_at).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
      div.innerHTML = `
        <div class="li-main">
          <div class="li-title">${s.title}</div>
          <div class="li-meta">${TYPE_LABEL[s.type] || s.type} · ${date}</div>
        </div>
        <div>${s.completed ? "✅" : "⏳"}</div>
      `;
      libraryList.appendChild(div);
    });
  } else {
    const moods = getMoods();
    if (!moods.length) {
      libraryList.innerHTML = `<div class="empty-state">아직 기록된 기분이 없어요.</div>`;
      return;
    }
    moods.forEach((m) => {
      const div = document.createElement("div");
      div.className = "library-item";
      const date = new Date(m.logged_at).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
      div.innerHTML = `
        <div class="li-main">
          <div class="li-title">${MOOD_LABEL[m.mood] || m.mood}</div>
          <div class="li-meta">${date}</div>
        </div>
      `;
      libraryList.appendChild(div);
    });
  }
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
const voiceSelect = document.getElementById("voiceSelect");
const rateRange = document.getElementById("rateRange");
const rateValue = document.getElementById("rateValue");

function populateVoices() {
  const voices = tts.getVoices();
  voiceSelect.innerHTML = "";
  voices.forEach((v, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = `${v.name} (${v.lang})`;
    voiceSelect.appendChild(opt);
  });
  const defaultVoice = tts.pickDefaultVoice();
  if (defaultVoice) {
    tts.voice = defaultVoice;
    const idx = voices.indexOf(defaultVoice);
    if (idx >= 0) voiceSelect.value = idx;
  }
}

if (window.speechSynthesis) {
  populateVoices();
  window.speechSynthesis.onvoiceschanged = populateVoices;
}

voiceSelect.addEventListener("change", () => {
  const voices = tts.getVoices();
  tts.voice = voices[parseInt(voiceSelect.value, 10)] || null;
});

rateRange.addEventListener("input", () => {
  tts.rate = parseFloat(rateRange.value);
  rateValue.textContent = tts.rate.toFixed(1);
});

document.getElementById("clearDataBtn").addEventListener("click", () => {
  clearAll();
  renderLibrary();
  showToast("보관함 데이터를 초기화했어요.");
});

renderLibrary();
