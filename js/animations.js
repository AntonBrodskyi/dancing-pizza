export const FRAME = 256;
export const COLS = 8;

export const CLIPS = {
  IDLE_DANCE: { row: 0, frames: 8, fps: 10, loop: true },
  WALK_DANCE: { row: 1, frames: 8, fps: 12, loop: true },
  PICK_UP: { row: 2, frames: 6, fps: 12, loop: false },
  CARRY_DANCE: { row: 3, frames: 8, fps: 11, loop: true },
  SLIP: { row: 4, frames: 6, fps: 12, loop: false },
  FALL: { row: 5, frames: 6, fps: 10, loop: false },
  RECOVER: { row: 6, frames: 6, fps: 10, loop: false },
  UNLOAD: { row: 7, frames: 6, fps: 12, loop: false },
  VICTORY: { row: 8, frames: 8, fps: 10, loop: true },
  DEFEAT: { row: 9, frames: 6, fps: 8, loop: true },
  SLIP_CARRY: { row: 10, frames: 6, fps: 12, loop: false },
  FALL_CARRY: { row: 11, frames: 6, fps: 10, loop: false },
  RECOVER_CARRY: { row: 12, frames: 6, fps: 10, loop: false },
};

export function clipFor(state, carryingSlip) {
  if (carryingSlip && state === "SLIP") return CLIPS.SLIP_CARRY;
  if (carryingSlip && state === "FALL") return CLIPS.FALL_CARRY;
  return CLIPS[state] || CLIPS.IDLE_DANCE;
}

export function frameIndex(clip, time) {
  const raw = Math.floor(time * clip.fps);
  if (clip.loop) return raw % clip.frames;
  return Math.min(clip.frames - 1, raw);
}

export function drawSprite(ctx, sheet, clip, time, x, y, facing, scale) {
  const frame = frameIndex(clip, time);
  const sx = frame * FRAME;
  const sy = clip.row * FRAME;
  const dw = FRAME * scale;
  const dh = FRAME * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing < 0 ? -1 : 1, 1);
  ctx.drawImage(sheet, sx, sy, FRAME, FRAME, -dw / 2, -dh, dw, dh);
  ctx.restore();
}

export function hopOffset(state, time) {
  if (state === "FALL" || state === "SLIP" || state === "PICK_UP" || state === "UNLOAD") return 0;
  if (state === "DEFEAT") return Math.sin(time * 6) * 2;
  const freq = state === "VICTORY" ? 10 : state === "WALK_DANCE" || state === "CARRY_DANCE" ? 9 : 7;
  const height = state === "CARRY_DANCE" ? 16 : state === "VICTORY" ? 18 : 17;
  return Math.abs(Math.sin(time * freq)) * height;
}

export function isAirborne(state, time) {
  return hopOffset(state, time) > 9;
}
