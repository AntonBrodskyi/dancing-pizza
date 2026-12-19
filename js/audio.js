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

  async function decode(url) {
    const res = await fetch(url);
    const data = await res.arrayBuffer();
    return ensureContext().decodeAudioData(data.slice(0));
  }

  async function load() {
    ensureContext();
    await Promise.all(
      Object.entries(FILES).map(async ([key, url]) => {
        try {
          buffers[key] = await decode(url);
        } catch {
          const audio = new Audio(url);
          audio.preload = "auto";
          htmlFallback[key] = audio;
        }
      })
    );
  }

  async function unlock() {
    ensureContext();
    if (ctx.state === "suspended") await ctx.resume();
    unlocked = true;
    if (musicOn) startMusic();
  }

  function playBuffer(key, loop = false) {
    if (!buffers[key] || !ctx) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffers[key];
    src.loop = loop;
    src.connect(loop ? musicGain : sfxGain);
    src.start();
    return src;
  }

  function playHtml(key, loop = false) {
    const base = htmlFallback[key];
    if (!base) return;
    const node = loop ? base : base.cloneNode();
    node.loop = loop;
    node.volume = loop ? (musicOn ? 0.34 : 0) : sfxOn ? 0.7 : 0;
    node.currentTime = 0;
    node.play().catch(() => {});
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
