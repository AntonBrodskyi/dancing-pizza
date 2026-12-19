export function createControls(leftBtn, rightBtn, jumpBtn) {
  const held = { left: false, right: false };
  let jumpQueued = false;

  function setHold(side, value, btn) {
    held[side] = value;
    btn.classList.toggle("held", value);
  }

  function bind(btn, side) {
    const down = (event) => {
      event.preventDefault();
      try {
        btn.setPointerCapture?.(event.pointerId);
      } catch {
        /* Synthetic or already-released pointers cannot be captured. */
      }
      setHold(side, true, btn);
    };
    const up = (event) => {
      event.preventDefault();
      setHold(side, false, btn);
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("lostpointercapture", up);
  }

  bind(leftBtn, "left");
  bind(rightBtn, "right");

  const jumpDown = (event) => {
    event.preventDefault();
    jumpQueued = true;
    jumpBtn.classList.add("held");
  };
  const jumpUp = (event) => {
    event.preventDefault();
    jumpBtn.classList.remove("held");
  };
  jumpBtn.addEventListener("pointerdown", jumpDown);
  jumpBtn.addEventListener("pointerup", jumpUp);
  jumpBtn.addEventListener("pointercancel", jumpUp);
  jumpBtn.addEventListener("pointerleave", jumpUp);

  const keys = { left: false, right: false };
  window.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") keys.left = true;
    if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") keys.right = true;
    if ((event.key === " " || event.key === "ArrowUp" || event.key === "w" || event.key === "W") && !event.repeat) {
      event.preventDefault();
      jumpQueued = true;
    }
  });
  window.addEventListener("keyup", (event) => {
    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") keys.left = false;
    if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") keys.right = false;
  });

  return {
    direction() {
      const left = held.left || keys.left;
      const right = held.right || keys.right;
      if (left && right) return 0;
      if (left) return -1;
      if (right) return 1;
      return 0;
    },
    consumeJump() {
      const jump = jumpQueued;
      jumpQueued = false;
      return jump;
    },
    reset() {
      held.left = false;
      held.right = false;
      keys.left = false;
      keys.right = false;
      jumpQueued = false;
      leftBtn.classList.remove("held");
      rightBtn.classList.remove("held");
      jumpBtn.classList.remove("held");
    },
  };
}
