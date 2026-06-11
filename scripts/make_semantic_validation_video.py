# -*- coding: utf-8 -*-
"""
Генератор обучающего видео: «Семантическая валидация на основе эмбеддингов».

Рендерит покадрово (PIL + numpy), кодирует в MP4 (H.264) через imageio-ffmpeg.
Кадры рисуются с супер-сэмплингом x2 и уменьшаются LANCZOS для сглаживания.
"""

import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import imageio.v2 as imageio
import imageio_ffmpeg  # noqa: F401  (нужен для кодека)

# --------------------------------------------------------------------------- #
#  Базовые параметры                                                          #
# --------------------------------------------------------------------------- #
W, H = 1280, 720
FPS = 30
SS = 2                      # супер-сэмплинг
OUT = "public/semantic-validation-ru.mp4"

FONT_DIR = "/usr/share/fonts/truetype/dejavu"

# --------------------------------------------------------------------------- #
#  Палитра                                                                    #
# --------------------------------------------------------------------------- #
BG_TOP    = (13, 17, 23)
BG_BOT    = (22, 27, 34)
FG        = (230, 237, 243)
MUTED     = (139, 148, 158)
BLUE      = (88, 166, 255)
BLUE_DK   = (31, 60, 102)
GREEN     = (63, 185, 80)
GREEN_DK  = (23, 70, 33)
RED       = (248, 81, 73)
RED_DK    = (80, 28, 26)
AMBER     = (210, 153, 34)
PANEL     = (28, 34, 44)
PANEL_BR  = (48, 56, 70)
VIOLET    = (188, 140, 255)

# --------------------------------------------------------------------------- #
#  Шрифты                                                                     #
# --------------------------------------------------------------------------- #
_font_cache = {}


def font(kind, size):
    key = (kind, size)
    if key not in _font_cache:
        path = {
            "reg":  f"{FONT_DIR}/DejaVuSans.ttf",
            "bold": f"{FONT_DIR}/DejaVuSans-Bold.ttf",
            "mono": f"{FONT_DIR}/DejaVuSansMono.ttf",
            "monob": f"{FONT_DIR}/DejaVuSansMono-Bold.ttf",
        }[kind]
        _font_cache[key] = ImageFont.truetype(path, int(size * SS))
    return _font_cache[key]


# --------------------------------------------------------------------------- #
#  Утилиты анимации                                                           #
# --------------------------------------------------------------------------- #
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def ease_out(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def appear(t, start, dur):
    """Плавное появление 0..1 в окне [start, start+dur]."""
    return smooth((t - start) / dur) if dur > 0 else (1.0 if t >= start else 0.0)


def lerp(a, b, t):
    return a + (b - a) * t


def lerp_col(c1, c2, t):
    t = clamp(t)
    return tuple(int(round(lerp(c1[i], c2[i], t))) for i in range(3))


def col(c, a=1.0):
    a = int(round(clamp(a) * 255))
    return (c[0], c[1], c[2], a)


# --------------------------------------------------------------------------- #
#  Холст со встроенным масштабированием (логические координаты)               #
# --------------------------------------------------------------------------- #
class Canvas:
    def __init__(self):
        self.img = None
        self.d = None

    def new(self, base_rgba):
        self.img = base_rgba
        self.d = ImageDraw.Draw(self.img)

    def _s(self, v):
        return v * SS

    def rrect(self, box, r, fill=None, outline=None, width=1):
        x0, y0, x1, y1 = [c * SS for c in box]
        self.d.rounded_rectangle(
            [x0, y0, x1, y1], radius=r * SS,
            fill=fill, outline=outline, width=max(1, int(width * SS)),
        )

    def line(self, p0, p1, fill, width=2):
        self.d.line([p0[0] * SS, p0[1] * SS, p1[0] * SS, p1[1] * SS],
                    fill=fill, width=max(1, int(width * SS)))

    def circle(self, c, rad, fill=None, outline=None, width=2):
        x, y = c[0] * SS, c[1] * SS
        rr = rad * SS
        self.d.ellipse([x - rr, y - rr, x + rr, y + rr],
                       fill=fill, outline=outline, width=max(1, int(width * SS)))

    def text(self, xy, s, size, fill, kind="reg", anchor="la"):
        self.d.text((xy[0] * SS, xy[1] * SS), s, font=font(kind, size),
                    fill=fill, anchor=anchor)

    def tw(self, s, size, kind="reg"):
        """Ширина текста в логических пикселях."""
        f = font(kind, size)
        return self.d.textlength(s, font=f) / SS

    def arrow(self, p0, p1, fill, width=3, head=10):
        self.line(p0, p1, fill, width)
        ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
        for a in (ang + math.radians(150), ang - math.radians(150)):
            hx = p1[0] + head * math.cos(a)
            hy = p1[1] + head * math.sin(a)
            self.line(p1, (hx, hy), fill, width)


cv = Canvas()

# --------------------------------------------------------------------------- #
#  Фон: вертикальный градиент + «звёздная пыль»                               #
# --------------------------------------------------------------------------- #
_grad = None


def make_gradient():
    global _grad
    ys = np.linspace(0, 1, H * SS)[:, None]
    top = np.array(BG_TOP, dtype=np.float32)
    bot = np.array(BG_BOT, dtype=np.float32)
    g = (top[None, None, :] * (1 - ys[:, :, None]) +
         bot[None, None, :] * ys[:, :, None])
    g = np.repeat(g, W * SS, axis=1).astype(np.uint8)
    alpha = np.full((H * SS, W * SS, 1), 255, np.uint8)
    _grad = np.concatenate([g, alpha], axis=2)


_dust = np.random.default_rng(7).uniform(0, 1, size=(46, 3))  # x, y, phase


def background(t):
    base = Image.fromarray(_grad.copy(), "RGBA")
    d = ImageDraw.Draw(base)
    for x0, y0, ph in _dust:
        x = (x0 * W + 18 * math.sin(t * 0.25 + ph * 7)) * SS
        y = (y0 * H + 14 * math.cos(t * 0.20 + ph * 5)) * SS
        a = 22 + 22 * (0.5 + 0.5 * math.sin(t * 0.9 + ph * 6))
        r = (1.1 + 1.4 * ph) * SS
        d.ellipse([x - r, y - r, x + r, y + r], fill=(88, 166, 255, int(a)))
    return base


# --------------------------------------------------------------------------- #
#  Композитинг слоя сцены с глобальной альфой                                 #
# --------------------------------------------------------------------------- #
def composite(base, overlay, alpha):
    if alpha >= 0.999:
        base.alpha_composite(overlay)
        return
    arr = np.array(overlay)
    arr[..., 3] = (arr[..., 3].astype(np.float32) * clamp(alpha)).astype(np.uint8)
    base.alpha_composite(Image.fromarray(arr, "RGBA"))


# --------------------------------------------------------------------------- #
#  Общие элементы                                                             #
# --------------------------------------------------------------------------- #
def chip(box, r, label, size, base_col, txt_col, a=1.0, kind="reg", fill_a=0.16,
         outline_a=0.9):
    cv.rrect(box, r, fill=col(base_col, a * fill_a), outline=col(base_col, a * outline_a),
             width=2)
    if label:
        cx = (box[0] + box[2]) / 2
        cy = (box[1] + box[3]) / 2
        cv.text((cx, cy), label, size, col(txt_col, a), kind=kind, anchor="mm")


def caption(text, t, start, y=648, a_extra=1.0):
    a = appear(t, start, 0.5) * a_extra
    if a <= 0:
        return
    cv.text((W / 2, y), text, 22, col(MUTED, a), kind="reg", anchor="mm")


def step_badge(n, a):
    if a <= 0:
        return
    cv.circle((44, 40), 15, fill=col(BLUE, a * 0.18), outline=col(BLUE, a), width=2)
    cv.text((44, 40), str(n), 18, col(BLUE, a), kind="bold", anchor="mm")
    cv.text((68, 40), "/ 4", 16, col(MUTED, a * 0.8), kind="reg", anchor="lm")


# =========================================================================== #
#  СЦЕНА 1 — Интро                                                            #
# =========================================================================== #
def scene_intro(t, dur):
    # летающие точки, собирающиеся к центру
    rng = np.random.default_rng(3)
    pts = rng.uniform(0, 1, size=(26, 2))
    gather = ease_out(appear(t, 0.2, 1.6))
    cx, cy = W / 2, H / 2 - 40
    for i, (px, py) in enumerate(pts):
        sx, sy = px * W, py * H
        ang = i / 26 * math.tau
        tx = cx + 150 * math.cos(ang)
        ty = cy + 70 * math.sin(ang)
        x = lerp(sx, tx, gather)
        y = lerp(sy, ty, gather)
        a = 0.15 + 0.4 * gather
        cv.circle((x, y), 3.2, fill=col(BLUE, a))
        if gather > 0.4:
            nx = cx + 150 * math.cos((i + 1) / 26 * math.tau)
            ny = cy + 70 * math.sin((i + 1) / 26 * math.tau)
            cv.line((x, y), (nx, ny), col(BLUE_DK, (gather - 0.4) * 0.6), 1)

    a1 = appear(t, 1.0, 0.8)
    cv.text((W / 2, H / 2 - 52), "Семантическая валидация", 56,
            col(FG, a1), kind="bold", anchor="mm")
    a2 = appear(t, 1.4, 0.8)
    cv.text((W / 2, H / 2 + 14), "на основе эмбеддингов", 40,
            col(BLUE, a2), kind="bold", anchor="mm")
    a3 = appear(t, 2.2, 0.9)
    cv.text((W / 2, H / 2 + 96), "Проверяем смысл, а не точное совпадение строк",
            22, col(MUTED, a3), kind="reg", anchor="mm")


# =========================================================================== #
#  СЦЕНА 2 — Проблема точного совпадения                                      #
# =========================================================================== #
def scene_problem(t, dur):
    step_badge(1, appear(t, 0.1, 0.5))
    a0 = appear(t, 0.0, 0.5)
    cv.text((W / 2, 78), "Точное сравнение строк не понимает смысл", 30,
            col(FG, a0), kind="bold", anchor="mm")

    # два варианта одного намерения
    a1 = appear(t, 0.5, 0.6)
    chip((250, 168, 690, 232), 14, "Эталон:  «отменить заказ»", 24,
         BLUE, FG, a1, kind="bold")
    a2 = appear(t, 1.1, 0.6)
    chip((250, 268, 690, 332), 14, "Ввод:  «хочу аннулировать покупку»", 24,
         VIOLET, FG, a2, kind="bold")

    # стрелка к проверке "=="
    a3 = appear(t, 1.9, 0.5)
    cv.text((860, 250), "строки\nравны?", 22, col(MUTED, a3), kind="reg", anchor="mm")
    if a3 > 0:
        cv.arrow((700, 250), (770, 250), col(MUTED, a3), 3, 9)

    # вердикт точного совпадения
    a4 = appear(t, 2.5, 0.6)
    if a4 > 0:
        chip((952, 206, 1064, 296), 16, "✗", 48, RED, RED, a4, fill_a=0.16)
    a5 = appear(t, 3.0, 0.6)
    cv.text((1008, 318), "не\nсовпало", 18, col(RED, a5), kind="bold", anchor="mm")

    # вывод
    a6 = appear(t, 3.6, 0.7)
    cv.text((W / 2, 430), "Смысл один — буквы разные.", 26,
            col(FG, a6), kind="bold", anchor="mm")
    a7 = appear(t, 4.1, 0.7)
    cv.text((W / 2, 470), "Нужен способ сравнивать значение, а не символы.",
            23, col(AMBER, a7), kind="reg", anchor="mm")
    caption("Регулярки и == ломаются на синонимах, опечатках, перефразировках",
            t, 5.0)


# =========================================================================== #
#  СЦЕНА 3 — Текст → эмбеддинг                                                #
# =========================================================================== #
def scene_embed(t, dur):
    step_badge(2, appear(t, 0.1, 0.5))
    a0 = appear(t, 0.0, 0.5)
    cv.text((W / 2, 78), "Шаг 1. Каждая фраза превращается в вектор", 30,
            col(FG, a0), kind="bold", anchor="mm")

    # фраза
    a1 = appear(t, 0.5, 0.6)
    chip((90, 300, 360, 370), 16, "«отменить заказ»", 24, VIOLET, FG, a1, kind="bold")

    # стрелка -> модель
    a2 = appear(t, 1.1, 0.5)
    if a2 > 0:
        cv.arrow((364, 335), (430, 335), col(MUTED, a2), 3, 9)

    # модель эмбеддингов
    a3 = appear(t, 1.3, 0.6)
    chip((436, 286, 640, 384), 16, "", 0, BLUE, BLUE, a3, fill_a=0.12)
    if a3 > 0:
        cv.text((538, 320), "модель", 22, col(FG, a3), kind="bold", anchor="mm")
        cv.text((538, 350), "эмбеддингов", 22, col(FG, a3), kind="bold", anchor="mm")
        # пульсация
        pr = 6 + 3 * math.sin(t * 4)
        cv.circle((460, 300), pr, fill=col(BLUE, a3 * 0.5))

    a4 = appear(t, 2.0, 0.5)
    if a4 > 0:
        cv.arrow((644, 335), (712, 335), col(MUTED, a4), 3, 9)

    # вектор чисел (последовательное появление)
    vals = [0.21, -0.47, 0.08, 0.63, -0.12, 0.55, -0.31, 0.27]
    a5 = appear(t, 2.4, 0.4)
    if a5 > 0:
        cv.text((735, 268), "вектор смысла  (768 чисел)", 18,
                col(MUTED, a5), kind="reg", anchor="lm")
        bx = 728
        for i, v in enumerate(vals):
            ca = appear(t, 2.6 + i * 0.12, 0.3)
            if ca <= 0:
                continue
            txt = f"{v:+.2f}"
            w = cv.tw(txt, 20, "monob") + 22
            chip((bx, 300, bx + w, 348), 10, txt, 20,
                 BLUE if v >= 0 else VIOLET, FG, ca, kind="monob", fill_a=0.14)
            bx += w + 10
        da = appear(t, 2.6 + len(vals) * 0.12, 0.4)
        cv.text((bx + 4, 324), "…", 24, col(MUTED, da), kind="bold", anchor="lm")

    a6 = appear(t, 4.2, 0.7)
    cv.text((W / 2, 470), "Близкие по смыслу фразы → близкие векторы", 25,
            col(GREEN, a6), kind="bold", anchor="mm")
    caption("Эмбеддинг кодирует значение фразы в точку многомерного пространства",
            t, 5.0)


# =========================================================================== #
#  СЦЕНА 4 — Пространство смыслов                                             #
# =========================================================================== #
SPACE = (705, 160, 1196, 556)  # x0,y0,x1,y1 области карты


def _map_pt(nx, ny):
    x = lerp(SPACE[0] + 30, SPACE[2] - 30, nx)
    y = lerp(SPACE[3] - 30, SPACE[1] + 30, ny)  # y вверх
    return x, y


# (норм.коорд x,y), подпись, «свой/чужой», задержка, сторона подписи
CLOUD = [
    ((0.47, 0.52), "отменить заказ", "anchor", 0.0, "above"),
    ((0.80, 0.76), "аннулировать покупку", "near", 0.6, "below"),
    ((0.27, 0.40), "вернуть деньги", "near", 0.9, "below"),
    ((0.50, 0.26), "отмена брони", "near", 1.2, "below"),
    ((0.13, 0.85), "какая погода", "far", 1.6, "below"),
    ((0.88, 0.14), "расскажи анекдот", "far", 1.9, "above"),
]


def scene_space(t, dur):
    step_badge(3, appear(t, 0.1, 0.5))
    a0 = appear(t, 0.0, 0.5)
    cv.text((430, 120), "Шаг 2.", 30, col(FG, a0), kind="bold", anchor="mm")
    cv.text((430, 162), "Векторы — это точки", 26, col(FG, a0), kind="bold", anchor="mm")
    cv.text((430, 198), "в пространстве смыслов", 26, col(FG, a0), kind="bold", anchor="mm")

    a1 = appear(t, 0.6, 0.6)
    cv.text((230, 270), "Рядом → похожий смысл", 21, col(GREEN, a1), kind="reg", anchor="lm")
    cv.circle((205, 270), 6, fill=col(GREEN, a1))
    a1b = appear(t, 0.9, 0.6)
    cv.text((230, 308), "Далеко → другой смысл", 21, col(RED, a1b), kind="reg", anchor="lm")
    cv.circle((205, 308), 6, fill=col(RED, a1b))

    # рамка карты
    fa = appear(t, 0.3, 0.6)
    cv.rrect(SPACE, 18, fill=col((18, 23, 31), fa), outline=col(PANEL_BR, fa), width=2)
    # оси
    if fa > 0:
        cv.line((SPACE[0] + 22, SPACE[3] - 22), (SPACE[2] - 16, SPACE[3] - 22),
                col(PANEL_BR, fa * 0.8), 1)
        cv.line((SPACE[0] + 22, SPACE[3] - 22), (SPACE[0] + 22, SPACE[1] + 16),
                col(PANEL_BR, fa * 0.8), 1)

    anchor_px = _map_pt(*CLOUD[0][0])

    # «зона принятия» вокруг эталона
    halo = appear(t, 1.0, 0.8)
    if halo > 0:
        pr = 96 * halo
        cv.circle(anchor_px, pr, outline=col(GREEN, halo * 0.55), width=2)
        cv.circle(anchor_px, pr * 0.62, outline=col(GREEN, halo * 0.3), width=1)

    # точки прилетают из левого «облака фраз»
    for (nc, label, kind, delay, lside) in CLOUD:
        ap = appear(t, 1.0 + delay, 0.7)
        if ap <= 0:
            continue
        tx, ty = _map_pt(*nc)
        sx, sy = 250, 380              # точка влёта
        fly = ease_out(ap)
        x = lerp(sx, tx, fly)
        y = lerp(sy, ty, fly)
        if kind == "anchor":
            cv.circle((x, y), 12, fill=col(BLUE, ap), outline=col(FG, ap), width=2)
            cv.text((x, y - 40), "эталон", 18, col(BLUE, ap), kind="bold", anchor="mm")
            cv.text((x, y - 20), "«отменить заказ»", 16, col(FG, ap * 0.9),
                    kind="reg", anchor="mm")
        else:
            c = GREEN if kind == "near" else RED
            # линия к эталону
            if fly > 0.7:
                la = (fly - 0.7) / 0.3
                cv.line((x, y), anchor_px, col(c, la * 0.45), 1)
            cv.circle((x, y), 8, fill=col(c, ap))
            ly = y + 22 if lside == "below" else y - 22
            cv.text((x, ly), label, 16, col(FG, ap * 0.92), kind="reg", anchor="mm")

    caption("Семантически близкие фразы группируются — это и используем для проверки",
            t, 5.2)


# =========================================================================== #
#  СЦЕНА 5 — Косинусная близость и порог                                      #
# =========================================================================== #
def scene_cosine(t, dur):
    step_badge(4, appear(t, 0.1, 0.5))
    a0 = appear(t, 0.0, 0.5)
    cv.text((W / 2, 74), "Шаг 3. Меряем угол между векторами", 30,
            col(FG, a0), kind="bold", anchor="mm")
    a0b = appear(t, 0.4, 0.5)
    cv.text((W / 2, 112), "косинусная близость = cos(θ)", 22,
            col(MUTED, a0b), kind="reg", anchor="mm")

    ox, oy = 330, 470          # начало координат
    L = 250
    fa = appear(t, 0.5, 0.6)
    # оси
    cv.line((ox - 20, oy), (ox + L + 30, oy), col(PANEL_BR, fa), 1)
    cv.line((ox, oy + 20), (ox, oy - L - 30), col(PANEL_BR, fa), 1)

    # эталонный вектор (фиксирован)
    a_ang = math.radians(20)
    ax = ox + L * math.cos(a_ang)
    ay = oy - L * math.sin(a_ang)
    va = appear(t, 0.8, 0.5)
    if va > 0:
        cv.arrow((ox, oy), (ax, ay), col(BLUE, va), 4, 12)
        cv.text((ax + 10, ay - 6), "эталон", 17, col(BLUE, va), kind="bold", anchor="lm")

    # кандидат: угол сводится от большого к малому
    sweep = ease_out(appear(t, 1.2, 3.0))
    start_ang = math.radians(78)
    cur_ang = lerp(start_ang, math.radians(26), sweep)
    cand_ang = a_ang + (cur_ang - a_ang)   # абсолютный угол кандидата
    cx = ox + L * math.cos(cur_ang)
    cy = oy - L * math.sin(cur_ang)
    theta = cur_ang - a_ang
    sim = math.cos(theta)
    passed = sim >= 0.75
    ccol = GREEN if passed else AMBER
    vb = appear(t, 1.0, 0.4)
    if vb > 0:
        cv.arrow((ox, oy), (cx, cy), col(ccol, vb), 4, 12)
        cv.text((cx + 10, cy - 6), "кандидат", 17, col(ccol, vb), kind="bold", anchor="lm")
        # дуга угла θ
        cv.d.arc([(ox - 46) * SS, (oy - 46) * SS, (ox + 46) * SS, (oy + 46) * SS],
                 start=-math.degrees(cur_ang), end=-math.degrees(a_ang),
                 fill=col(FG, vb * 0.8), width=max(1, int(2 * SS)))
        mid = (a_ang + cur_ang) / 2
        cv.text((ox + 64 * math.cos(mid), oy - 64 * math.sin(mid)),
                "θ", 20, col(FG, vb), kind="bold", anchor="mm")

    # ----- правая панель: близость и порог -----
    px0 = 720
    pa = appear(t, 1.0, 0.6)
    cv.rrect((px0, 170, 1190, 540), 18, fill=col(PANEL, pa), outline=col(PANEL_BR, pa), width=2)
    if pa > 0:
        cv.text((px0 + 30, 210), "косинусная близость", 22, col(MUTED, pa),
                kind="reg", anchor="lm")
        # большое число
        cv.text((px0 + 30, 268), f"{max(0, sim):.2f}", 64,
                col(ccol, pa), kind="monob", anchor="lm")

        # шкала 0..1 с порогом
        gx0, gx1, gy = px0 + 30, 1160, 360
        cv.line((gx0, gy), (gx1, gy), col(PANEL_BR, pa), 3)
        fillx = lerp(gx0, gx1, clamp(max(0, sim)))
        cv.line((gx0, gy), (fillx, gy), col(ccol, pa), 8)
        cv.circle((fillx, gy), 9, fill=col(ccol, pa), outline=col(FG, pa), width=2)
        # метка порога
        thx = lerp(gx0, gx1, 0.75)
        cv.line((thx, gy - 26), (thx, gy + 26), col(AMBER, pa), 2)
        cv.text((thx, gy + 44), "порог 0.75", 17, col(AMBER, pa), kind="bold", anchor="mm")
        cv.text((gx0, gy + 44), "0.0", 15, col(MUTED, pa), kind="mono", anchor="lm")
        cv.text((gx1, gy + 44), "1.0", 15, col(MUTED, pa), kind="mono", anchor="rm")

        # вердикт
        if passed:
            chip((px0 + 30, 432, px0 + 360, 500), 14,
                 "близость ≥ порога  →  смысл совпал", 21, GREEN, GREEN, pa,
                 kind="bold", fill_a=0.14)
        else:
            chip((px0 + 30, 432, px0 + 360, 500), 14,
                 "близость < порога  →  пока нет", 21, AMBER, AMBER, pa,
                 kind="bold", fill_a=0.12)

    caption("Чем меньше угол между векторами, тем ближе смысл. Сравниваем с порогом",
            t, 5.4)


# =========================================================================== #
#  СЦЕНА 6 — Решения по списку                                                #
# =========================================================================== #
ROWS = [
    ("хочу отменить покупку", 0.91, True),
    ("верните деньги за заказ", 0.79, True),
    ("отмена брони отеля", 0.76, True),
    ("какая завтра погода", 0.11, False),
    ("расскажи анекдот", 0.05, False),
]


def scene_decide(t, dur):
    a0 = appear(t, 0.0, 0.5)
    cv.text((W / 2, 70), "Результат: автоматическая проверка по смыслу", 30,
            col(FG, a0), kind="bold", anchor="mm")
    a0b = appear(t, 0.3, 0.5)
    cv.text((W / 2, 108), "эталон: «отменить заказ»     •     порог 0.75", 20,
            col(MUTED, a0b), kind="reg", anchor="mm")

    x0, x1 = 150, 1130
    top = 160
    rh = 86
    for i, (label, score, ok) in enumerate(ROWS):
        ra = appear(t, 0.6 + i * 0.45, 0.55)
        if ra <= 0:
            continue
        y = top + i * rh
        cv.rrect((x0, y, x1, y + rh - 16), 14,
                 fill=col(PANEL, ra), outline=col(PANEL_BR, ra), width=2)
        cv.text((x0 + 26, y + (rh - 16) / 2), f"«{label}»", 24,
                col(FG, ra), kind="reg", anchor="lm")

        # шкала близости
        gx0, gx1 = x0 + 470, x0 + 760
        gy = y + (rh - 16) / 2
        cv.line((gx0, gy), (gx1, gy), col(PANEL_BR, ra), 4)
        grow = ease_out(appear(t, 0.9 + i * 0.45, 0.6))
        c = GREEN if ok else RED
        fx = lerp(gx0, gx1, clamp(score) * grow)
        cv.line((gx0, gy), (fx, gy), col(c, ra), 8)
        # порог
        thx = lerp(gx0, gx1, 0.75)
        cv.line((thx, gy - 16), (thx, gy + 16), col(AMBER, ra * 0.9), 2)

        # число
        na = appear(t, 1.1 + i * 0.45, 0.4)
        cv.text((gx1 + 30, gy), f"{score:.2f}", 26, col(c, na * ra),
                kind="monob", anchor="lm")

        # вердикт
        va = appear(t, 1.3 + i * 0.45, 0.4)
        if va > 0:
            mark = "✓ принято" if ok else "✗ отклонено"
            chip((x1 - 168, y + 12, x1 - 18, y + rh - 28), 12, mark, 19,
                 c, c, va * ra, kind="bold", fill_a=0.16)

    caption("Один порог по косинусной близости отделяет «по смыслу подходит» от «нет»",
            t, 3.2)


# =========================================================================== #
#  СЦЕНА 7 — Итог                                                             #
# =========================================================================== #
def scene_outro(t, dur):
    a0 = appear(t, 0.2, 0.7)
    cv.text((W / 2, 150), "Семантическая валидация", 46, col(FG, a0),
            kind="bold", anchor="mm")
    cv.text((W / 2, 206), "за 4 шага", 30, col(BLUE, a0), kind="bold", anchor="mm")

    steps = [
        ("1", "Текст", BLUE),
        ("2", "Эмбеддинг", VIOLET),
        ("3", "Косинусная близость", AMBER),
        ("4", "Сравнение с порогом", GREEN),
    ]
    bw, gap = 230, 24
    total = len(steps) * bw + (len(steps) - 1) * gap
    sx = (W - total) / 2
    y0 = 300
    for i, (n, label, c) in enumerate(steps):
        sa = appear(t, 0.6 + i * 0.3, 0.5)
        if sa <= 0:
            continue
        bx = sx + i * (bw + gap)
        cv.rrect((bx, y0, bx + bw, y0 + 130), 16,
                 fill=col(c, sa * 0.14), outline=col(c, sa), width=2)
        cv.circle((bx + 34, y0 + 36), 16, outline=col(c, sa), width=2)
        cv.text((bx + 34, y0 + 36), n, 20, col(c, sa), kind="bold", anchor="mm")
        # многострочная подпись
        lines = label.split(" ")
        if len(lines) > 1 and len(label) > 12:
            cv.text((bx + bw / 2, y0 + 84), lines[0], 21, col(FG, sa), kind="bold", anchor="mm")
            cv.text((bx + bw / 2, y0 + 110), " ".join(lines[1:]), 21,
                    col(FG, sa), kind="bold", anchor="mm")
        else:
            cv.text((bx + bw / 2, y0 + 96), label, 22, col(FG, sa), kind="bold", anchor="mm")
        # стрелка между блоками
        if i < len(steps) - 1:
            aa = appear(t, 0.8 + i * 0.3, 0.4)
            ax = bx + bw + 4
            cv.arrow((ax, y0 + 65), (ax + gap - 8, y0 + 65), col(MUTED, aa), 3, 8)

    a_end = appear(t, 2.0, 0.8)
    cv.text((W / 2, 520), "Понимает синонимы, перефразировки и опечатки —", 24,
            col(MUTED, a_end), kind="reg", anchor="mm")
    cv.text((W / 2, 556), "там, где точное сравнение строк бессильно.", 24,
            col(GREEN, a_end), kind="bold", anchor="mm")


# --------------------------------------------------------------------------- #
#  Тайм-лайн                                                                  #
# --------------------------------------------------------------------------- #
SCENES = [
    (scene_intro,   4.5),
    (scene_problem, 6.5),
    (scene_embed,   7.5),
    (scene_space,   8.0),
    (scene_cosine,  8.5),
    (scene_decide,  6.5),
    (scene_outro,   4.0),
]
FADE = 0.4  # длительность переходов


def render():
    make_gradient()
    total_t = sum(d for _, d in SCENES)
    total_frames = int(round(total_t * FPS))
    print(f"Длительность: {total_t:.1f} c, кадров: {total_frames}")

    writer = imageio.get_writer(
        OUT, fps=FPS, codec="libx264", quality=8,
        macro_block_size=None,
        ffmpeg_params=["-pix_fmt", "yuv420p", "-profile:v", "high", "-preset", "medium",
                       "-movflags", "+faststart"],
    )

    # границы сцен
    bounds = []
    acc = 0.0
    for fn, d in SCENES:
        bounds.append((acc, acc + d, fn, d))
        acc += d

    for f in range(total_frames):
        t = f / FPS
        base = background(t)

        for (s0, s1, fn, d) in bounds:
            if s0 <= t < s1 or (t >= total_t - 1e-6 and s1 >= total_t):
                lt = t - s0
                # альфа перехода: плавный вход/выход
                a_in = smooth(lt / FADE) if lt < FADE else 1.0
                a_out = smooth((d - lt) / FADE) if (d - lt) < FADE else 1.0
                salpha = min(a_in, a_out)

                overlay = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
                cv.new(overlay)
                fn(lt, d)
                composite(base, overlay, salpha)
                break

        frame = base.convert("RGB").resize((W, H), Image.LANCZOS)
        writer.append_data(np.asarray(frame))
        if f % 30 == 0:
            print(f"  кадр {f}/{total_frames}  (t={t:4.1f}c)")

    writer.close()
    print(f"Готово → {OUT}")


if __name__ == "__main__":
    render()
