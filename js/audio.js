const FILES = {
  music: "assets/audio/music.wav",
  pickup: "assets/audio/pickup.wav",
  pickupDrop: "assets/audio/pickup-drop.wav",
  delivery: "assets/audio/delivery.wav",
  slip: "assets/audio/slip.wav",
  fall: "assets/audio/fall.wav",
  victory: "assets/audio/victory.wav",
  defeat: "assets/audio/defeat.wav",
  click: "assets/audio/click.wav",
};

export function createAudio(initial) {
  let musicOn = initial.music !== false;
  let sfxOn = initial.sfx !== false;
  let ctx = null;
  const buffers = {};
  let musicNode = null;
  let musicGain = null;
  let sfxGain = null;
  let unlocked = false;
  let htmlFallback = {};
  let silentNode = null;

  function enablePlaybackSession() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
    } catch {
      /* Older Safari has no audio session control. */
    }
  }

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      musicGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain.connect(ctx.destination);
      sfxGain.connect(ctx.destination);
      musicGain.gain.value = musicOn ? 0.34 : 0;
      sfxGain.gain.value = sfxOn ? 0.7 : 0;
    }
    return ctx;
  }

  function decodeBuffer(data) {
    const context = ensureContext();
    return new Promise((resolve, reject) => {
      const copy = data.slice(0);
      const maybePromise = context.decodeAudioData(copy, resolve, reject);
      if (maybePromise && typeof maybePromise.then === "function") {
        maybePromise.then(resolve, reject);
      }
    });
  }

  async function decode(url) {
    const res = await fetch(url);
    const data = await res.arrayBuffer();
    return decodeBuffer(data);
  }

  function makeHtmlAudio(url) {
    const audio = new Audio(url);
    audio.preload = "auto";
    audio.playsInline = true;
    audio.setAttribute("playsinline", "");
    audio.setAttribute("webkit-playsinline", "");
    return audio;
  }

  async function load() {
    enablePlaybackSession();
    ensureContext();
    await Promise.all(
      Object.entries(FILES).map(async ([key, url]) => {
        try {
          buffers[key] = await decode(url);
        } catch {
          htmlFallback[key] = makeHtmlAudio(url);
        }
      })
    );
  }

  function playSilentUnlock() {
    if (!ctx) return;
    try {
      const buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 22050);
      silentNode = ctx.createBufferSource();
      silentNode.buffer = buffer;
      silentNode.connect(ctx.destination);
      silentNode.start(0);
    } catch {
      /* A failed silent tick should not block later sounds. */
    }
  }

  function unlock() {
    enablePlaybackSession();
    ensureContext();
    if (ctx.state !== "running") {
      const resumed = ctx.resume();
      if (resumed && typeof resumed.catch === "function") resumed.catch(() => {});
    }
    playSilentUnlock();
    unlocked = true;
    if (musicOn) startMusic();
  }

  function playBuffer(key, loop = false) {
    if (!buffers[key] || !ctx) return null;
    if (ctx.state !== "running") {
      const resumed = ctx.resume();
      if (resumed && typeof resumed.catch === "function") resumed.catch(() => {});
    }
    const src = ctx.createBufferSource();
    src.buffer = buffers[key];
    src.loop = loop;
    src.connect(loop ? musicGain : sfxGain);
    src.start(0);
    return src;
  }

  function playHtml(key, loop = false) {
    const base = htmlFallback[key];
    if (!base) return null;
    const node = loop ? base : base.cloneNode();
    node.playsInline = true;
    node.loop = loop;
    node.volume = loop ? (musicOn ? 0.34 : 0) : sfxOn ? 0.7 : 0;
    try { node.currentTime = 0; } catch { /* iOS may reject seek before metadata */ }
    const playPromise = node.play();
    if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
    return node;
  }

  function startMusic() {
    if (!unlocked || !musicOn) return;
    if (musicNode) return;
    musicNode = playBuffer("music", true) || playHtml("music", true);
  }

  function stopMusic() {
    if (musicNode && musicNode.stop) {
      try { musicNode.stop(); } catch { /* already stopped */ }
    } else if (musicNode && musicNode.pause) {
      musicNode.pause();
    }
    musicNode = null;
  }

  function play(key) {
    if (!sfxOn || !unlocked) return;
    if (buffers[key]) playBuffer(key, false);
    else playHtml(key, false);
  }

  function setMusic(on) {
    musicOn = !!on;
    if (musicGain) musicGain.gain.value = musicOn ? 0.34 : 0;
    if (htmlFallback.music) htmlFallback.music.volume = musicOn ? 0.34 : 0;
    if (musicOn) startMusic();
    else stopMusic();
  }

  function setSfx(on) {
    sfxOn = !!on;
    if (sfxGain) sfxGain.gain.value = sfxOn ? 0.7 : 0;
  }

  return {
    load,
    unlock,
    play,
    startMusic,
    stopMusic,
    setMusic,
    setSfx,
    get musicOn() { return musicOn; },
    get sfxOn() { return sfxOn; },
  };
}
