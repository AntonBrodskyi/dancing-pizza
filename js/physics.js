export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function approach(current, target, maxDelta) {
  if (current < target) return Math.min(target, current + maxDelta);
  return Math.max(target, current - maxDelta);
}

export function moveHorizontal(x, dir, speed, dt, minX, maxX) {
  return clamp(x + dir * speed * dt, minX, maxX);
}
