import { loadProgress, saveSettings, markLevelComplete } from "./storage.js";
import { createAudio } from "./audio.js";
import { createControls } from "./controls.js";
import { createGame } from "./game.js";
import { LEVELS } from "./levels.js";

const IMAGE_PATHS = {
  sheet: "assets/characters/pizza-sheet.png",
  warehouse: "assets/backgrounds/warehouse.png",
  pile: "assets/objects/sack-pile.png",
  sack: "assets/objects/sack.png",
  puddle: "assets/objects/puddle.png",
  crate: "assets/objects/crate.png",
  zone: "assets/objects/delivery-zone.png",
};

const screens = {
  start: document.getElementById("screen-start"),
  levels: document.getElementById("screen-levels"),
  game: document.getElementById("screen-game"),
  victory: document.getElementById("screen-victory"),
  defeat: document.getElementById("screen-defeat"),
};

const pauseOverlay = document.getElementById("pause-overlay");
const canvas = document.getElementById("game-canvas");
const hudTimer = document.getElementById("hud-timer");
const hudCount = document.getElementById("hud-count");
const hudLevel = document.getElementById("hud-level");

let progress = loadProgress();
let audio;
let controls;
let game;
let currentLevel = 1;
let lastTs = 0;
let showing = "start";

function showScreen(name) {
  showing = name;
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle("active", key === name);
  });
  pauseOverlay.classList.add("hidden");
}

function refreshToggles() {
  const musicButtons = [document.getElementById("btn-music-start"), document.getElementById("btn-music-pause")];
  const sfxButtons = [document.getElementById("btn-sfx-start"), document.getElementById("btn-sfx-pause")];
  musicButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(audio.musicOn));
    btn.lastChild.textContent = audio.musicOn ? " Music On" : " Music Off";
  });
  sfxButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(audio.sfxOn));
    btn.lastChild.textContent = audio.sfxOn ? " Sound On" : " Sound Off";
  });
}

function persistAudio() {
  progress = saveSettings({ music: audio.musicOn, sfx: audio.sfxOn });
  refreshToggles();
}

function renderLevels() {
  progress = loadProgress();
  const grid = document.getElementById("level-grid");
  grid.innerHTML = "";
  LEVELS.forEach((level) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-btn";
    btn.textContent = String(level.id);
    const unlocked = level.id <= progress.unlocked;
    if (!unlocked) btn.classList.add("locked");
    if (progress.completed.includes(level.id)) btn.classList.add("done");
    btn.disabled = !unlocked;
    btn.addEventListener("click", () => {
      if (!unlocked) return;
      audio.play("click");
      beginLevel(level.id);
    });
    grid.appendChild(btn);
  });
}

function beginLevel(levelId) {
  currentLevel = levelId;
  game.startLevel(levelId);
  showScreen("game");
  fitCanvas();
  requestAnimationFrame(fitCanvas);
  updateHud();
}

function updateHud() {
  const hud = game.hud();
  hudTimer.textContent = String(hud.time);
  hudCount.textContent = `${hud.delivered} / ${hud.goal}`;
  hudLevel.textContent = String(hud.level);
}

function openPause() {
  if (showing !== "game" || game.ended) return;
  game.pause(true);
  pauseOverlay.classList.remove("hidden");
}

function closePause() {
  game.pause(false);
  pauseOverlay.classList.add("hidden");
}

function bindUi() {
  const click = (id, fn) => {
    document.getElementById(id).addEventListener("click", () => {
      audio.unlock();
      audio.play("click");
      fn();
    });
  };

  click("btn-play", () => {
    renderLevels();
    showScreen("levels");
  });
  click("btn-levels-back", () => showScreen("start"));
  click("btn-pause", () => openPause());
  click("btn-resume", () => closePause());
  click("btn-restart", () => {
    closePause();
    beginLevel(currentLevel);
  });
  click("btn-pause-menu", () => {
    game.pause(false);
    showScreen("start");
  });
  click("btn-retry", () => beginLevel(currentLevel));
  click("btn-defeat-menu", () => showScreen("start"));
  click("btn-victory-menu", () => {
    renderLevels();
    showScreen("levels");
  });
  click("btn-next", () => {
    if (currentLevel >= 10) {
      renderLevels();
      showScreen("levels");
    } else {
      beginLevel(currentLevel + 1);
    }
  });

  const toggleMusic = () => {
    audio.unlock();
    audio.setMusic(!audio.musicOn);
    persistAudio();
  };
  const toggleSfx = () => {
    audio.unlock();
    audio.setSfx(!audio.sfxOn);
    persistAudio();
  };
  const unlockFromGesture = () => audio.unlock();
  document.addEventListener("pointerdown", unlockFromGesture, { passive: true });
  document.addEventListener("touchstart", unlockFromGesture, { passive: true });
  document.getElementById("btn-music-start").addEventListener("click", toggleMusic);
  document.getElementById("btn-music-pause").addEventListener("click", toggleMusic);
  document.getElementById("btn-sfx-start").addEventListener("click", toggleSfx);
  document.getElementById("btn-sfx-pause").addEventListener("click", toggleSfx);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) openPause();
  });
  window.addEventListener("blur", () => openPause());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) audio.unlock();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" || event.key === "p" || event.key === "P") {
      if (showing === "game" && pauseOverlay.classList.contains("hidden")) openPause();
    }
  });
}

function loadImages() {
  const entries = Object.entries(IMAGE_PATHS);
  return Promise.all(
    entries.map(
      ([key, src]) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve([key, img]);
          img.onerror = () => reject(new Error("Failed to load " + src));
          img.src = src;
        })
    )
  ).then((pairs) => Object.fromEntries(pairs));
}

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

function loop(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
    if (showing === "game") {
    fitCanvas();
    const result = game.update(dt);
    const ctx = canvas.getContext("2d");
    const dpr = canvas.width / 540;
    ctx.setTransform(dpr, 0, 0, canvas.height / 720, 0, 0);
    game.draw();
    updateHud();
    if (result === "victory") {
      progress = markLevelComplete(currentLevel);
      document.getElementById("victory-copy").textContent =
        currentLevel >= 10
          ? "Final shift done. The warehouse is still dancing."
          : `Level ${currentLevel} cleared. Next sack pile awaits.`;
      document.getElementById("btn-next").textContent = currentLevel >= 10 ? "Level Select" : "Next Level";
      showScreen("victory");
    } else if (result === "defeat") {
      showScreen("defeat");
    }
  }
  requestAnimationFrame(loop);
}

async function boot() {
  audio = createAudio(progress);
  controls = createControls(
    document.getElementById("btn-left"),
    document.getElementById("btn-right"),
    document.getElementById("btn-jump")
  );
  bindUi();
  refreshToggles();
  const images = await loadImages();
  await audio.load();
  game = createGame(canvas, images, audio, controls);
  fitCanvas();
  window.addEventListener("resize", fitCanvas);
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error(err);
});
