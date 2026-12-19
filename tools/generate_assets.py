#!/usr/bin/env python3
"""Generate original cartoon PNG art and WAV audio for Pizza Delivery Dance."""

from __future__ import annotations

import math
import os
import struct
import wave
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS = os.path.join(ROOT, "assets")

OUTLINE = (58, 36, 24, 255)
CRUST = (232, 164, 74, 255)
CRUST_DARK = (196, 122, 42, 255)
CHEESE = (246, 213, 106, 255)
CHEESE_DARK = (232, 184, 64, 255)
SAUCE = (232, 93, 76, 255)
PEPPERONI = (214, 69, 61, 255)
PEPPERONI_DARK = (168, 42, 40, 255)
GLOVE = (255, 248, 240, 255)
GLOVE_SHADE = (230, 214, 196, 255)
BOOT = (61, 107, 140, 255)
BOOT_DARK = (40, 74, 102, 255)
SOLE = (246, 196, 74, 255)
EYE_WHITE = (255, 255, 255, 255)
PUPIL = (42, 28, 22, 255)
BLUSH = (240, 120, 110, 90)
SACK = (196, 154, 92, 255)
SACK_DARK = (150, 110, 62, 255)
SACK_LIGHT = (222, 186, 124, 255)
WOOD = (166, 112, 64, 255)
WOOD_DARK = (122, 78, 42, 255)
BRICK = (168, 86, 68, 255)
BRICK_DARK = (132, 62, 50, 255)
MORTAR = (214, 186, 160, 255)
FLOOR = (120, 78, 48, 255)
FLOOR_LINE = (92, 58, 34, 255)
GREEN = (72, 176, 96, 255)
GREEN_DARK = (42, 128, 68, 255)
PUDDLE = (86, 168, 196, 180)
PUDDLE_SHINE = (190, 230, 240, 160)
CREAM = (255, 244, 220, 255)
INK = (48, 30, 22, 255)


def ensure_dirs() -> None:
    for sub in ("characters", "backgrounds", "objects", "ui", "animations", "audio"):
        os.makedirs(os.path.join(ASSETS, sub), exist_ok=True)


def new_img(w: int, h: int) -> Image.Image:
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))


def ellipse(draw: ImageDraw.ImageDraw, box, fill, outline=None, width=3):
    draw.ellipse(box, fill=fill, outline=outline, width=width if outline else 1)


def poly(draw: ImageDraw.ImageDraw, pts, fill, outline=None, width=3):
    draw.polygon(pts, fill=fill)
    if outline:
        draw.line(pts + [pts[0]], fill=outline, width=width, joint="curve")


def save(img: Image.Image, *parts: str) -> None:
    path = os.path.join(ASSETS, *parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "PNG")


def draw_pizza_frame(
    state: str,
    frame: int,
    frames: int,
    carrying: bool = False,
) -> Image.Image:
    """Draw one 256x256 character frame facing right."""
    scale = 2
    W, H = 256 * scale, 256 * scale
    img = new_img(W, H)
    d = ImageDraw.Draw(img)
    t = frame / max(frames, 1)
    phase = t * math.tau

    bob = math.sin(phase) * 10 * scale
    sway = math.sin(phase) * 8 * scale
    hip = math.sin(phase + 0.6) * 7 * scale
    arm_l = math.sin(phase) * 18 * scale
    arm_r = math.sin(phase + math.pi) * 18 * scale
    step = math.sin(phase) * 10 * scale

    lean = 0.0
    squash = 1.0
    fallen = False
    sad = False
    joy = False
    reach = 0.0
    slip_tilt = 0.0
    recover_up = 1.0

    if state in ("WALK_DANCE", "CARRY_DANCE"):
        bob = math.sin(phase * 2) * 8 * scale
        step = math.sin(phase * 2) * 14 * scale
        arm_l = math.sin(phase * 2) * 22 * scale
        arm_r = math.sin(phase * 2 + math.pi) * 22 * scale
    if state == "CARRY_DANCE":
        carrying = True
        lean = -4
    if state == "PICK_UP":
        reach = min(1.0, frame / max(frames - 1, 1))
        bob = 18 * scale * math.sin(reach * math.pi)
        lean = 10 * reach
        arm_l = 28 * scale * reach
        arm_r = 20 * scale * reach
    if state == "UNLOAD":
        reach = min(1.0, frame / max(frames - 1, 1))
        arm_r = -30 * scale * math.sin(reach * math.pi)
        lean = -8 * math.sin(reach * math.pi)
        carrying = reach < 0.55
    if state == "SLIP":
        slip_tilt = 18 + frame * 6
        bob = 8 * scale
        arm_l = -34 * scale
        arm_r = 40 * scale
        step = 16 * scale
    if state == "FALL":
        fallen = True
        slip_tilt = 78
        bob = 46 * scale
        sad = frame > frames // 2
    if state == "RECOVER":
        recover_up = frame / max(frames - 1, 1)
        slip_tilt = 70 * (1 - recover_up)
        bob = 40 * scale * (1 - recover_up)
        fallen = recover_up < 0.35
    if state == "VICTORY":
        joy = True
        bob = abs(math.sin(phase * 2)) * 22 * scale
        arm_l = -36 * scale
        arm_r = -36 * scale
        sway = math.sin(phase * 2) * 12 * scale
    if state == "DEFEAT":
        sad = True
        bob = 16 * scale + math.sin(phase) * 3 * scale
        lean = 12
        arm_l = 26 * scale
        arm_r = 26 * scale
        squash = 0.92

    cx = W * 0.50 + sway * 0.15
    cy = H * 0.58 - bob
    if fallen:
        cy = H * 0.70

    # shadow
    sh_w = 70 * scale * (1.15 if fallen else 1.0)
    ellipse(
        d,
        [cx - sh_w, H * 0.86, cx + sh_w, H * 0.93],
        (40, 24, 16, 70),
    )

    def rot(px, py, ang, ox, oy):
        a = math.radians(ang)
        dx, dy = px - ox, py - oy
        return ox + dx * math.cos(a) - dy * math.sin(a), oy + dx * math.sin(a) + dy * math.cos(a)

    tilt = slip_tilt + lean

    # legs and boots
    hip_y = cy + 52 * scale * squash
    left_foot = (cx - 22 * scale + hip, hip_y + 46 * scale + step)
    right_foot = (cx + 26 * scale + hip, hip_y + 46 * scale - step)
    if fallen:
        left_foot = (cx - 50 * scale, cy + 28 * scale)
        right_foot = (cx + 54 * scale, cy + 22 * scale)
    for foot, side in ((left_foot, -1), (right_foot, 1)):
        fx, fy = rot(foot[0], foot[1], tilt * 0.4, cx, cy)
        # leg
        knee = ((cx + side * 16 * scale + hip), hip_y + 18 * scale)
        kx, ky = rot(knee[0], knee[1], tilt * 0.4, cx, cy)
        d.line([(cx + hip, hip_y), (kx, ky), (fx, fy)], fill=OUTLINE, width=7 * scale)
        d.line([(cx + hip, hip_y), (kx, ky), (fx, fy)], fill=CHEESE_DARK, width=4 * scale)
        # boot
        boot = [
            fx - 16 * scale,
            fy - 8 * scale,
            fx + 18 * scale,
            fy + 12 * scale,
        ]
        ellipse(d, boot, BOOT, OUTLINE, 3 * scale)
        d.rectangle([fx - 16 * scale, fy + 6 * scale, fx + 18 * scale, fy + 13 * scale], fill=SOLE)
        d.arc(boot, 200, 340, fill=BOOT_DARK, width=2 * scale)

    # body triangle (pizza slice)
    tip = (cx + 8 * scale, cy - 78 * scale * squash)
    left = (cx - 62 * scale, cy + 48 * scale * squash)
    right = (cx + 70 * scale, cy + 42 * scale * squash)
    tip = rot(*tip, tilt, cx, cy)
    left = rot(*left, tilt, cx, cy)
    right = rot(*right, tilt, cx, cy)
    body = [tip, right, left]
    poly(d, body, CHEESE, OUTLINE, 4 * scale)

    # crust along the wide base
    crust_pts = [
        left,
        right,
        rot(cx + 62 * scale, cy + 58 * scale * squash, tilt, cx, cy),
        rot(cx - 56 * scale, cy + 64 * scale * squash, tilt, cx, cy),
    ]
    poly(d, crust_pts, CRUST, OUTLINE, 3 * scale)
    # crust bumps
    for i, u in enumerate((0.18, 0.38, 0.58, 0.78)):
        bx = left[0] + (right[0] - left[0]) * u
        by = left[1] + (right[1] - left[1]) * u + 10 * scale
        ellipse(d, [bx - 10 * scale, by - 8 * scale, bx + 10 * scale, by + 10 * scale], CRUST_DARK)

    # sauce rim near tip
    sauce = [
        rot(cx + 6 * scale, cy - 62 * scale, tilt, cx, cy),
        rot(cx + 28 * scale, cy - 18 * scale, tilt, cx, cy),
        rot(cx - 18 * scale, cy - 16 * scale, tilt, cx, cy),
    ]
    poly(d, sauce, SAUCE)

    # cheese shine
    shine = [
        rot(cx - 8 * scale, cy - 20 * scale, tilt, cx, cy),
        rot(cx + 18 * scale, cy - 8 * scale, tilt, cx, cy),
        rot(cx - 4 * scale, cy + 16 * scale, tilt, cx, cy),
    ]
    poly(d, shine, (255, 236, 150, 90))

    # pepperoni
    for px, py, r in ((-18, 8, 11), (16, 14, 10), (2, 28, 9), (-6, -8, 8)):
        x, y = rot(cx + px * scale, cy + py * scale, tilt, cx, cy)
        ellipse(d, [x - r * scale, y - r * scale, x + r * scale, y + r * scale], PEPPERONI, PEPPERONI_DARK, 2 * scale)
        ellipse(d, [x - 3 * scale, y - 4 * scale, x + 1 * scale, y], (240, 120, 100, 180))

    # arms and gloves
    shoulder_l = rot(cx - 40 * scale, cy + 4 * scale, tilt, cx, cy)
    shoulder_r = rot(cx + 44 * scale, cy + 2 * scale, tilt, cx, cy)
    hand_l = rot(cx - 78 * scale, cy + 18 * scale + arm_l, tilt, cx, cy)
    hand_r = rot(cx + 86 * scale, cy + 16 * scale + arm_r, tilt, cx, cy)
    if carrying:
        hand_r = rot(cx + 28 * scale, cy - 36 * scale, tilt, cx, cy)
    if state == "PICK_UP":
        hand_l = rot(cx - 30 * scale, cy + 70 * scale, tilt, cx, cy)
        hand_r = rot(cx + 20 * scale, cy + 72 * scale, tilt, cx, cy)
    if joy:
        hand_l = rot(cx - 50 * scale, cy - 70 * scale + math.sin(phase) * 8 * scale, tilt, cx, cy)
        hand_r = rot(cx + 54 * scale, cy - 72 * scale - math.sin(phase) * 8 * scale, tilt, cx, cy)
    if sad:
        hand_l = rot(cx - 36 * scale, cy + 50 * scale, tilt, cx, cy)
        hand_r = rot(cx + 40 * scale, cy + 52 * scale, tilt, cx, cy)

    for shoulder, hand in ((shoulder_l, hand_l), (shoulder_r, hand_r)):
        d.line([shoulder, hand], fill=OUTLINE, width=8 * scale)
        d.line([shoulder, hand], fill=CHEESE_DARK, width=5 * scale)
        hx, hy = hand
        ellipse(d, [hx - 14 * scale, hy - 13 * scale, hx + 14 * scale, hy + 13 * scale], GLOVE, OUTLINE, 3 * scale)
        ellipse(d, [hx - 8 * scale, hy - 2 * scale, hx + 2 * scale, hy + 8 * scale], GLOVE_SHADE)

    # sack on shoulder
    if carrying and state != "PICK_UP":
        sx, sy = rot(cx + 18 * scale, cy - 48 * scale, tilt, cx, cy)
        sack = [
            (sx - 22 * scale, sy - 8 * scale),
            (sx + 26 * scale, sy - 10 * scale),
            (sx + 30 * scale, sy + 28 * scale),
            (sx - 26 * scale, sy + 30 * scale),
        ]
        poly(d, sack, SACK, OUTLINE, 3 * scale)
        d.line([(sx - 16 * scale, sy + 2 * scale), (sx + 18 * scale, sy)], fill=SACK_DARK, width=3 * scale)
        d.polygon(
            [(sx - 8 * scale, sy - 18 * scale), (sx + 10 * scale, sy - 18 * scale), (sx + 4 * scale, sy - 6 * scale), (sx - 4 * scale, sy - 6 * scale)],
            fill=SACK_LIGHT,
        )

    # face
    face_y = cy - 18 * scale
    eye_dx = 16 * scale
    eye_l = rot(cx - eye_dx, face_y, tilt, cx, cy)
    eye_r = rot(cx + eye_dx + 6 * scale, face_y - 2 * scale, tilt, cx, cy)
    blink = state in ("IDLE_DANCE", "WALK_DANCE", "CARRY_DANCE") and frame == frames - 1
    for ex, ey in (eye_l, eye_r):
        if fallen and sad:
            d.line([(ex - 10 * scale, ey - 6 * scale), (ex + 10 * scale, ey + 6 * scale)], fill=OUTLINE, width=3 * scale)
            d.line([(ex - 10 * scale, ey + 6 * scale), (ex + 10 * scale, ey - 6 * scale)], fill=OUTLINE, width=3 * scale)
        elif blink:
            d.arc([ex - 12 * scale, ey - 6 * scale, ex + 12 * scale, ey + 8 * scale], 200, 340, fill=OUTLINE, width=3 * scale)
        else:
            ellipse(d, [ex - 14 * scale, ey - 16 * scale, ex + 14 * scale, ey + 16 * scale], EYE_WHITE, OUTLINE, 3 * scale)
            look = 4 * scale if not sad else 0
            pupil_y = 3 * scale if sad else -1 * scale
            if joy:
                pupil_y = -3 * scale
            ellipse(d, [ex - 6 * scale + look, ey - 7 * scale + pupil_y, ex + 6 * scale + look, ey + 7 * scale + pupil_y], PUPIL)
            ellipse(d, [ex - 2 * scale + look, ey - 5 * scale + pupil_y, ex + 2 * scale + look, ey - 1 * scale + pupil_y], EYE_WHITE)

    # brows / blush / mouth
    mouth_c = rot(cx + 4 * scale, cy + 10 * scale, tilt, cx, cy)
    if joy:
        d.arc([mouth_c[0] - 16 * scale, mouth_c[1] - 8 * scale, mouth_c[0] + 16 * scale, mouth_c[1] + 16 * scale], 20, 160, fill=OUTLINE, width=3 * scale)
    elif sad:
        d.arc([mouth_c[0] - 14 * scale, mouth_c[1] + 2 * scale, mouth_c[0] + 14 * scale, mouth_c[1] + 18 * scale], 200, 340, fill=OUTLINE, width=3 * scale)
    elif state == "SLIP":
        ellipse(d, [mouth_c[0] - 8 * scale, mouth_c[1] - 6 * scale, mouth_c[0] + 8 * scale, mouth_c[1] + 10 * scale], (80, 30, 30, 255), OUTLINE, 2 * scale)
    else:
        d.arc([mouth_c[0] - 12 * scale, mouth_c[1] - 4 * scale, mouth_c[0] + 14 * scale, mouth_c[1] + 12 * scale], 20, 160, fill=OUTLINE, width=3 * scale)

    blush_l = rot(cx - 28 * scale, cy + 2 * scale, tilt, cx, cy)
    blush_r = rot(cx + 34 * scale, cy + 2 * scale, tilt, cx, cy)
    ellipse(d, [blush_l[0] - 8 * scale, blush_l[1] - 4 * scale, blush_l[0] + 8 * scale, blush_l[1] + 5 * scale], BLUSH)
    ellipse(d, [blush_r[0] - 8 * scale, blush_r[1] - 4 * scale, blush_r[0] + 8 * scale, blush_r[1] + 5 * scale], BLUSH)

    if state == "SLIP":
        # comic sweat drops
        for i, (dx, dy) in enumerate(((-50, -70), (60, -60), (10, -90))):
            sx = cx + dx * scale / 2
            sy = cy + dy * scale / 2 + frame * 3 * scale
            ellipse(d, [sx, sy, sx + 8 * scale, sy + 12 * scale], (140, 210, 230, 220), OUTLINE, 2 * scale)

    img = img.resize((256, 256), Image.Resampling.LANCZOS)
    return img


STATES = [
    ("IDLE_DANCE", 8, False),
    ("WALK_DANCE", 8, False),
    ("PICK_UP", 6, False),
    ("CARRY_DANCE", 8, True),
    ("SLIP", 6, False),
    ("FALL", 6, False),
    ("RECOVER", 6, False),
    ("UNLOAD", 6, True),
    ("VICTORY", 8, False),
    ("DEFEAT", 6, False),
]


def build_character_sheet() -> None:
    cols = 8
    rows = len(STATES)
    sheet = new_img(cols * 256, rows * 256)
    slip_carry = new_img(cols * 256, 256)
    fall_carry = new_img(cols * 256, 256)
    recover_carry = new_img(cols * 256, 256)
    for r, (state, frames, carrying) in enumerate(STATES):
        for f in range(frames):
            frame = draw_pizza_frame(state, f, frames, carrying=carrying)
            sheet.paste(frame, (f * 256, r * 256), frame)
        # leftover cells stay transparent
    for f in range(6):
        slip_carry.paste(draw_pizza_frame("SLIP", f, 6, carrying=True), (f * 256, 0))
        fall_carry.paste(draw_pizza_frame("FALL", f, 6, carrying=True), (f * 256, 0))
        recover_carry.paste(draw_pizza_frame("RECOVER", f, 6, carrying=False), (f * 256, 0))
    # bake carry variants into extra rows
    full = new_img(cols * 256, (rows + 3) * 256)
    full.paste(sheet, (0, 0))
    full.paste(slip_carry, (0, rows * 256))
    full.paste(fall_carry, (0, (rows + 1) * 256))
    full.paste(recover_carry, (0, (rows + 2) * 256))
    save(full, "characters", "pizza-sheet.png")
    save(draw_pizza_frame("IDLE_DANCE", 2, 8), "characters", "pizza-hero.png")
    save(draw_pizza_frame("VICTORY", 2, 8), "characters", "pizza-victory.png")
    save(draw_pizza_frame("DEFEAT", 3, 6), "characters", "pizza-defeat.png")
    save(draw_pizza_frame("SLIP", 3, 6, carrying=True), "animations", "slip-carry.png")


def brick_wall(draw: ImageDraw.ImageDraw, w: int, h: int, y0: int, y1: int) -> None:
    draw.rectangle([0, y0, w, y1], fill=BRICK)
    bh, bw = 28, 56
    row = 0
    y = y0
    while y < y1:
        offset = (bw // 2) if row % 2 else 0
        x = -offset
        while x < w:
            draw.rectangle([x + 2, y + 2, x + bw - 2, min(y + bh - 2, y1)], outline=BRICK_DARK, width=2)
            x += bw
        y += bh
        row += 1
    # mortar wash
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.rectangle([0, y0, w, y1], fill=(214, 186, 160, 28))
    return overlay


def build_warehouse() -> None:
    w, h = 1080, 980
    img = Image.new("RGBA", (w, h), (92, 58, 48, 255))
    d = ImageDraw.Draw(img)
    mortar = brick_wall(d, w, h, 0, 620)
    img = Image.alpha_composite(img, mortar)
    d = ImageDraw.Draw(img)

    # windows
    for x in (140, 470, 800):
        d.rounded_rectangle([x, 70, x + 150, 230], radius=12, fill=(120, 186, 210, 255), outline=OUTLINE, width=5)
        d.line([(x + 75, 70), (x + 75, 230)], fill=OUTLINE, width=4)
        d.line([(x, 150), (x + 150, 150)], fill=OUTLINE, width=4)
        d.polygon([(x + 10, 80), (x + 60, 80), (x + 20, 140)], fill=(220, 240, 250, 90))

    # hanging lamps
    for x in (300, 740):
        d.line([(x, 0), (x, 48)], fill=OUTLINE, width=4)
        d.polygon([(x - 28, 48), (x + 28, 48), (x + 18, 78), (x - 18, 78)], fill=(246, 210, 90, 255), outline=OUTLINE)
        glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.ellipse([x - 90, 60, x + 90, 220], fill=(255, 220, 120, 40))
        img = Image.alpha_composite(img, glow)
        d = ImageDraw.Draw(img)

    # back shelves
    for x in (40, 860):
        d.rectangle([x, 280, x + 170, 600], fill=WOOD_DARK, outline=OUTLINE, width=4)
        for yy in (340, 420, 500, 580):
            d.rectangle([x, yy, x + 170, yy + 12], fill=WOOD)
        # little boxes
        d.rounded_rectangle([x + 16, 292, x + 70, 336], radius=4, fill=(196, 92, 64, 255), outline=OUTLINE, width=3)
        d.rounded_rectangle([x + 84, 300, x + 150, 336], radius=4, fill=(92, 140, 176, 255), outline=OUTLINE, width=3)
        d.rounded_rectangle([x + 24, 372, x + 96, 416], radius=4, fill=(214, 176, 72, 255), outline=OUTLINE, width=3)

    # floor
    d.rectangle([0, 620, w, h], fill=FLOOR)
    for i, y in enumerate(range(640, h, 36)):
        d.line([(0, y), (w, y)], fill=FLOOR_LINE, width=2)
        shift = 40 if i % 2 else 0
        for x in range(-shift, w, 90):
            d.line([(x, y), (x, min(y + 36, h))], fill=FLOOR_LINE, width=2)
    # baseboard
    d.rectangle([0, 608, w, 628], fill=WOOD_DARK, outline=OUTLINE, width=3)

    # painted lane
    d.rectangle([0, 700, w, 712], fill=(214, 176, 72, 90))
    save(img, "backgrounds", "warehouse.png")

    # menu background portrait
    mw, mh = 1080, 1920
    menu = Image.new("RGBA", (mw, mh), (78, 42, 36, 255))
    md = ImageDraw.Draw(menu)
    md.rectangle([0, 0, mw, mh], fill=(92, 48, 42, 255))
    wall = brick_wall(md, mw, mh, 0, 1180)
    menu = Image.alpha_composite(menu, wall)
    md = ImageDraw.Draw(menu)
    md.rectangle([0, 1180, mw, mh], fill=FLOOR)
    for y in range(1200, mh, 40):
        md.line([(0, y), (mw, y)], fill=FLOOR_LINE, width=2)
    # spotlight
    glow = Image.new("RGBA", (mw, mh), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([180, 420, 900, 1500], fill=(255, 210, 120, 36))
    menu = Image.alpha_composite(menu, glow)
    # disco dots
    md = ImageDraw.Draw(menu)
    colors = [(232, 93, 76, 180), (246, 196, 74, 180), (86, 168, 196, 180), (120, 196, 120, 180)]
    for i in range(18):
        ang = i / 18 * math.tau
        x = 540 + math.cos(ang) * 380
        y = 280 + math.sin(ang) * 90
        c = colors[i % len(colors)]
        md.ellipse([x - 10, y - 10, x + 10, y + 10], fill=c)
    save(menu, "backgrounds", "menu.png")


def build_objects() -> None:
    # floor sack
    sack = new_img(160, 140)
    d = ImageDraw.Draw(sack)
    ellipse(d, [20, 100, 140, 128], (40, 24, 16, 60))
    poly(d, [(30, 36), (130, 32), (142, 108), (22, 112)], SACK, OUTLINE, 4)
    d.polygon([(58, 14), (104, 14), (96, 40), (66, 40)], fill=SACK_LIGHT, outline=OUTLINE)
    d.line([(40, 70), (120, 66)], fill=SACK_DARK, width=4)
    d.arc([48, 48, 112, 96], 20, 160, fill=SACK_DARK, width=3)
    save(sack, "objects", "sack.png")

    pile = new_img(280, 240)
    d = ImageDraw.Draw(pile)
    ellipse(d, [20, 190, 260, 228], (40, 24, 16, 70))
    positions = [(30, 110), (110, 118), (70, 50), (150, 58), (100, 8)]
    for i, (x, y) in enumerate(positions):
        poly(d, [(x, y + 20), (x + 90, y + 16), (x + 100, y + 86), (x - 6, y + 90)], SACK if i % 2 == 0 else SACK_DARK, OUTLINE, 4)
        d.polygon([(x + 28, y), (x + 68, y), (x + 60, y + 24), (x + 34, y + 24)], fill=SACK_LIGHT, outline=OUTLINE)
    save(pile, "objects", "sack-pile.png")

    puddle = new_img(220, 90)
    d = ImageDraw.Draw(puddle)
    d.ellipse([8, 18, 210, 78], fill=PUDDLE, outline=(46, 110, 140, 220), width=4)
    d.ellipse([40, 28, 110, 52], fill=PUDDLE_SHINE)
    d.ellipse([130, 40, 168, 58], fill=(220, 244, 250, 120))
    save(puddle, "objects", "puddle.png")

    crate = new_img(150, 150)
    d = ImageDraw.Draw(crate)
    ellipse(d, [16, 124, 136, 146], (40, 24, 16, 60))
    d.rounded_rectangle([16, 20, 134, 128], radius=8, fill=WOOD, outline=OUTLINE, width=5)
    d.line([(16, 74), (134, 74)], fill=WOOD_DARK, width=5)
    d.line([(75, 20), (75, 128)], fill=WOOD_DARK, width=5)
    d.line([(24, 28), (126, 120)], fill=(196, 150, 90, 255), width=4)
    d.line([(126, 28), (24, 120)], fill=(196, 150, 90, 255), width=4)
    save(crate, "objects", "crate.png")

    zone = new_img(260, 160)
    d = ImageDraw.Draw(zone)
    d.rounded_rectangle([8, 20, 252, 148], radius=16, fill=(72, 176, 96, 150), outline=GREEN_DARK, width=6)
    d.rounded_rectangle([28, 40, 232, 128], radius=12, outline=(220, 255, 220, 180), width=4)
    # arrow stamp
    d.polygon([(130, 52), (168, 88), (146, 88), (146, 116), (114, 116), (114, 88), (92, 88)], fill=(236, 255, 236, 220))
    save(zone, "objects", "delivery-zone.png")


def rounded_button(w, h, fill, label_pts=None) -> Image.Image:
    img = new_img(w, h)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6, 10, w - 6, h - 4], radius=36, fill=(40, 24, 16, 70))
    d.rounded_rectangle([4, 4, w - 8, h - 12], radius=36, fill=fill, outline=OUTLINE, width=6)
    d.rounded_rectangle([18, 14, w - 24, 40], radius=16, fill=(255, 255, 255, 50))
    if label_pts:
        d.polygon(label_pts, fill=CREAM, outline=OUTLINE)
    return img


def build_ui() -> None:
    left = rounded_button(280, 180, (232, 112, 72, 255))
    d = ImageDraw.Draw(left)
    d.polygon([(168, 40), (78, 84), (168, 128), (168, 104), (128, 84), (168, 64)], fill=CREAM, outline=OUTLINE)
    save(left, "ui", "arrow-left.png")

    right = rounded_button(280, 180, (72, 156, 196, 255))
    d = ImageDraw.Draw(right)
    d.polygon([(104, 40), (194, 84), (104, 128), (104, 104), (144, 84), (104, 64)], fill=CREAM, outline=OUTLINE)
    save(right, "ui", "arrow-right.png")

    def icon(draw_fn, name):
        img = new_img(96, 96)
        d = ImageDraw.Draw(img)
        d.ellipse([4, 4, 92, 92], fill=(255, 236, 190, 255), outline=OUTLINE, width=5)
        draw_fn(d)
        save(img, "ui", name)

    def timer(d):
        d.ellipse([24, 26, 72, 74], outline=OUTLINE, width=5)
        d.rectangle([42, 16, 54, 28], fill=OUTLINE)
        d.line([(48, 50), (48, 36)], fill=SAUCE, width=4)
        d.line([(48, 50), (60, 56)], fill=OUTLINE, width=4)

    def counter(d):
        d.rounded_rectangle([26, 30, 70, 72], radius=6, fill=SACK, outline=OUTLINE, width=4)
        d.polygon([(38, 22), (58, 22), (54, 34), (42, 34)], fill=SACK_LIGHT, outline=OUTLINE)

    def pause(d):
        d.rounded_rectangle([30, 26, 42, 70], radius=4, fill=OUTLINE)
        d.rounded_rectangle([54, 26, 66, 70], radius=4, fill=OUTLINE)

    def music(d):
        d.ellipse([28, 52, 48, 72], fill=OUTLINE)
        d.ellipse([52, 44, 72, 64], fill=OUTLINE)
        d.rectangle([44, 24, 50, 60], fill=OUTLINE)
        d.rectangle([68, 18, 74, 52], fill=OUTLINE)
        d.polygon([(50, 24), (74, 18), (74, 30), (50, 36)], fill=OUTLINE)

    def sfx(d):
        d.polygon([(28, 40), (42, 40), (58, 26), (58, 70), (42, 56), (28, 56)], fill=OUTLINE)
        d.arc([60, 32, 80, 64], 300, 60, fill=OUTLINE, width=4)

    icon(timer, "icon-timer.png")
    icon(counter, "icon-counter.png")
    icon(pause, "icon-pause.png")
    icon(music, "icon-music.png")
    icon(sfx, "icon-sfx.png")

    # logo plate
    logo = new_img(900, 280)
    d = ImageDraw.Draw(logo)
    d.rounded_rectangle([10, 20, 890, 260], radius=40, fill=(255, 214, 96, 255), outline=OUTLINE, width=8)
    d.rounded_rectangle([28, 38, 872, 242], radius=32, outline=(232, 140, 64, 255), width=5)
    save(logo, "ui", "logo-plate.png")


def write_wav(path: str, samples: list[float], rate: int = 22050) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        frames = bytearray()
        for s in samples:
            v = max(-1.0, min(1.0, s))
            frames += struct.pack("<h", int(v * 32767))
        wf.writeframes(frames)


def env(i, n, a=0.01, r=0.08):
    t = i / n
    attack = min(1.0, t / a) if a > 0 else 1.0
    release = min(1.0, (1.0 - t) / r) if r > 0 else 1.0
    return attack * release


def tone(freq, dur, rate=22050, vol=0.3, wave_kind="sine", a=0.01, r=0.08):
    n = int(dur * rate)
    out = []
    for i in range(n):
        t = i / rate
        if wave_kind == "square":
            s = 1.0 if math.sin(math.tau * freq * t) >= 0 else -1.0
        elif wave_kind == "tri":
            s = 2 * abs(2 * ((freq * t) % 1) - 1) - 1
        elif wave_kind == "noise":
            s = ((i * 1103515245 + 12345) % 32768) / 16384 - 1
        else:
            s = math.sin(math.tau * freq * t)
        out.append(s * vol * env(i, n, a, r))
    return out


def mix_at(buf, sound, start):
    for i, s in enumerate(sound):
        j = start + i
        if j >= len(buf):
            break
        buf[j] += s


def build_audio() -> None:
    rate = 22050
    audio = os.path.join(ASSETS, "audio")

    def save_sfx(name, samples):
        write_wav(os.path.join(audio, name), samples, rate)

    # pickup
    p = [0.0] * int(0.28 * rate)
    mix_at(p, tone(520, 0.08, vol=0.28, wave_kind="tri"), 0)
    mix_at(p, tone(780, 0.12, vol=0.26, wave_kind="tri"), int(0.07 * rate))
    save_sfx("pickup.wav", p)

    drop_pick = [0.0] * int(0.32 * rate)
    mix_at(drop_pick, tone(340, 0.1, vol=0.26, wave_kind="square", r=0.2), 0)
    mix_at(drop_pick, tone(510, 0.14, vol=0.24, wave_kind="tri"), int(0.1 * rate))
    save_sfx("pickup-drop.wav", drop_pick)

    delivery = [0.0] * int(0.4 * rate)
    mix_at(delivery, tone(392, 0.12, vol=0.25), 0)
    mix_at(delivery, tone(523, 0.12, vol=0.25), int(0.1 * rate))
    mix_at(delivery, tone(659, 0.18, vol=0.28), int(0.2 * rate))
    save_sfx("delivery.wav", delivery)

    slip = [0.0] * int(0.35 * rate)
    mix_at(slip, tone(180, 0.22, vol=0.22, wave_kind="tri", r=0.3), 0)
    # descending whistle
    n = int(0.28 * rate)
    whistle = []
    for i in range(n):
        f = 900 - 500 * (i / n)
        whistle.append(math.sin(math.tau * f * i / rate) * 0.18 * env(i, n, 0.02, 0.2))
    mix_at(slip, whistle, int(0.04 * rate))
    save_sfx("slip.wav", slip)

    fall = [0.0] * int(0.45 * rate)
    mix_at(fall, tone(90, 0.18, vol=0.4, wave_kind="noise", a=0.001, r=0.4), 0)
    mix_at(fall, tone(140, 0.2, vol=0.3, wave_kind="tri", r=0.4), int(0.02 * rate))
    mix_at(fall, tone(70, 0.25, vol=0.28, wave_kind="sine", r=0.5), int(0.08 * rate))
    save_sfx("fall.wav", fall)

    victory = [0.0] * int(1.1 * rate)
    for i, f in enumerate((523, 659, 784, 1046)):
        mix_at(victory, tone(f, 0.22, vol=0.26, wave_kind="tri"), int(i * 0.2 * rate))
    save_sfx("victory.wav", victory)

    defeat = [0.0] * int(0.9 * rate)
    for i, f in enumerate((392, 349, 311, 246)):
        mix_at(defeat, tone(f, 0.2, vol=0.24, wave_kind="sine"), int(i * 0.18 * rate))
    save_sfx("defeat.wav", defeat)

    click = tone(880, 0.06, vol=0.18, wave_kind="tri", a=0.005, r=0.4)
    save_sfx("click.wav", click)

    # funk / disco loop ~ 8 seconds
    bpm = 112
    beat = 60 / bpm
    bars = 8
    length = int(bars * 4 * beat * rate)
    music = [0.0] * length

    bass_notes = [82.4, 82.4, 98.0, 110.0, 82.4, 73.4, 98.0, 123.5]
    for bar in range(bars):
        for step in range(8):
            t0 = int((bar * 4 + step * 0.5) * beat * rate)
            freq = bass_notes[(bar + step // 2) % len(bass_notes)]
            mix_at(music, tone(freq, beat * 0.42, vol=0.22, wave_kind="tri", a=0.01, r=0.25), t0)
            # kick
            if step % 2 == 0:
                mix_at(music, tone(70, 0.12, vol=0.38, wave_kind="sine", a=0.001, r=0.7), t0)
            # snare
            if step % 4 == 2:
                mix_at(music, tone(180, 0.1, vol=0.16, wave_kind="noise", a=0.001, r=0.6), t0)
            # hat
            mix_at(music, tone(8000, 0.04, vol=0.05, wave_kind="noise", a=0.001, r=0.8), t0)

        # clav chord stabs
        chord = [329.6, 415.3, 493.9] if bar % 2 == 0 else [293.7, 370.0, 440.0]
        for stab in (0, 1.5, 2.5):
            t0 = int((bar * 4 + stab) * beat * rate)
            for f in chord:
                mix_at(music, tone(f, 0.12, vol=0.07, wave_kind="square", a=0.005, r=0.5), t0)

    # normalize
    peak = max(0.001, max(abs(s) for s in music))
    music = [s / peak * 0.72 for s in music]
    write_wav(os.path.join(audio, "music.wav"), music, rate)


def main() -> None:
    ensure_dirs()
    build_character_sheet()
    build_warehouse()
    build_objects()
    build_ui()
    build_audio()
    print("Generated assets in", ASSETS)


if __name__ == "__main__":
    main()
