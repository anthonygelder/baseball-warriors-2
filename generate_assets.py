#!/usr/bin/env python3
"""Baseball Warriors – pixel art asset generator.

Run once:  python3 generate_assets.py
Creates:
  assets/backgrounds/  – parallax stage layers
  assets/sprites_enemies/  – Pitcher, Batter, Catcher spritesheets
  assets/spritesheets/  – combined moose & samurai sheets
  assets/ui/  – coins, food, hit effects, Grand-Slam meter pieces
"""
from PIL import Image, ImageDraw
import os, math

BASE = os.path.dirname(os.path.abspath(__file__))

def d(rel): return os.path.join(BASE, rel)
def mkdir(p): os.makedirs(p, exist_ok=True)

for folder in ['assets/backgrounds', 'assets/sprites_enemies',
               'assets/spritesheets', 'assets/ui']:
    mkdir(d(folder))

# ───────────────────────── colour helpers ──────────────────────────────────

DARK   = (15, 8, 8, 255)
TRANS  = (0, 0, 0, 0)

def rgba(r,g,b,a=255): return (r,g,b,a)

def outline_draw(fn, *a, **kw):
    """Call a draw-function once in dark then once in its real colour."""
    real_col = kw.pop('fill')
    for ox, oy in [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,-1),(-1,1),(1,1)]:
        fn(*a, fill=DARK, ox=ox, oy=oy, **kw)
    fn(*a, fill=real_col, ox=0, oy=0, **kw)

# ────────────────────────── primitive wrappers ─────────────────────────────

def ellipse(draw, col, cx, cy, rx, ry, ox=0, oy=0):
    draw.ellipse([cx-rx+ox, cy-ry+oy, cx+rx+ox, cy+ry+oy], fill=col)

def rect(draw, col, x0, y0, x1, y1, ox=0, oy=0):
    draw.rectangle([x0+ox, y0+oy, x1+ox, y1+oy], fill=col)

def poly(draw, col, pts, ox=0, oy=0):
    draw.polygon([(x+ox, y+oy) for x,y in pts], fill=col)

def thick_line(draw, col, x0, y0, x1, y1, w=3, ox=0, oy=0):
    draw.line([x0+ox, y0+oy, x1+ox, y1+oy], fill=col, width=w)

# ──────────────────────── body-segment renderer ────────────────────────────

def draw_segment(draw, col_outer, col_inner, x0, y0, x1, y1, thick=6):
    """Draw a rounded limb from (x0,y0) to (x1,y1) with outline."""
    dx, dy = x1-x0, y1-y0
    length = max(1, math.hypot(dx, dy))
    nx, ny = -dy/length*(thick//2), dx/length*(thick//2)
    pts = [
        (x0+nx, y0+ny),(x1+nx, y1+ny),
        (x1-nx, y1-ny),(x0-nx, y0-ny)
    ]
    poly(draw, col_outer, [(p[0]+ox2, p[1]+oy2) for p in pts for ox2,oy2 in [(0,0)]][0:0] or pts)
    # outline then fill
    for ox, oy in [(-1,0),(1,0),(0,-1),(0,1)]:
        draw.polygon([(x+ox, y+oy) for x,y in pts], fill=col_outer)
    draw.polygon(pts, fill=col_inner)
    # end caps
    r = thick//2
    for cx, cy in [(x0,y0),(x1,y1)]:
        for ox, oy in [(-1,0),(1,0),(0,-1),(0,1)]:
            draw.ellipse([cx-r+ox-1, cy-r+oy-1, cx+r+ox+1, cy+r+oy+1], fill=col_outer)
        draw.ellipse([cx-r, cy-r, cx+r, cy+r], fill=col_inner)

def outlined_ellipse(draw, col_outer, col_inner, cx, cy, rx, ry):
    for ox, oy in [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,-1),(-1,1),(1,1)]:
        draw.ellipse([cx-rx+ox, cy-ry+oy, cx+rx+ox, cy+ry+oy], fill=col_outer)
    draw.ellipse([cx-rx, cy-ry, cx+rx, cy+ry], fill=col_inner)

def outlined_rect(draw, col_outer, col_inner, x0, y0, x1, y1):
    for ox, oy in [(-1,0),(1,0),(0,-1),(0,1)]:
        draw.rectangle([x0+ox, y0+oy, x1+ox, y1+oy], fill=col_outer)
    draw.rectangle([x0, y0, x1, y1], fill=col_inner)

# ═══════════════════════════════════════════════════════════════════════════
#  ENEMY  SPRITES
# ═══════════════════════════════════════════════════════════════════════════

FW, FH = 64, 96   # frame width / height

def new_frame():
    return Image.new('RGBA', (FW, FH), TRANS)

def save_sheet(frames, path, cols=None):
    n = len(frames)
    cols = cols or n
    rows = math.ceil(n / cols)
    sheet = Image.new('RGBA', (FW*cols, FH*rows), TRANS)
    for i, f in enumerate(frames):
        sheet.paste(f, ((i % cols)*FW, (i//cols)*FH), f)
    sheet.save(path)
    print(f'  saved {path}  ({cols}×{rows} frames)')

# ─── PITCHER (Fox) ─────────────────────────────────────────────────────────

FUR   = rgba(210,115,40)
FUR_D = rgba(155,78,22)
UNIF  = rgba(55, 55,68)
UNIF_L= rgba(80, 80,95)
CAP_R = rgba(185,32,32)
CAP_D = rgba(120,18,18)
WHT   = rgba(230,225,210)
BALL  = rgba(232,220,178)
SEAM  = rgba(190,50,50)
SHOE  = rgba(28,18,12)

def draw_pitcher(frame_idx):
    """frame_idx: 0-3 idle, 4-7 windup, 8-11 throw, 12-13 hurt, 14-15 death"""
    img = new_frame()
    d   = ImageDraw.Draw(img)
    cx  = 32   # horizontal centre

    # ── idle (frames 0-3) ──────────────────────────────────────────────────
    if frame_idx < 4:
        bob = [0, -1, 0, 1][frame_idx]  # breathing bob

        # Shoes
        outlined_ellipse(d, DARK, SHOE, 26,86+bob, 8,4)
        outlined_ellipse(d, DARK, SHOE, 40,87+bob, 8,4)
        # Back leg
        draw_segment(d, DARK, UNIF, 30,66+bob, 26,82+bob, 7)
        # Front leg
        draw_segment(d, DARK, UNIF, 36,66+bob, 40,82+bob, 7)
        # Body / torso
        outlined_rect(d, DARK, UNIF, 22,42+bob, 42,66+bob)
        # Belt
        outlined_rect(d, DARK, rgba(40,30,20), 22,61+bob, 42,65+bob)
        # Left arm (holding ball)
        draw_segment(d, DARK, FUR_D, 23,46+bob, 18,58+bob, 5)
        draw_segment(d, DARK, FUR,   18,58+bob, 14,66+bob, 5)
        # Ball in left hand
        outlined_ellipse(d, DARK, BALL, 12,68+bob, 5,5)
        draw_segment(d, DARK, SEAM,  10,66+bob, 14,72+bob, 1)
        # Right arm
        draw_segment(d, DARK, FUR_D, 41,46+bob, 48,56+bob, 5)
        draw_segment(d, DARK, FUR,   48,56+bob, 50,64+bob, 5)
        # Head
        outlined_ellipse(d, DARK, FUR, cx,28+bob, 12,13)
        # Snout / muzzle
        outlined_ellipse(d, DARK, rgba(230,155,80), cx+3,32+bob, 6,4)
        # Ear (pointed fox ear)
        poly(d, DARK,   [(22,20+bob),(18,10+bob),(26,18+bob)], 0, 0)
        poly(d, CAP_D,  [(22,20+bob),(19,12+bob),(26,18+bob)], 0, 0)
        poly(d, DARK,   [(38,18+bob),(42,8+bob), (34,17+bob)], 0, 0)
        poly(d, CAP_D,  [(38,18+bob),(41,10+bob),(34,17+bob)], 0, 0)
        # Cap
        outlined_rect(d, DARK, CAP_R, 20,23+bob, 44,28+bob)
        outlined_ellipse(d, DARK, CAP_D, cx,22+bob, 14,5)
        # Cap brim
        outlined_rect(d, DARK, CAP_D, 38,27+bob, 48,30+bob)
        # Eyes
        d.ellipse([26,26+bob, 30,30+bob], fill=WHT)
        d.ellipse([27,27+bob, 29,29+bob], fill=DARK)
        d.ellipse([35,25+bob, 38,29+bob], fill=WHT)
        d.ellipse([36,26+bob, 37,28+bob], fill=DARK)
        # Tail
        poly(d, DARK,  [(20,66+bob),(8,72+bob),(10,80+bob),(22,74+bob)], 0,0)
        poly(d, FUR_D, [(20,66+bob),(9,73+bob),(11,79+bob),(22,74+bob)], 0,0)
        poly(d, WHT,   [(9,73+bob),(10,79+bob),(13,77+bob)], 0, 0)

    # ── windup (frames 4-7) ────────────────────────────────────────────────
    elif frame_idx < 8:
        sub = frame_idx - 4
        arm_raise = [0, -8, -16, -20][sub]
        bob = 0

        outlined_ellipse(d, DARK, SHOE, 25,86, 8,4)
        outlined_ellipse(d, DARK, SHOE, 42,87, 8,4)
        draw_segment(d, DARK, UNIF, 30,66, 25,82, 7)
        draw_segment(d, DARK, UNIF, 37,66, 42,82, 7)
        outlined_rect(d, DARK, UNIF, 22,42, 44,66)
        outlined_rect(d, DARK, rgba(40,30,20), 22,61, 44,65)
        # Right arm raised (throwing arm)
        draw_segment(d, DARK, FUR_D, 43,46, 50,46+arm_raise, 5)
        draw_segment(d, DARK, FUR,   50,46+arm_raise, 54,38+arm_raise, 5)
        outlined_ellipse(d, DARK, BALL, 55,36+arm_raise, 5,5)
        # Left arm extended
        draw_segment(d, DARK, FUR_D, 23,46, 16,54, 5)
        draw_segment(d, DARK, FUR,   16,54, 12,62, 5)
        # Head
        outlined_ellipse(d, DARK, FUR, cx+2,28, 12,13)
        outlined_ellipse(d, DARK, rgba(230,155,80), cx+5,32, 6,4)
        poly(d, DARK,   [(24,20),(20,10),(28,18)], 0, 0)
        poly(d, CAP_D,  [(24,20),(21,12),(28,18)], 0, 0)
        poly(d, DARK,   [(40,18),(44,8),(36,17)], 0, 0)
        poly(d, CAP_D,  [(40,18),(43,10),(36,17)], 0, 0)
        outlined_rect(d, DARK, CAP_R, 22,23, 46,28)
        outlined_ellipse(d, DARK, CAP_D, cx+2,22, 14,5)
        outlined_rect(d, DARK, CAP_D, 40,27, 50,30)
        d.ellipse([27,26, 31,30], fill=WHT); d.ellipse([28,27, 30,29], fill=DARK)
        d.ellipse([36,25, 39,29], fill=WHT); d.ellipse([37,26, 38,28], fill=DARK)

    # ── throw (frames 8-11) ────────────────────────────────────────────────
    elif frame_idx < 12:
        sub = frame_idx - 8
        arm_fwd = [0, 10, 22, 28][sub]

        outlined_ellipse(d, DARK, SHOE, 22,87, 9,4)
        outlined_ellipse(d, DARK, SHOE, 44,86, 7,4)
        draw_segment(d, DARK, UNIF, 28,66, 22,82, 7)
        draw_segment(d, DARK, UNIF, 38,66, 44,82, 7)
        outlined_rect(d, DARK, UNIF, 20,42, 44,66)
        outlined_rect(d, DARK, rgba(40,30,20), 20,61, 44,65)
        # Throwing arm extends forward
        draw_segment(d, DARK, FUR_D, 43,46, 50+arm_fwd//3,42-arm_fwd//4, 5)
        draw_segment(d, DARK, FUR,   50+arm_fwd//3,42-arm_fwd//4, 56+arm_fwd//2,50+arm_fwd//3, 5)
        if sub < 2:  # ball still in hand
            outlined_ellipse(d, DARK, BALL, 57+arm_fwd//2,48+arm_fwd//3, 5,5)
        # Left arm balances
        draw_segment(d, DARK, FUR_D, 22,46, 14,50, 5)
        draw_segment(d, DARK, FUR,   14,50, 10,58, 5)
        # Head leans forward
        outlined_ellipse(d, DARK, FUR, cx+4,27, 12,13)
        outlined_ellipse(d, DARK, rgba(230,155,80), cx+7,31, 6,4)
        poly(d, DARK,   [(26,19),(22,9),(30,17)], 0, 0)
        poly(d, CAP_D,  [(26,19),(23,11),(30,17)], 0, 0)
        poly(d, DARK,   [(42,17),(46,7),(38,16)], 0, 0)
        poly(d, CAP_D,  [(42,17),(45,9),(38,16)], 0, 0)
        outlined_rect(d, DARK, CAP_R, 24,22, 48,27)
        outlined_ellipse(d, DARK, CAP_D, cx+4,21, 14,5)
        outlined_rect(d, DARK, CAP_D, 42,26, 52,29)
        d.ellipse([28,25, 32,29], fill=WHT); d.ellipse([29,26, 31,28], fill=DARK)
        d.ellipse([37,24, 40,28], fill=WHT); d.ellipse([38,25, 39,27], fill=DARK)

    # ── hurt (frames 12-13) ────────────────────────────────────────────────
    elif frame_idx < 14:
        bob = [0, 3][frame_idx - 12]
        outlined_ellipse(d, DARK, SHOE, 24,87+bob, 8,4)
        outlined_ellipse(d, DARK, SHOE, 42,86+bob, 8,4)
        draw_segment(d, DARK, UNIF, 28,66+bob, 24,82+bob, 7)
        draw_segment(d, DARK, UNIF, 38,66+bob, 42,82+bob, 7)
        outlined_rect(d, DARK, UNIF, 20,42+bob, 44,66+bob)
        draw_segment(d, DARK, FUR_D, 22,46+bob, 14,54+bob, 5)
        draw_segment(d, DARK, FUR,   14,54+bob, 10,60+bob, 5)
        draw_segment(d, DARK, FUR_D, 43,46+bob, 50,52+bob, 5)
        draw_segment(d, DARK, FUR,   50,52+bob, 52,60+bob, 5)
        # Head knocked back
        outlined_ellipse(d, DARK, FUR, cx-2,26+bob, 12,13)
        outlined_ellipse(d, DARK, rgba(230,155,80), cx+1,30+bob, 6,4)
        # Stars around head
        for angle in [0, 90, 180, 270]:
            sx = cx-2 + int(18*math.cos(math.radians(angle)))
            sy = 18+bob + int(18*math.sin(math.radians(angle)))
            d.ellipse([sx-2, sy-2, sx+2, sy+2], fill=rgba(255,220,0))
        outlined_rect(d, DARK, CAP_R, 20,21+bob, 44,26+bob)
        outlined_ellipse(d, DARK, CAP_D, cx-2,20+bob, 14,5)
        d.ellipse([25,24+bob, 29,28+bob], fill=WHT); d.ellipse([26,25+bob, 28,27+bob], fill=DARK)
        d.ellipse([35,23+bob, 38,27+bob], fill=WHT); d.ellipse([36,24+bob, 37,26+bob], fill=DARK)

    # ── death (frames 14-15) ───────────────────────────────────────────────
    else:
        sub = frame_idx - 14
        slump = [0, 20][sub]
        ang = [0, 30][sub]

        if sub == 0:
            outlined_ellipse(d, DARK, SHOE, 24,87, 8,4)
            outlined_ellipse(d, DARK, SHOE, 44,87, 8,4)
            draw_segment(d, DARK, UNIF, 28,66, 24,82, 7)
            draw_segment(d, DARK, UNIF, 38,66, 44,82, 7)
            outlined_rect(d, DARK, UNIF, 20,44, 44,66)
            draw_segment(d, DARK, FUR_D, 22,48, 12,60, 5)
            draw_segment(d, DARK, FUR_D, 43,48, 52,58, 5)
            outlined_ellipse(d, DARK, FUR, cx,26, 12,13)
            outlined_rect(d, DARK, CAP_R, 20,21, 44,26)
            outlined_ellipse(d, DARK, CAP_D, cx,20, 14,5)
            d.ellipse([25,24, 29,28], fill=WHT); d.ellipse([26,25, 28,27], fill=DARK)
            d.ellipse([35,23, 38,27], fill=WHT); d.ellipse([36,24, 37,26], fill=DARK)
            # X eyes (defeated)
            d.line([25,24, 29,28], fill=DARK, width=2); d.line([29,24, 25,28], fill=DARK, width=2)
            d.line([35,23, 39,27], fill=DARK, width=2); d.line([39,23, 35,27], fill=DARK, width=2)
        else:
            # Flat on ground
            outlined_ellipse(d, DARK, FUR, 20,78, 13,10)
            outlined_ellipse(d, DARK, rgba(230,155,80), 28,80, 6,4)
            outlined_rect(d, DARK, UNIF, 14,68, 52,80)
            outlined_rect(d, DARK, CAP_R, 8,74, 22,78)
            outlined_ellipse(d, DARK, SHOE, 50,82, 8,4)
            outlined_ellipse(d, DARK, SHOE, 52,76, 6,3)

    return img

pitcher_frames = [draw_pitcher(i) for i in range(16)]
save_sheet(pitcher_frames, d('assets/sprites_enemies/pitcher_sheet.png'), cols=8)

# ─── BATTER (Gorilla) ──────────────────────────────────────────────────────

GFUR  = rgba(40, 30, 22)
GFUR_D= rgba(25, 18, 12)
GFACE = rgba(80, 60, 40)
HELM  = rgba(185,32,32)
HELM_D= rgba(110,18,18)
BAT_W = rgba(185,125,60)
BAT_D = rgba(130, 85,38)
GUNI  = rgba(235,228,210)
GUNI_S= rgba(185, 32,32)  # red pinstripe

def draw_batter(frame_idx):
    img = new_frame()
    d   = ImageDraw.Draw(img)

    # ── idle (0-3) ─────────────────────────────────────────────────────────
    if frame_idx < 4:
        bob = [0,-1,0,1][frame_idx]
        # Bat resting on shoulder
        draw_segment(d, DARK, BAT_D, 46,44+bob, 52,82+bob, 5)
        draw_segment(d, DARK, BAT_W, 46,44+bob, 50,24+bob, 4)
        # Feet
        outlined_ellipse(d, DARK, SHOE, 25,87+bob, 10,5)
        outlined_ellipse(d, DARK, SHOE, 42,87+bob, 10,5)
        # Legs
        draw_segment(d, DARK, GUNI, 29,65+bob, 25,83+bob, 9)
        draw_segment(d, DARK, GUNI, 38,65+bob, 42,83+bob, 9)
        # Pinstripes on legs
        for sy in range(66+bob, 82+bob, 4):
            d.line([26,sy, 28,sy+1], fill=GUNI_S, width=1)
            d.line([39,sy, 41,sy+1], fill=GUNI_S, width=1)
        # Body
        outlined_rect(d, DARK, GUNI, 18,38+bob, 48,66+bob)
        # Pinstripes on body
        for sx in range(22, 46, 5):
            d.line([sx,39+bob, sx,65+bob], fill=GUNI_S, width=1)
        # Belt
        outlined_rect(d, DARK, rgba(40,30,20), 18,60+bob, 48,65+bob)
        # Arms (big gorilla arms)
        draw_segment(d, DARK, GFUR_D, 20,42+bob, 10,56+bob, 8)
        draw_segment(d, DARK, GFUR,   10,56+bob,  8,66+bob, 7)
        draw_segment(d, DARK, GFUR_D, 46,42+bob, 52,54+bob, 8)
        draw_segment(d, DARK, GFUR,   52,54+bob, 54,64+bob, 7)
        # Neck
        draw_segment(d, DARK, GFUR, 28,36+bob, 36,36+bob, 7)
        # Head
        outlined_ellipse(d, DARK, GFUR, 32,24+bob, 14,15)
        outlined_ellipse(d, DARK, GFACE, 34,28+bob, 8,8)
        # Helmet
        outlined_rect(d, DARK, HELM, 18,14+bob, 46,24+bob)
        outlined_ellipse(d, DARK, HELM, 32,14+bob, 14,8)
        outlined_ellipse(d, DARK, HELM_D, 32,22+bob, 14,4)
        # Helmet ear flap
        outlined_rect(d, DARK, HELM_D, 18,18+bob, 22,26+bob)
        # Eyes
        d.ellipse([24,23+bob, 28,27+bob], fill=WHT)
        d.ellipse([25,24+bob, 27,26+bob], fill=DARK)
        d.ellipse([33,22+bob, 37,26+bob], fill=WHT)
        d.ellipse([34,23+bob, 36,25+bob], fill=DARK)

    # ── walk (4-7) ─────────────────────────────────────────────────────────
    elif frame_idx < 8:
        sub = frame_idx - 4
        leg_swing = [8, 0, -8, 0][sub]
        bob = [0,-1,0,1][sub]
        draw_segment(d, DARK, BAT_D, 46,44+bob, 52,82+bob, 5)
        draw_segment(d, DARK, BAT_W, 46,44+bob, 50,24+bob, 4)
        outlined_ellipse(d, DARK, SHOE, 25+leg_swing//2, 87+bob, 10,5)
        outlined_ellipse(d, DARK, SHOE, 42-leg_swing//2, 87+bob, 10,5)
        draw_segment(d, DARK, GUNI, 29,65+bob, 25+leg_swing,83+bob, 9)
        draw_segment(d, DARK, GUNI, 38,65+bob, 42-leg_swing,83+bob, 9)
        outlined_rect(d, DARK, GUNI, 18,38+bob, 48,66+bob)
        for sx in range(22, 46, 5):
            d.line([sx,39+bob, sx,65+bob], fill=GUNI_S, width=1)
        outlined_rect(d, DARK, rgba(40,30,20), 18,60+bob, 48,65+bob)
        draw_segment(d, DARK, GFUR_D, 20,42+bob, 10+leg_swing//2,56+bob, 8)
        draw_segment(d, DARK, GFUR,   10+leg_swing//2,56+bob, 8,66+bob, 7)
        draw_segment(d, DARK, GFUR_D, 46,42+bob, 52-leg_swing//2,54+bob, 8)
        draw_segment(d, DARK, GFUR,   52-leg_swing//2,54+bob, 54,64+bob, 7)
        draw_segment(d, DARK, GFUR, 28,36+bob, 36,36+bob, 7)
        outlined_ellipse(d, DARK, GFUR, 32,24+bob, 14,15)
        outlined_ellipse(d, DARK, GFACE, 34,28+bob, 8,8)
        outlined_rect(d, DARK, HELM, 18,14+bob, 46,24+bob)
        outlined_ellipse(d, DARK, HELM, 32,14+bob, 14,8)
        outlined_ellipse(d, DARK, HELM_D, 32,22+bob, 14,4)
        outlined_rect(d, DARK, HELM_D, 18,18+bob, 22,26+bob)
        d.ellipse([24,23+bob, 28,27+bob], fill=WHT); d.ellipse([25,24+bob, 27,26+bob], fill=DARK)
        d.ellipse([33,22+bob, 37,26+bob], fill=WHT); d.ellipse([34,23+bob, 36,25+bob], fill=DARK)

    # ── swing (8-12) ───────────────────────────────────────────────────────
    elif frame_idx < 13:
        sub = frame_idx - 8
        # bat goes from resting → full swing arc
        bat_angles = [(-30, 44, 24), (-50, 42, 20), (-80, 38, 16), (-110, 46, 60), (-130, 50, 70)]
        bat_x1, bat_cy1, bat_cy2 = bat_angles[sub]
        bat_rad = math.radians(bat_angles[sub][0])
        bx2 = int(32 + 28*math.cos(bat_rad))
        by2 = int(48 + 28*math.sin(bat_rad))
        draw_segment(d, DARK, BAT_D, 32,48, bx2,by2, 5)
        draw_segment(d, DARK, BAT_W, 32,48, int(32+4*math.cos(bat_rad+math.pi/2)),
                     int(48+4*math.sin(bat_rad+math.pi/2)), 4)
        outlined_ellipse(d, DARK, SHOE, 22,87, 10,5)
        outlined_ellipse(d, DARK, SHOE, 44,87, 10,5)
        draw_segment(d, DARK, GUNI, 28,65, 22,83, 9)
        draw_segment(d, DARK, GUNI, 38,65, 44,83, 9)
        outlined_rect(d, DARK, GUNI, 18,38, 48,66)
        for sx in range(22, 46, 5):
            d.line([sx,39, sx,65], fill=GUNI_S, width=1)
        outlined_rect(d, DARK, rgba(40,30,20), 18,60, 48,65)
        # Both arms on bat
        draw_segment(d, DARK, GFUR_D, 20,44, 28,50, 8)
        draw_segment(d, DARK, GFUR,   28,50, 32,48, 7)
        draw_segment(d, DARK, GFUR_D, 46,42, 40,46, 8)
        draw_segment(d, DARK, GFUR,   40,46, 32,48, 7)
        draw_segment(d, DARK, GFUR, 28,36, 36,36, 7)
        outlined_ellipse(d, DARK, GFUR, 32,24, 14,15)
        outlined_ellipse(d, DARK, GFACE, 34,28, 8,8)
        outlined_rect(d, DARK, HELM, 18,14, 46,24)
        outlined_ellipse(d, DARK, HELM, 32,14, 14,8)
        outlined_ellipse(d, DARK, HELM_D, 32,22, 14,4)
        outlined_rect(d, DARK, HELM_D, 18,18, 22,26)
        d.ellipse([24,23, 28,27], fill=WHT); d.ellipse([25,24, 27,26], fill=DARK)
        d.ellipse([33,22, 37,26], fill=WHT); d.ellipse([34,23, 36,25], fill=DARK)
        # Effort lines when swinging hard
        if sub >= 2:
            for i in range(3):
                sx = bx2 + i*4 + 5
                sy = by2 - i*2
                d.line([sx, sy-4, sx+6, sy+2], fill=rgba(255,200,50,180), width=1)

    # ── hurt (13-14) ───────────────────────────────────────────────────────
    elif frame_idx < 15:
        sub = frame_idx - 13
        bob = [0,4][sub]
        outlined_ellipse(d, DARK, SHOE, 22,87+bob, 10,5)
        outlined_ellipse(d, DARK, SHOE, 44,87+bob, 10,5)
        draw_segment(d, DARK, GUNI, 27,65+bob, 22,83+bob, 9)
        draw_segment(d, DARK, GUNI, 40,65+bob, 44,83+bob, 9)
        outlined_rect(d, DARK, GUNI, 17,38+bob, 48,66+bob)
        outlined_rect(d, DARK, rgba(40,30,20), 17,60+bob, 48,65+bob)
        draw_segment(d, DARK, GFUR_D, 19,44+bob, 10,56+bob, 8)
        draw_segment(d, DARK, GFUR_D, 46,44+bob, 54,52+bob, 8)
        draw_segment(d, DARK, GFUR, 28,36+bob, 36,36+bob, 7)
        outlined_ellipse(d, DARK, GFUR, 30,24+bob, 14,15)
        outlined_ellipse(d, DARK, GFACE, 32,28+bob, 8,8)
        outlined_rect(d, DARK, HELM, 16,14+bob, 44,24+bob)
        outlined_ellipse(d, DARK, HELM, 30,14+bob, 14,8)
        outlined_ellipse(d, DARK, HELM_D, 30,22+bob, 14,4)
        outlined_rect(d, DARK, HELM_D, 16,18+bob, 20,26+bob)
        # Stars
        for angle in [45, 135, 225, 315]:
            sx = 30 + int(16*math.cos(math.radians(angle)))
            sy = 14+bob + int(10*math.sin(math.radians(angle)))
            d.ellipse([sx-2, sy-2, sx+2, sy+2], fill=rgba(255,220,0))
        d.ellipse([22,23+bob, 26,27+bob], fill=WHT); d.line([22,23+bob,26,27+bob], fill=DARK, width=2); d.line([26,23+bob,22,27+bob], fill=DARK, width=2)
        d.ellipse([31,22+bob, 35,26+bob], fill=WHT); d.line([31,22+bob,35,26+bob], fill=DARK, width=2); d.line([35,22+bob,31,26+bob], fill=DARK, width=2)

    # ── death (15) ─────────────────────────────────────────────────────────
    else:
        outlined_ellipse(d, DARK, GFUR, 22,80, 15,10)
        outlined_ellipse(d, DARK, GFACE, 30,82, 8,6)
        outlined_rect(d, DARK, GUNI, 14,70, 56,82)
        for sx in range(18, 54, 5):
            d.line([sx,71, sx,81], fill=GUNI_S, width=1)
        outlined_rect(d, DARK, HELM, 8,75, 22,80)
        outlined_ellipse(d, DARK, SHOE, 54,84, 8,4)
        draw_segment(d, DARK, BAT_D, 30,82, 58,90, 5)

    return img

batter_frames = [draw_batter(i) for i in range(16)]
save_sheet(batter_frames, d('assets/sprites_enemies/batter_sheet.png'), cols=8)

# ─── CATCHER (Bear) ────────────────────────────────────────────────────────

BFUR  = rgba(130,100,72)
BFUR_D= rgba(88, 64,42)
ARMOR = rgba(50, 60,80)
ARMOR_L=rgba(70, 85,110)
MASK  = rgba(40, 40,40)
MASK_B= rgba(90, 90,90)
MITT  = rgba(160, 88,38)
MITT_D= rgba(108, 58,22)

def draw_catcher(frame_idx):
    img = new_frame()
    d   = ImageDraw.Draw(img)

    # ── idle (0-3) ─────────────────────────────────────────────────────────
    if frame_idx < 4:
        bob = [0,-1,0,1][frame_idx]
        # Feet (big catcher squats)
        outlined_ellipse(d, DARK, SHOE, 22,87+bob, 11,5)
        outlined_ellipse(d, DARK, SHOE, 44,87+bob, 11,5)
        # Legs
        draw_segment(d, DARK, ARMOR, 28,65+bob, 22,83+bob, 10)
        draw_segment(d, DARK, ARMOR, 38,65+bob, 44,83+bob, 10)
        # Body / chest protector
        outlined_rect(d, DARK, ARMOR, 16,36+bob, 50,66+bob)
        # Chest protector details
        outlined_rect(d, DARK, ARMOR_L, 20,40+bob, 46,55+bob)
        d.line([20,48+bob, 46,48+bob], fill=DARK, width=1)
        # Belt
        outlined_rect(d, DARK, rgba(30,25,18), 16,60+bob, 50,65+bob)
        # Left arm with mitt
        draw_segment(d, DARK, ARMOR, 18,42+bob, 10,54+bob, 8)
        draw_segment(d, DARK, BFUR,  10,54+bob,  6,64+bob, 7)
        # Mitt
        outlined_ellipse(d, DARK, MITT_D, 5,66+bob, 10,9)
        outlined_ellipse(d, DARK, MITT,   4,64+bob,  9,8)
        d.ellipse([2,62+bob, 8,68+bob], fill=MITT_D)
        # Right arm
        draw_segment(d, DARK, ARMOR, 48,42+bob, 56,52+bob, 8)
        draw_segment(d, DARK, BFUR,  56,52+bob, 58,62+bob, 7)
        # Head
        outlined_ellipse(d, DARK, BFUR, 33,26+bob, 15,16)
        # Bear snout
        outlined_ellipse(d, DARK, rgba(160,125,88), 35,32+bob, 7,5)
        d.ellipse([32,30+bob, 35,33+bob], fill=DARK)
        d.ellipse([37,30+bob, 40,33+bob], fill=DARK)
        # Bear ears
        outlined_ellipse(d, DARK, BFUR_D, 20,14+bob, 6,6)
        outlined_ellipse(d, DARK, BFUR,   20,14+bob, 4,4)
        outlined_ellipse(d, DARK, BFUR_D, 46,14+bob, 6,6)
        outlined_ellipse(d, DARK, BFUR,   46,14+bob, 4,4)
        # Catcher mask
        outlined_rect(d, DARK, MASK, 18,16+bob, 48,36+bob)
        for y in range(18+bob, 36+bob, 4):
            d.line([18,y, 48,y], fill=MASK_B, width=1)
        for x in range(20, 48, 4):
            d.line([x,16+bob, x,36+bob], fill=MASK_B, width=1)
        # Eyes behind mask (slight glow)
        d.ellipse([24,22+bob, 30,28+bob], fill=rgba(0,200,200,100))
        d.ellipse([37,22+bob, 43,28+bob], fill=rgba(0,200,200,100))

    # ── advance (4-7) ──────────────────────────────────────────────────────
    elif frame_idx < 8:
        sub = frame_idx - 4
        step = [0, 6, 0, -6][sub]
        bob  = [0,-1,0,1][sub]
        outlined_ellipse(d, DARK, SHOE, 22+step//2,87+bob, 11,5)
        outlined_ellipse(d, DARK, SHOE, 44-step//2,87+bob, 11,5)
        draw_segment(d, DARK, ARMOR, 28,65+bob, 22+step,83+bob, 10)
        draw_segment(d, DARK, ARMOR, 38,65+bob, 44-step,83+bob, 10)
        outlined_rect(d, DARK, ARMOR, 16,36+bob, 50,66+bob)
        outlined_rect(d, DARK, ARMOR_L, 20,40+bob, 46,55+bob)
        outlined_rect(d, DARK, rgba(30,25,18), 16,60+bob, 50,65+bob)
        draw_segment(d, DARK, ARMOR, 18,42+bob, 10-step//3,54+bob, 8)
        draw_segment(d, DARK, BFUR,  10-step//3,54+bob, 6,64+bob, 7)
        outlined_ellipse(d, DARK, MITT_D, 5,66+bob, 10,9)
        outlined_ellipse(d, DARK, MITT,   4,64+bob, 9,8)
        draw_segment(d, DARK, ARMOR, 48,42+bob, 56+step//3,52+bob, 8)
        draw_segment(d, DARK, BFUR,  56+step//3,52+bob, 58,62+bob, 7)
        outlined_ellipse(d, DARK, BFUR, 33,26+bob, 15,16)
        outlined_ellipse(d, DARK, rgba(160,125,88), 35,32+bob, 7,5)
        outlined_ellipse(d, DARK, BFUR_D, 20,14+bob, 6,6)
        outlined_ellipse(d, DARK, BFUR_D, 46,14+bob, 6,6)
        outlined_rect(d, DARK, MASK, 18,16+bob, 48,36+bob)
        for y in range(18+bob, 36+bob, 4):
            d.line([18,y, 48,y], fill=MASK_B, width=1)

    # ── block (8-9) ────────────────────────────────────────────────────────
    elif frame_idx < 10:
        bob = 0
        outlined_ellipse(d, DARK, SHOE, 20,87, 11,5)
        outlined_ellipse(d, DARK, SHOE, 46,87, 11,5)
        draw_segment(d, DARK, ARMOR, 26,65, 20,83, 10)
        draw_segment(d, DARK, ARMOR, 40,65, 46,83, 10)
        outlined_rect(d, DARK, ARMOR, 14,36, 52,66)
        outlined_rect(d, DARK, ARMOR_L, 18,40, 48,55)
        outlined_rect(d, DARK, rgba(30,25,18), 14,60, 52,65)
        # Mitt raised to block
        draw_segment(d, DARK, ARMOR, 16,42, 8,34, 8)
        draw_segment(d, DARK, BFUR,  8,34, 4,24, 7)
        outlined_ellipse(d, DARK, MITT_D, 3,20, 12,11)
        outlined_ellipse(d, DARK, MITT,   2,18, 11,10)
        draw_segment(d, DARK, ARMOR, 50,42, 58,50, 8)
        draw_segment(d, DARK, BFUR,  58,50, 60,60, 7)
        outlined_ellipse(d, DARK, BFUR, 33,26, 15,16)
        outlined_ellipse(d, DARK, rgba(160,125,88), 35,32, 7,5)
        outlined_ellipse(d, DARK, BFUR_D, 20,14, 6,6)
        outlined_ellipse(d, DARK, BFUR_D, 46,14, 6,6)
        outlined_rect(d, DARK, MASK, 18,16, 48,36)
        for y in range(18, 36, 4): d.line([18,y, 48,y], fill=MASK_B, width=1)

    # ── hurt (10-11) ───────────────────────────────────────────────────────
    elif frame_idx < 12:
        bob = [0,5][frame_idx-10]
        outlined_ellipse(d, DARK, SHOE, 22,87+bob, 11,5)
        outlined_ellipse(d, DARK, SHOE, 44,87+bob, 11,5)
        draw_segment(d, DARK, ARMOR, 27,65+bob, 22,83+bob, 10)
        draw_segment(d, DARK, ARMOR, 39,65+bob, 44,83+bob, 10)
        outlined_rect(d, DARK, ARMOR, 15,36+bob, 51,66+bob)
        outlined_rect(d, DARK, rgba(30,25,18), 15,60+bob, 51,65+bob)
        draw_segment(d, DARK, ARMOR, 17,44+bob, 8,56+bob, 8)
        draw_segment(d, DARK, ARMOR, 49,44+bob, 56,52+bob, 8)
        outlined_ellipse(d, DARK, BFUR, 31,26+bob, 15,16)
        outlined_ellipse(d, DARK, rgba(160,125,88), 33,32+bob, 7,5)
        outlined_rect(d, DARK, MASK, 16,16+bob, 46,36+bob)
        for y in range(18+bob, 36+bob, 4): d.line([16,y, 46,y], fill=MASK_B, width=1)
        for angle in [0,90,180,270]:
            sx = 31 + int(18*math.cos(math.radians(angle)))
            sy = 18+bob + int(14*math.sin(math.radians(angle)))
            d.ellipse([sx-2,sy-2,sx+2,sy+2], fill=rgba(255,220,0))

    # ── death (12) ─────────────────────────────────────────────────────────
    else:
        outlined_ellipse(d, DARK, BFUR, 28,80, 16,11)
        outlined_ellipse(d, DARK, rgba(160,125,88), 36,82, 7,5)
        outlined_rect(d, DARK, ARMOR, 14,70, 58,82)
        outlined_rect(d, DARK, ARMOR_L, 18,72, 50,78)
        outlined_rect(d, DARK, MASK, 16,74, 38,80)
        outlined_ellipse(d, DARK, MITT_D, 5,72, 10,7)
        outlined_ellipse(d, DARK, SHOE, 56,84, 10,5)

    return img

catcher_frames = [draw_catcher(i) for i in range(13)]
save_sheet(catcher_frames, d('assets/sprites_enemies/catcher_sheet.png'), cols=7)

# ═══════════════════════════════════════════════════════════════════════════
#  BACKGROUNDS – Stage 1: Riverside Loading Docks (Dusk)
# ═══════════════════════════════════════════════════════════════════════════

def make_bg_sky():
    """Dusk sky – static, 960×540."""
    W, H = 960, 540
    img = Image.new('RGBA', (W, H), (0,0,0,255))
    d   = ImageDraw.Draw(img)
    # Gradient sky
    for y in range(H):
        t = y / H
        r = int(30  + (210-30)*t*0.6)
        g = int(20  + (100-20)*t*0.5)
        b = int(60  + (60-60)*t)
        d.line([(0,y),(W,y)], fill=(r,g,b,255))
    # Horizon glow (orange band)
    for y in range(340, 420):
        t = 1 - abs(y-380)/40
        t = max(0, t)
        d.line([(0,y),(W,y)], fill=(int(220*t), int(110*t), int(20*t), int(180*t)))
    # Clouds
    cloud_positions = [(100,80),(300,50),(550,100),(750,60),(900,80)]
    for cx, cy in cloud_positions:
        for ox, oy, rx, ry in [(-20,0,40,16),(0,-8,50,14),(20,0,35,12)]:
            d.ellipse([cx+ox-rx, cy+oy-ry, cx+ox+rx, cy+oy+ry],
                      fill=(60,50,80,200))
    # Distant crane silhouette
    d.rectangle([840,260, 848,400], fill=(20,18,24,255))
    d.rectangle([780,263, 848,270], fill=(20,18,24,255))
    d.line([(848,262),(880,360)], fill=(20,18,24,255), width=3)
    return img

def make_bg_buildings():
    """Warehouse silhouettes – 1920×540 (scrolls at 0.3× camera)."""
    W, H = 1920, 540
    img = Image.new('RGBA', (W, H), (0,0,0,0))
    d   = ImageDraw.Draw(img)

    buildings = [
        # x, y_top, width, height, window_rows, window_cols
        (0,   200, 280, 340, 4, 6),
        (240, 160, 320, 380, 5, 7),
        (520, 220, 240, 320, 3, 5),
        (720, 150, 360, 390, 6, 8),
        (1040,190, 280, 350, 4, 6),
        (1280,170, 320, 370, 5, 7),
        (1560,210, 240, 330, 3, 5),
        (1760,155, 260, 385, 5, 6),
    ]
    for bx, by, bw, bh, wrows, wcols in buildings:
        # Building body
        col = rgba(28, 25, 32)
        col_roof = rgba(22, 20, 26)
        d.rectangle([bx, by, bx+bw, by+bh], fill=col)
        d.rectangle([bx, by, bx+bw, by+12], fill=col_roof)
        # Water tower on some buildings
        if bw > 300:
            tx = bx + bw//2
            d.rectangle([tx-8, by-40, tx+8, by], fill=rgba(35,30,38))
            d.ellipse([tx-18, by-50, tx+18, by-30], fill=rgba(40,34,42))
        # Windows
        win_start_x = bx + 20
        win_start_y = by + 30
        wgap_x = (bw - 40) // wcols
        wgap_y = (bh - 60) // wrows
        for wr in range(wrows):
            for wc in range(wcols):
                wx = win_start_x + wc * wgap_x
                wy = win_start_y + wr * wgap_y
                # Occasional lit window (warm yellow/orange)
                lit = (bx + wx + wy) % 7 < 3
                win_col = rgba(200,160,60,220) if lit else rgba(20,18,25,200)
                d.rectangle([wx, wy, wx+14, wy+20], fill=win_col)
                if lit:
                    d.rectangle([wx+1, wy+1, wx+13, wy+19], fill=rgba(220,180,80,180))
        # Ground shadow
        d.rectangle([bx, by+bh-4, bx+bw, by+bh], fill=rgba(10,8,12,255))
    return img

def make_bg_docks():
    """Dock midground – 2880×300 (bottom 300px, scrolls at 0.6× camera)."""
    W, H = 2880, 300
    img = Image.new('RGBA', (W, H), (0,0,0,0))
    d   = ImageDraw.Draw(img)

    # Ground base (dock surface)
    d.rectangle([0, 100, W, H], fill=rgba(55,42,30))
    # Horizontal plank lines
    for y in range(104, H, 8):
        d.line([(0,y),(W,y)], fill=rgba(38,28,18,200), width=1)
    # Plank colour variation
    for px in range(0, W, 40):
        col = rgba(60+((px//40)%3)*5, 45+((px//40)%4)*3, 30+((px//40)%2)*3)
        d.rectangle([px, 100, px+38, H], fill=col)
        d.line([(px+38,100),(px+38,H)], fill=rgba(30,20,12,180), width=1)

    # Shipping containers (stacked)
    container_colors = [
        rgba(180,50,40), rgba(50,100,165), rgba(50,140,70),
        rgba(200,150,40), rgba(100,60,160)
    ]
    for i in range(12):
        cx = 80 + i * 240
        col = container_colors[i % len(container_colors)]
        col_d = tuple(max(0,c-50) if j < 3 else c for j,c in enumerate(col))
        # Stack of 1-2 containers
        for stack in range(1 + (i%3 == 0)):
            cy = 20 - stack * 65
            d.rectangle([cx, cy, cx+120, cy+60], fill=col)
            d.rectangle([cx, cy, cx+120, cy+8], fill=col_d)
            d.line([(cx+60, cy),(cx+60, cy+60)], fill=col_d, width=2)
            d.rectangle([cx, cy+22, cx+120, cy+38], fill=col_d)
            # Corner fittings
            for fx, fy in [(cx,cy),(cx+118,cy),(cx,cy+58),(cx+118,cy+58)]:
                d.rectangle([fx, fy, fx+4, fy+4], fill=rgba(60,60,60))

    # Oil drums / barrels
    barrel_col   = rgba(60,60,72)
    barrel_band  = rgba(80,80,96)
    for i in range(18):
        bx = 40 + i * 160
        by = 55
        d.ellipse([bx, by, bx+24, by+48], fill=barrel_col)
        for band_y in [by+10, by+30]:
            d.ellipse([bx+2, band_y, bx+22, band_y+6], fill=barrel_band)
        d.ellipse([bx+2, by+2, bx+22, by+14], fill=rgba(75,75,88))  # top highlight

    # Dock edge / bollards
    for bx in range(0, W, 120):
        # Bollard
        d.rectangle([bx, 88, bx+12, 106], fill=rgba(70,68,62))
        d.ellipse([bx-2, 84, bx+14, 94], fill=rgba(85,82,74))
        # Rope
        if bx + 120 < W:
            d.line([(bx+6,91),(bx+126,91)], fill=rgba(160,130,80,180), width=2)

    return img

def make_floor():
    """Concrete/dock floor tile – 960×120."""
    W, H = 960, 120
    img = Image.new('RGBA', (W, H), (0,0,0,255))
    d   = ImageDraw.Draw(img)
    # Base concrete
    d.rectangle([0,0,W,H], fill=rgba(65,55,42))
    # Horizontal plank lines
    for y in range(4, H, 10):
        d.line([(0,y),(W,y)], fill=rgba(45,35,24), width=1)
    # Vertical plank dividers
    for x in range(0, W, 48):
        d.line([(x,0),(x,H)], fill=rgba(42,32,20), width=1)
    # Top edge shadow
    d.rectangle([0,0,W,6], fill=rgba(35,28,18))
    return img

print("Generating backgrounds...")
make_bg_sky().save(d('assets/backgrounds/stage1_sky.png')); print('  saved stage1_sky.png')
make_bg_buildings().save(d('assets/backgrounds/stage1_buildings.png')); print('  saved stage1_buildings.png')
make_bg_docks().save(d('assets/backgrounds/stage1_docks.png')); print('  saved stage1_docks.png')
make_floor().save(d('assets/backgrounds/stage1_floor.png')); print('  saved stage1_floor.png')

# ═══════════════════════════════════════════════════════════════════════════
#  UI  ELEMENTS
# ═══════════════════════════════════════════════════════════════════════════

def make_coin():
    img = Image.new('RGBA', (16,16), TRANS)
    d   = ImageDraw.Draw(img)
    for ox, oy in [(-1,0),(1,0),(0,-1),(0,1)]:
        d.ellipse([1+ox,1+oy, 14+ox,14+oy], fill=rgba(130,90,0))
    d.ellipse([1,1,14,14], fill=rgba(220,175,30))
    d.ellipse([3,3,12,12], fill=rgba(240,200,50))
    d.text((5,4),'$', fill=rgba(160,110,10))
    return img

def make_health_food():
    """Hot dog."""
    img = Image.new('RGBA', (24,24), TRANS)
    d   = ImageDraw.Draw(img)
    # Bun
    for ox,oy in [(-1,0),(1,0),(0,-1),(0,1)]:
        d.ellipse([2+ox,8+oy,21+ox,18+oy], fill=DARK)
    d.ellipse([2,8,21,18], fill=rgba(200,140,60))
    # Sausage
    for ox,oy in [(-1,0),(1,0),(0,-1),(0,1)]:
        d.ellipse([1+ox,10+oy,22+ox,16+oy], fill=DARK)
    d.ellipse([1,10,22,16], fill=rgba(180,70,50))
    # Mustard
    for x in range(5, 19, 3):
        d.ellipse([x, 11, x+2, 14], fill=rgba(220,190,30))
    return img

def make_hit_spark():
    """Impact spark effect – 32×32, 4 frames in a row."""
    W, H = 128, 32
    img = Image.new('RGBA', (W, H), TRANS)
    d   = ImageDraw.Draw(img)
    frames = [
        # (num_lines, max_len, colours, circle_r)
        (4,  6,  [rgba(255,240,100), rgba(255,200,50)], 3),
        (6,  10, [rgba(255,200,50),  rgba(255,150,20)], 5),
        (8,  14, [rgba(255,150,20),  rgba(200,80,10)],  7),
        (6,  10, [rgba(200,80,10),   rgba(150,50,5,128)],4),
    ]
    for fi, (nlines, mlen, cols, cr) in enumerate(frames):
        cx, cy = fi*32+16, 16
        for li in range(nlines):
            angle = math.radians(li * 360 / nlines + fi * 15)
            x1 = cx + int(cr * math.cos(angle))
            y1 = cy + int(cr * math.sin(angle))
            x2 = cx + int(mlen * math.cos(angle))
            y2 = cy + int(mlen * math.sin(angle))
            d.line([(x1,y1),(x2,y2)], fill=cols[li%len(cols)], width=2)
        d.ellipse([cx-cr, cy-cr, cx+cr, cy+cr], fill=rgba(255,240,180))
    return img

def make_grand_slam_piece():
    """Single segment of the Grand Slam meter – 44×20."""
    img = Image.new('RGBA', (44, 20), TRANS)
    d   = ImageDraw.Draw(img)
    # Outer frame
    d.rectangle([0,0,43,19], fill=DARK)
    d.rectangle([1,1,42,18], fill=rgba(30,25,40))
    # Inner fill gradient (empty state)
    for x in range(2, 42):
        t = (x-2)/39
        col = rgba(int(20+10*t), int(18+8*t), int(35+15*t))
        d.line([(x,2),(x,17)], fill=col)
    return img

def make_grand_slam_filled():
    """Filled segment of the Grand Slam meter."""
    img = Image.new('RGBA', (44, 20), TRANS)
    d   = ImageDraw.Draw(img)
    d.rectangle([0,0,43,19], fill=DARK)
    d.rectangle([1,1,42,18], fill=rgba(30,25,40))
    for x in range(2, 42):
        t = (x-2)/39
        r = int(220 + 30*t)
        g = int(170 + 50*t)
        b = int(20 + 10*t)
        d.line([(x,2),(x,17)], fill=rgba(r,g,b))
    # Shine line
    d.line([(3,4),(40,4)], fill=rgba(255,240,160,180), width=1)
    return img

def make_hud_frame():
    """HUD panel background – 200×80."""
    img = Image.new('RGBA', (200, 80), TRANS)
    d   = ImageDraw.Draw(img)
    d.rectangle([0,0,199,79], fill=rgba(10,8,15,220))
    d.rectangle([0,0,199,3],  fill=rgba(180,30,30,240))
    d.rectangle([0,0,3,79],   fill=rgba(180,30,30,240))
    d.rectangle([196,0,199,79], fill=rgba(180,30,30,240))
    d.rectangle([0,76,199,79],  fill=rgba(180,30,30,240))
    return img

def make_baseball():
    """Projectile baseball – 12×12."""
    img = Image.new('RGBA', (12,12), TRANS)
    d   = ImageDraw.Draw(img)
    for ox,oy in [(-1,0),(1,0),(0,-1),(0,1)]:
        d.ellipse([0+ox,0+oy,11+ox,11+oy], fill=DARK)
    d.ellipse([0,0,11,11], fill=rgba(235,222,182))
    # Seams
    d.arc([1,2,5,8], -30,  80, fill=rgba(200,55,55), width=1)
    d.arc([6,2,10,8], 100, 250, fill=rgba(200,55,55), width=1)
    return img

def make_shadow():
    """Character ground shadow – 48×12."""
    img = Image.new('RGBA', (48,12), TRANS)
    d   = ImageDraw.Draw(img)
    for r, a in [(24,80),(20,100),(16,120),(12,80)]:
        d.ellipse([24-r, 6-r//4, 24+r, 6+r//4], fill=(0,0,0,a))
    return img

def make_health_bar_bg():
    """HP bar background – 120×14."""
    img = Image.new('RGBA', (120,14), TRANS)
    d   = ImageDraw.Draw(img)
    d.rectangle([0,0,119,13], fill=DARK)
    d.rectangle([1,1,118,12], fill=rgba(40,12,12))
    return img

def make_health_bar_fill():
    """HP bar fill (green→yellow→red gradient) – 116×10."""
    img = Image.new('RGBA', (116,10), TRANS)
    d   = ImageDraw.Draw(img)
    for x in range(116):
        t = x / 115
        if t < 0.5:
            r = int(50 + 160*t*2)
            g = int(200 - 40*t*2)
            b = 30
        else:
            r = int(210 + 20*(t-0.5)*2)
            g = int(180 - 160*(t-0.5)*2)
            b = 20
        d.line([(x,0),(x,9)], fill=rgba(r,g,b))
    d.line([(0,0),(115,0)], fill=rgba(255,255,255,80))
    return img

print("Generating UI elements...")
make_coin().save(d('assets/ui/coin.png')); print('  saved coin.png')
make_health_food().save(d('assets/ui/health_food.png')); print('  saved health_food.png')
make_hit_spark().save(d('assets/ui/hit_spark.png')); print('  saved hit_spark.png')
make_grand_slam_piece().save(d('assets/ui/gs_segment_empty.png')); print('  saved gs_segment_empty.png')
make_grand_slam_filled().save(d('assets/ui/gs_segment_full.png')); print('  saved gs_segment_full.png')
make_hud_frame().save(d('assets/ui/hud_frame.png')); print('  saved hud_frame.png')
make_baseball().save(d('assets/ui/baseball_projectile.png')); print('  saved baseball_projectile.png')
make_shadow().save(d('assets/ui/shadow.png')); print('  saved shadow.png')
make_health_bar_bg().save(d('assets/ui/hp_bar_bg.png')); print('  saved hp_bar_bg.png')
make_health_bar_fill().save(d('assets/ui/hp_bar_fill.png')); print('  saved hp_bar_fill.png')

# ═══════════════════════════════════════════════════════════════════════════
#  SPRITE SHEET BUILDER – combine individual PNGs into Phaser-ready sheets
# ═══════════════════════════════════════════════════════════════════════════

def build_moose_sheet():
    """Combine moose frames into a uniform spritesheet."""
    ASSETS = d('assets/sprites_moose')
    groups = {
        'idle':   ['idle_frame2','idle_frame3','idle_frame4','idle_frame2'],
        'walk':   [f'walk_frame{i}' for i in range(1,9)],
        'attack': [f'broom_atk_frame{i}' for i in range(1,5)],
        'block':  ['block_frame1','block_frame2','block_frame3','block_frame2'],
    }
    # Determine uniform frame size (max across all frames)
    all_frames = []
    for anim_frames in groups.values():
        for fn in anim_frames:
            path = os.path.join(ASSETS, fn+'.png')
            if os.path.exists(path):
                all_frames.append(Image.open(path).convert('RGBA'))
    if not all_frames:
        print('  no moose frames found, skipping')
        return
    max_w = max(f.width for f in all_frames)
    max_h = max(f.height for f in all_frames)
    # Pad to even multiples of 4
    fw = ((max_w + 3) // 4) * 4
    fh = ((max_h + 3) // 4) * 4

    ordered = []
    anim_map = {}
    for anim_name, anim_frames in groups.items():
        anim_map[anim_name] = {'start': len(ordered), 'count': len(anim_frames)}
        for fn in anim_frames:
            path = os.path.join(ASSETS, fn+'.png')
            if os.path.exists(path):
                ordered.append(Image.open(path).convert('RGBA'))
            else:
                ordered.append(Image.new('RGBA', (fw, fh), TRANS))

    cols = max(len(v['count'] if isinstance(v,int) else range(v['count']))
                for v in [len(list(groups.values())[0])]) if False else 8
    cols = 8
    rows = math.ceil(len(ordered) / cols)
    sheet = Image.new('RGBA', (fw*cols, fh*rows), TRANS)
    for i, frame in enumerate(ordered):
        # Centre frame in cell
        cx = (i % cols) * fw + (fw - frame.width) // 2
        cy = (i // cols) * fh + (fh - frame.height) // 2
        sheet.paste(frame, (cx, cy), frame)

    out = d('assets/spritesheets/moose_sheet.png')
    sheet.save(out)
    print(f'  saved moose_sheet.png  ({fw}×{fh} per frame, {cols}×{rows} grid)')

    # Write frame data JSON for Phaser
    import json
    meta = {'frameWidth': fw, 'frameHeight': fh, 'animations': anim_map}
    with open(d('assets/spritesheets/moose_sheet.json'), 'w') as f:
        json.dump(meta, f, indent=2)
    print('  saved moose_sheet.json')

def build_samurai_sheet():
    ASSETS = d('assets/sprites_samurai')
    groups = {
        'idle': [f'row1_idle_walk_f{i}' for i in range(1,5)],
        'walk': [f'row1_idle_walk_f{i}' for i in range(1,9)],
        'attack': [f'row2_swing_f{i}' for i in range(1,9)],
        'attack2': [f'row3_combat_b_f{i}' for i in range(1,9)],
        'catch': [f'row4_catch_f{i}' for i in range(1,9)],
    }
    all_frames = []
    for anim_frames in groups.values():
        for fn in anim_frames:
            path = os.path.join(ASSETS, fn+'.png')
            if os.path.exists(path):
                all_frames.append(Image.open(path).convert('RGBA'))
    if not all_frames:
        print('  no samurai frames found, skipping')
        return
    max_w = max(f.width for f in all_frames)
    max_h = max(f.height for f in all_frames)
    fw = ((max_w + 3) // 4) * 4
    fh = ((max_h + 3) // 4) * 4

    ordered = []
    anim_map = {}
    for anim_name, anim_frames in groups.items():
        anim_map[anim_name] = {'start': len(ordered), 'count': len(anim_frames)}
        for fn in anim_frames:
            path = os.path.join(ASSETS, fn+'.png')
            if os.path.exists(path):
                ordered.append(Image.open(path).convert('RGBA'))
            else:
                ordered.append(Image.new('RGBA', (fw, fh), TRANS))

    cols = 8
    rows = math.ceil(len(ordered) / cols)
    sheet = Image.new('RGBA', (fw*cols, fh*rows), TRANS)
    for i, frame in enumerate(ordered):
        cx = (i % cols) * fw + (fw - frame.width) // 2
        cy = (i // cols) * fh + (fh - frame.height) // 2
        sheet.paste(frame, (cx, cy), frame)
    out = d('assets/spritesheets/samurai_sheet.png')
    sheet.save(out)
    print(f'  saved samurai_sheet.png  ({fw}×{fh} per frame, {cols}×{rows} grid)')

    import json
    meta = {'frameWidth': fw, 'frameHeight': fh, 'animations': anim_map}
    with open(d('assets/spritesheets/samurai_sheet.json'), 'w') as f:
        json.dump(meta, f, indent=2)
    print('  saved samurai_sheet.json')

print("Building sprite sheets...")
build_moose_sheet()
build_samurai_sheet()

# ─── Title screen logo ────────────────────────────────────────────────────

def make_title_logo():
    """Simple pixel-art title card – 480×80."""
    W, H = 480, 80
    img = Image.new('RGBA', (W,H), TRANS)
    d   = ImageDraw.Draw(img)
    # Background shadow panel
    d.rectangle([4,4,W-4,H-4], fill=rgba(10,6,20,220))
    d.rectangle([2,2,W-2,H-2], fill=rgba(0,0,0,0))
    # Red accent lines
    d.rectangle([0,0,W,4], fill=rgba(180,30,30,255))
    d.rectangle([0,H-4,W,H], fill=rgba(180,30,30,255))
    # Gold text block (we can only draw rectangles in PIL without fonts)
    # Draw pixel-art "BASEBALL WARRIORS" as coloured blocks
    title = "BASEBALL WARRIORS"
    char_w, char_h = 22, 32
    total_w = len(title) * (char_w + 2)
    start_x = (W - total_w) // 2
    for i, ch in enumerate(title):
        cx = start_x + i * (char_w + 2)
        cy = 24
        col = rgba(220,180,40) if ch != ' ' else TRANS
        d.rectangle([cx, cy, cx+char_w, cy+char_h], fill=col)
        # Shadow
        d.rectangle([cx+2, cy+char_h+2, cx+char_w+2, cy+char_h+4], fill=rgba(100,60,0,180))
    return img

make_title_logo().save(d('assets/ui/title_logo.png')); print('  saved title_logo.png')

# ─── Stage progress bar ───────────────────────────────────────────────────

def make_stage_banner():
    """Stage name banner – 300×32."""
    img = Image.new('RGBA', (300,32), TRANS)
    d   = ImageDraw.Draw(img)
    d.rectangle([0,0,299,31], fill=rgba(10,6,20,200))
    d.rectangle([0,0,299,3],  fill=rgba(180,30,30,255))
    d.rectangle([0,28,299,31],fill=rgba(180,30,30,255))
    return img

make_stage_banner().save(d('assets/ui/stage_banner.png')); print('  saved stage_banner.png')

print("\n✅  Asset generation complete!")
