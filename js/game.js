import { LEVEL_TIME, getLevel } from "./levels.js";
import { aabb } from "./physics.js";
import { clipFor, drawSprite } from "./animations.js";
import {
  createPlayer,
  resetPlayer,
  setState,
  forceState,
  updatePlayer,
  isLocked,
  feetHitbox,
  playerAirborne,
} from "./player.js";

const WORLD = { w: 540, h: 720 };
const FLOOR_Y = 628;
const PILE = { x: 28, y: 500, w: 118, h: 128 };
const ZONE = { x: 412, y: 548, w: 118, h: 86 };
const PICK_RANGE = 62;
const DROP_RANGE = 48;

export function createGame(canvas, images, audio, controls) {
  const ctx = canvas.getContext("2d");
  const player = createPlayer();
  const state = {
    levelId: 1,
    level: getLevel(1),
    timeLeft: LEVEL_TIME,
    delivered: 0,
    running: false,
    paused: false,
    ended: null,
    puddles: [],
    crates: [],
    dropped: null,
    dropPickupArmed: true,
    puddleLock: false,
    zoneArmed: true,
    sackSerial: 0,
    deliveredSerial: 0,
    endTimer: 0,
  };

  function layoutLevel(level) {
    state.puddles = level.puddles.map((x, i) => ({
      id: i,
      x,
      y: FLOOR_Y - 18,
      w: 70,
      h: 30,
    }));
    state.crates = level.crates.map((x, i) => ({
      x,
      y: FLOOR_Y - 78 - (i % 2) * 10,
      w: 58,
      h: 58,
    }));
  }

  function startLevel(levelId) {
    state.levelId = levelId;
    state.level = getLevel(levelId);
    state.timeLeft = LEVEL_TIME;
    state.delivered = 0;
    state.running = true;
    state.paused = false;
    state.ended = null;
    state.dropped = null;
    state.dropPickupArmed = true;
    state.puddleLock = false;
    state.zoneArmed = true;
    state.sackSerial = 0;
    state.deliveredSerial = 0;
    state.endTimer = 0;
    layoutLevel(state.level);
    resetPlayer(player, 168);
    controls.reset();
  }

  function pause(value) {
    if (!state.running || state.ended) return;
    state.paused = value;
    if (value) controls.reset();
  }

  function near(x, target, range) {
    return Math.abs(x - target) <= range;
  }

  function beginPickup(fromDrop) {
    if (player.carrying || isLocked(player)) return;
    player.pickupFromDrop = fromDrop;
    setState(player, "PICK_UP");
    audio.play(fromDrop ? "pickupDrop" : "pickup");
  }

  function finishPickup() {
    player.carrying = true;
    state.sackSerial += 1;
    if (player.pickupFromDrop) state.dropped = null;
    player.pickupFromDrop = false;
    forceState(player, "CARRY_DANCE");
  }

  function beginUnload() {
    if (!player.carrying || !state.zoneArmed) return;
    state.zoneArmed = false;
    setState(player, "UNLOAD");
  }

  function finishUnload() {
    if (state.deliveredSerial !== state.sackSerial) {
      state.delivered += 1;
      state.deliveredSerial = state.sackSerial;
      audio.play("delivery");
    }
    player.carrying = false;
    forceState(player, "IDLE_DANCE");
    if (state.delivered >= state.level.sacks) {
      win();
    }
  }

  function win() {
    if (state.ended) return;
    state.ended = "victory";
    state.running = false;
    forceState(player, "VICTORY");
    state.endTimer = 1.7;
    audio.play("victory");
  }

  function lose() {
    if (state.ended) return;
    state.ended = "defeat";
    state.running = false;
    forceState(player, "DEFEAT");
    state.endTimer = 1.7;
    audio.play("defeat");
  }

  function triggerPuddle() {
    player.slipHadSack = player.carrying;
    setState(player, "SLIP");
    audio.play("slip");
    state.puddleLock = true;
  }

  function dropSack() {
    if (!player.carrying) return;
    player.carrying = false;
    const dropX = Math.max(70, Math.min(470, player.x - player.facing * 36));
    state.dropped = { x: dropX, serial: state.sackSerial };
    state.dropPickupArmed = false;
    audio.play("fall");
  }

  function updateActions(dt) {
    if (player.state === "PICK_UP" && player.stateTime >= 0.48) finishPickup();
    if (player.state === "UNLOAD" && player.stateTime >= 0.5) finishUnload();
    if (player.state === "SLIP" && player.stateTime >= (player.slipHadSack ? 0.42 : 0.5)) {
      if (player.slipHadSack) {
        dropSack();
        forceState(player, "FALL");
      } else {
        forceState(player, "RECOVER");
      }
    }
    if (player.state === "FALL" && player.stateTime >= 0.85) forceState(player, "RECOVER");
    if (player.state === "RECOVER" && player.stateTime >= (player.slipHadSack ? 0.55 : 0.32)) {
      player.slipHadSack = false;
      forceState(player, player.carrying ? "CARRY_DANCE" : "IDLE_DANCE");
    }
    if (state.ended) {
      player.stateTime += dt;
      state.endTimer -= dt;
    }
  }

  function updateWorld() {
    const feet = feetHitbox(player, FLOOR_Y);
    const overlapping = state.puddles.find((puddle) => aabb(feet, puddle));
    if (!overlapping) state.puddleLock = false;

    if (overlapping && !state.puddleLock && !isLocked(player) && !state.ended) {
      if (playerAirborne(player)) {
        // A dance hop that enters the puddle clears it until the pizza steps out.
        state.puddleLock = true;
      } else {
        triggerPuddle();
      }
    }

    if (state.dropped && !near(player.x, state.dropped.x, DROP_RANGE + 18)) {
      state.dropPickupArmed = true;
    }

    if (!isLocked(player) && !player.carrying) {
      if (state.dropped && state.dropPickupArmed && near(player.x, state.dropped.x, DROP_RANGE)) {
        beginPickup(true);
      } else if (!state.dropped && near(player.x, PILE.x + PILE.w * 0.55, PICK_RANGE)) {
        beginPickup(false);
      }
    }

    const inZone = player.x >= ZONE.x + 4 && player.x <= ZONE.x + ZONE.w;
    if (!inZone) state.zoneArmed = true;
    if (inZone && player.carrying && state.zoneArmed && !isLocked(player)) {
      beginUnload();
    }
  }

  function update(dt) {
    if (state.ended) {
      updateActions(dt);
      return state.endTimer <= 0 ? state.ended : null;
    }
    if (!state.running || state.paused) return null;

    state.timeLeft = Math.max(0, state.timeLeft - dt);
    const dir = isLocked(player) ? 0 : controls.direction();
    updatePlayer(player, dir, dt, { minX: 46, maxX: 500 });
    updateActions(dt);
    if (!state.ended) updateWorld();

    if (!state.ended && state.timeLeft <= 0 && state.delivered < state.level.sacks) {
      lose();
    }
    if (!state.ended && state.delivered >= state.level.sacks) {
      win();
    }
    return null;
  }

  function draw() {
    ctx.clearRect(0, 0, WORLD.w, WORLD.h);
    ctx.drawImage(images.warehouse, 0, 0, WORLD.w, WORLD.h);

    for (const crate of state.crates) {
      ctx.drawImage(images.crate, crate.x, crate.y, crate.w, crate.h);
    }

    ctx.drawImage(images.zone, ZONE.x, ZONE.y, ZONE.w, ZONE.h);
    ctx.drawImage(images.pile, PILE.x, PILE.y, PILE.w, PILE.h);

    for (const puddle of state.puddles) {
      ctx.drawImage(images.puddle, puddle.x, puddle.y, puddle.w, puddle.h);
    }

    if (state.dropped) {
      ctx.drawImage(images.sack, state.dropped.x - 30, FLOOR_Y - 56, 60, 54);
    }

    const clip = clipFor(player.state, player.slipHadSack || (player.carrying && player.state === "SLIP"));
    drawSprite(ctx, images.sheet, clip, player.stateTime, player.x, FLOOR_Y - player.y, player.facing, 0.64);

    if (player.carrying && player.state !== "UNLOAD" && player.state !== "FALL") {
      const sackX = player.x + (player.facing < 0 ? -28 : 8);
      ctx.drawImage(images.sack, sackX, FLOOR_Y - player.y - 118, 46, 40);
    }

    if (state.levelId === 1 && state.delivered === 0 && !player.carrying && !state.dropped) {
      ctx.fillStyle = "rgba(255,244,220,0.9)";
      ctx.strokeStyle = "#3a2418";
      ctx.lineWidth = 3;
      roundRect(ctx, 118, 168, 304, 54, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#3a2418";
      ctx.font = "bold 15px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Grab sacks on the left, dance them right!", 270, 200);
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function hud() {
    return {
      time: Math.ceil(state.timeLeft),
      delivered: state.delivered,
      goal: state.level.sacks,
      level: state.levelId,
      paused: state.paused,
      ended: state.ended,
    };
  }

  return {
    startLevel,
    pause,
    update,
    draw,
    hud,
    get paused() { return state.paused; },
    get running() { return state.running; },
    get ended() { return state.ended; },
  };
}
