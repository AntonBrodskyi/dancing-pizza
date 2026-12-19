import { moveHorizontal } from "./physics.js";
import { hopOffset, isAirborne } from "./animations.js";

export const STATES = [
  "IDLE_DANCE",
  "WALK_DANCE",
  "PICK_UP",
  "CARRY_DANCE",
  "SLIP",
  "FALL",
  "RECOVER",
  "UNLOAD",
  "VICTORY",
  "DEFEAT",
];

const TRANSITIONS = {
  IDLE_DANCE: ["WALK_DANCE", "PICK_UP", "SLIP", "CARRY_DANCE", "VICTORY", "DEFEAT"],
  WALK_DANCE: ["IDLE_DANCE", "PICK_UP", "SLIP", "CARRY_DANCE", "VICTORY", "DEFEAT"],
  PICK_UP: ["CARRY_DANCE", "VICTORY", "DEFEAT"],
  CARRY_DANCE: ["UNLOAD", "SLIP", "VICTORY", "DEFEAT"],
  SLIP: ["FALL", "RECOVER", "VICTORY", "DEFEAT"],
  FALL: ["RECOVER", "VICTORY", "DEFEAT"],
  RECOVER: ["IDLE_DANCE", "CARRY_DANCE", "VICTORY", "DEFEAT"],
  UNLOAD: ["IDLE_DANCE", "VICTORY", "DEFEAT"],
  VICTORY: [],
  DEFEAT: [],
};

const LOCKED = new Set(["PICK_UP", "SLIP", "FALL", "RECOVER", "UNLOAD", "VICTORY", "DEFEAT"]);

export function createPlayer() {
  return {
    x: 150,
    y: 0,
    facing: 1,
    state: "IDLE_DANCE",
    stateTime: 0,
    carrying: false,
    slipHadSack: false,
    pickupFromDrop: false,
    speed: 248,
    width: 54,
    height: 92,
  };
}

export function setState(player, next) {
  if (player.state === next) return true;
  const allowed = TRANSITIONS[player.state] || [];
  if (!allowed.includes(next)) return false;
  player.state = next;
  player.stateTime = 0;
  return true;
}

export function forceState(player, next) {
  player.state = next;
  player.stateTime = 0;
}

export function isLocked(player) {
  return LOCKED.has(player.state);
}

export function resetPlayer(player, x) {
  player.x = x;
  player.facing = 1;
  player.carrying = false;
  player.slipHadSack = false;
  player.pickupFromDrop = false;
  forceState(player, "IDLE_DANCE");
}

export function updatePlayer(player, dir, dt, bounds) {
  player.stateTime += dt;
  if (!isLocked(player)) {
    if (dir !== 0) {
      player.facing = dir;
      player.x = moveHorizontal(player.x, dir, player.speed, dt, bounds.minX, bounds.maxX);
      setState(player, player.carrying ? "CARRY_DANCE" : "WALK_DANCE");
    } else {
      setState(player, player.carrying ? "CARRY_DANCE" : "IDLE_DANCE");
    }
  }
  player.y = hopOffset(player.state, player.stateTime);
}

export function playerHitbox(player, floorY) {
  return {
    x: player.x - player.width / 2,
    y: floorY - player.height - player.y,
    w: player.width,
    h: player.height,
  };
}

export function feetHitbox(player, floorY) {
  return {
    x: player.x - 18,
    y: floorY - 16 - player.y,
    w: 36,
    h: 18,
  };
}

export function playerAirborne(player) {
  return isAirborne(player.state, player.stateTime);
}
