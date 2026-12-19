const KEY = "pizza-delivery-dance-save";

const DEFAULTS = {
  unlocked: 1,
  completed: [],
  music: true,
  sfx: true,
};

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS, completed: [] };
    const data = JSON.parse(raw);
    return {
      unlocked: Math.min(10, Math.max(1, Number(data.unlocked) || 1)),
      completed: Array.isArray(data.completed) ? data.completed.filter((n) => n >= 1 && n <= 10) : [],
      music: data.music !== false,
      sfx: data.sfx !== false,
    };
  } catch {
    return { ...DEFAULTS, completed: [] };
  }
}

function write(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function loadProgress() {
  return read();
}

export function saveSettings({ music, sfx }) {
  const data = read();
  data.music = !!music;
  data.sfx = !!sfx;
  write(data);
  return data;
}

export function markLevelComplete(level) {
  const data = read();
  if (!data.completed.includes(level)) data.completed.push(level);
  data.completed.sort((a, b) => a - b);
  data.unlocked = Math.min(10, Math.max(data.unlocked, level + 1));
  write(data);
  return data;
}

export function isUnlocked(level) {
  return level <= read().unlocked;
}
