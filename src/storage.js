const SESSIONS_KEY = "calm_mvp_sessions";
const MOODS_KEY = "calm_mvp_moods";

function readList(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeList(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
}

export function saveSession(session) {
  const list = readList(SESSIONS_KEY);
  const record = {
    session_id: `s_${Date.now()}`,
    created_at: new Date().toISOString(),
    completed: false,
    ...session,
  };
  list.unshift(record);
  writeList(SESSIONS_KEY, list.slice(0, 100));
  return record;
}

export function markSessionCompleted(sessionId) {
  const list = readList(SESSIONS_KEY);
  const idx = list.findIndex((s) => s.session_id === sessionId);
  if (idx !== -1) {
    list[idx].completed = true;
    writeList(SESSIONS_KEY, list);
  }
}

export function getSessions() {
  return readList(SESSIONS_KEY);
}

export function saveMood(mood) {
  const list = readList(MOODS_KEY);
  const record = {
    log_id: `m_${Date.now()}`,
    logged_at: new Date().toISOString(),
    mood,
  };
  list.unshift(record);
  writeList(MOODS_KEY, list.slice(0, 100));
  return record;
}

export function getMoods() {
  return readList(MOODS_KEY);
}

export function clearAll() {
  localStorage.removeItem(SESSIONS_KEY);
  localStorage.removeItem(MOODS_KEY);
}
