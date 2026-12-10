#!/usr/bin/env python3
"""Render the exact, silent WebUpgrade Pro explainer without a browser.

Uses the repository's licensed WOFF2 fonts through Pillow/FreeType and streams
antialiased RGB frames to ffmpeg. No screenshots, external assets or services.
"""

from __future__ import annotations

import argparse
from functools import lru_cache
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
W, H, FPS, DURATION, SS = 1280, 720, 24, 28, 2
BG = "#07121d"
PANEL = "#101f2b"
CYAN = "#38bdf8"
WHITE = "#f2f6f8"
MUTED = "#afbecb"


def rgb(hex_color: str, alpha: int = 255) -> tuple[int, int, int, int]:
    value = hex_color.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4)) + (alpha,)


def clamp(value: float) -> float:
    return max(0.0, min(1.0, value))


def ease(value: float) -> float:
    value = clamp(value)
    return value * value * (3 - 2 * value)


def progress(t: float, begin: float, end: float) -> float:
    return ease((t - begin) / (end - begin))


def between(t: float, begin: float, end: float, fade: float = 0.42) -> float:
    return progress(t, begin, begin + fade) * (1 - progress(t, end - fade, end))


@lru_cache(maxsize=100)
def font(size: int, weight: int = 500, mono: bool = False) -> ImageFont.FreeTypeFont:
    name = "jetbrains-mono.woff2" if mono else "inter-tight.woff2"
    result = ImageFont.truetype(str(ASSETS / "fonts" / name), size * SS)
    result.set_variation_by_axes([weight])
    return result


def blank(w: int = W, h: int = H) -> Image.Image:
    return Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))


def txt(image: Image.Image, x: float, y: float, value: str, size: int = 30,
        color: str = WHITE, weight: int = 500, mono: bool = False,
        opacity: float = 1, anchor: str = "lt") -> None:
    if opacity <= 0:
        return
    target = image if opacity >= 0.999 else Image.new("RGBA", image.size)
    ImageDraw.Draw(target).text((round(x * SS), round(y * SS)), value,
        font=font(size, weight, mono), fill=rgb(color, round(clamp(opacity) * 255)),
        anchor=anchor, stroke_width=0)
    if target is not image:
        image.alpha_composite(target)


def roundrect(image: Image.Image, box: tuple[float, float, float, float], radius: float,
              fill: str | None = None, outline: str | None = None,
              width: float = 1, opacity: float = 1) -> None:
    if opacity <= 0:
        return
    target = image if opacity >= 0.999 else Image.new("RGBA", image.size)
    ImageDraw.Draw(target).rounded_rectangle(tuple(round(v * SS) for v in box),
        radius=round(radius * SS),
        fill=rgb(fill, round(opacity * 255)) if fill else None,
        outline=rgb(outline, round(opacity * 255)) if outline else None,
        width=max(1, round(width * SS)))
    if target is not image:
        image.alpha_composite(target)


def line(image: Image.Image, coords: list[tuple[float, float]], color: str,
         width: float = 1, opacity: float = 1) -> None:
    if opacity <= 0:
        return
    target = image if opacity >= 0.999 else Image.new("RGBA", image.size)
    ImageDraw.Draw(target).line([(round(x * SS), round(y * SS)) for x, y in coords],
        fill=rgb(color, round(opacity * 255)), width=max(1, round(width * SS)), joint="curve")
    if target is not image:
        image.alpha_composite(target)


def compose(image: Image.Image, source: Image.Image, x: float = 0, y: float = 0,
            opacity: float = 1, scale: float = 1) -> None:
    if opacity <= 0:
        return
    layer = source
    if abs(scale - 1) > 0.001:
        layer = layer.resize((round(layer.width * scale), round(layer.height * scale)), Image.Resampling.LANCZOS)
    if opacity < 0.999:
        layer = layer.copy()
        layer.putalpha(layer.getchannel("A").point(lambda p: round(p * clamp(opacity))))
    image.alpha_composite(layer, (round(x * SS), round(y * SS)))


@lru_cache(maxsize=1)
def background() -> Image.Image:
    image = Image.new("RGBA", (W * SS, H * SS), rgb(BG))
    glow = blank()
    draw = ImageDraw.Draw(glow)
    draw.ellipse((560 * SS, 80 * SS, 1350 * SS, 690 * SS), fill=(14, 91, 128, 43))
    glow = glow.filter(ImageFilter.GaussianBlur(115 * SS))
    image.alpha_composite(glow)
    # Very quiet grid gives the continuing window a stable spatial setting.
    for x in range(736, 1280, 80):
        line(image, [(x, 114), (x, 620)], "#163345", opacity=0.25)
    for y in range(140, 640, 80):
        line(image, [(688, y), (1230, y)], "#163345", opacity=0.25)
    return image


def frame_brand(image: Image.Image, t: float) -> None:
    roundrect(image, (64, 47, 92, 75), 7, fill=CYAN)
    txt(image, 70, 52, "W", 18, BG, 800)
    txt(image, 104, 50, "WebUpgrade Pro", 22, WHITE, 650)
    roundrect(image, (1030, 45, 1216, 79), 17, outline="#325063")
    txt(image, 1123, 55, "Beispielablauf", 15, MUTED, 450, True, anchor="mt")
    line(image, [(64, 665), (1216, 665)], "#233744", 2)
    line(image, [(64, 665), (64 + 1152 * clamp(t / DURATION), 665)], CYAN, 2)


def checkmark(image: Image.Image, x: float, y: float, color: str = BG, size: float = 14) -> None:
    line(image, [(x, y + size * 0.5), (x + size * 0.37, y + size * 0.88),
                 (x + size, y)], color, 2.4)


def pointer(image: Image.Image, x: float, y: float, opacity: float = 1) -> None:
    points = [(x, y), (x + 1, y + 27), (x + 8, y + 21),
              (x + 14, y + 33), (x + 20, y + 30), (x + 14, y + 18),
              (x + 24, y + 17)]
    target = image if opacity >= 0.999 else Image.new("RGBA", image.size)
    draw = ImageDraw.Draw(target)
    draw.polygon([(round(a * SS), round(b * SS)) for a, b in points],
                 fill=rgb(WHITE, round(255 * opacity)))
    draw.line([(round(a * SS), round(b * SS)) for a, b in points + [points[0]]],
              fill=rgb(BG, round(255 * opacity)), width=2 * SS)
    if target is not image:
        image.alpha_composite(target)


def website_window(t: float) -> Image.Image:
    card = blank(560, 434)
    roundrect(card, (0.5, 0.5, 559.5, 433.5), 18, PANEL, "#3c5668", 1)
    # Browser chrome: deliberately a reserved example address, not a live site.
    for n in range(3):
        ImageDraw.Draw(card).ellipse(((19 + n * 14) * SS, 19 * SS,
                                      (25 + n * 14) * SS, 25 * SS), fill=rgb("#536879"))
    roundrect(card, (119, 11, 444, 34), 8, "#192e3e")
    txt(card, 281.5, 17, "atelier-nord.example", 12, MUTED, 450, True, anchor="mt")
    roundrect(card, (1, 45, 559, 433), 16, WHITE)
    ImageDraw.Draw(card).rectangle((SS, 45 * SS, 559 * SS, 62 * SS), fill=rgb(WHITE))
    txt(card, 30, 75, "ATELIER NORD", 20, BG, 750)
    txt(card, 530, 80, "Kontakt", 14, "#526675", 450, anchor="rt")
    line(card, [(30, 112), (530, 112)], "#d4dfe5")
    txt(card, 30, 143, "Öffnungszeiten", 34, BG, 650)

    new_hours = progress(t, 13.0, 13.75)
    preview = t >= 12.75
    approved = progress(t, 17.1, 17.45)
    roundrect(card, (30, 202, 530, 319), 12, "#e5edf2")
    if preview:
        roundrect(card, (30, 202, 530, 319), 12, outline=CYAN, width=2, opacity=0.75)
    txt(card, 48, 220, "Samstag", 18, "#425a6a", 550)
    txt(card, 48, 252, "09.00–", 43, BG, 650)
    time_x = 48 + ImageDraw.Draw(card).textlength("09.00–", font=font(43, 650)) / SS
    txt(card, time_x, 252 - 12 * new_hours, "12.00", 43, BG, 650, opacity=1 - new_hours)
    txt(card, time_x, 264 - 12 * new_hours, "16.00", 43, "#087fb0", 650, opacity=new_hours)

    if not preview:
        txt(card, 30, 357, "Aktuelle Website", 17, "#617584", 450)
        line(card, [(30, 392), (250, 392)], "#d4dfe5", 2)
    else:
        badge_color = "#dcecf4"
        roundrect(card, (30, 350, 168, 383), 16, badge_color)
        txt(card, 99, 360, "Vorschau" if approved < 0.5 else "Freigegeben", 14,
            "#176282", 600, anchor="mt")
        button_fill = "#26b6ed" if 16.8 < t < 17.35 else CYAN
        roundrect(card, (316, 344, 530, 391), 10, button_fill)
        if approved < 0.5:
            txt(card, 423, 357, "Freigeben", 20, BG, 650, anchor="mt")
        else:
            checkmark(card, 337, 360, BG, 14)
            txt(card, 437, 357, "Freigegeben", 19, BG, 650, anchor="mt")

    if 16.0 <= t <= 18.65:
        move = progress(t, 16.0, 16.9)
        px, py = 514 - 70 * move, 414 - 46 * move
        if t >= 17.1:
            ripple = clamp((t - 17.1) / 0.55)
            if ripple < 1:
                radius = 5 + ripple * 32
                ripple_layer = Image.new("RGBA", card.size)
                ImageDraw.Draw(ripple_layer).ellipse(((px - radius) * SS, (py - radius) * SS,
                                             (px + radius) * SS, (py + radius) * SS),
                    outline=rgb("#087fb0", round(130 * (1 - ripple))), width=2 * SS)
                card.alpha_composite(ripple_layer)
        pointer(card, px, py, 1 - progress(t, 18.2, 18.65))
    return card


def scene_intro(image: Image.Image, t: float) -> None:
    alpha = 1 - progress(t, 3.55, 4.1)
    layer = blank()
    reveal = progress(t, 0.2, 1.1)
    dy = 23 * (1 - reveal)
    txt(layer, 80, 212 + dy, "Ihre Website.", 75, WHITE, 650, opacity=reveal)
    txt(layer, 80, 299 + dy, "Ihre Kontrolle.", 75, CYAN, 650, opacity=reveal)
    sub = progress(t, 0.85, 1.65)
    txt(layer, 83, 416 + 12 * (1 - sub), "Mit KI selbst weiterentwickeln.", 28, MUTED, 450, opacity=sub)
    line(layer, [(83, 473), (83 + 96 * progress(t, 1.1, 2), 473)], CYAN, 3, reveal)
    compose(image, layer, opacity=alpha)


def scene_change(image: Image.Image, t: float) -> None:
    alpha = between(t, 3.65, 8.1)
    layer = blank()
    dy = 14 * (1 - progress(t, 3.65, 4.45))
    txt(layer, 83, 170 + dy, "IHRE WEBSITE IM ALLTAG", 15, MUTED, 450, True)
    txt(layer, 80, 228 + dy, "Ein Samstag.", 51, WHITE, 650)
    txt(layer, 80, 291 + dy, "Neue Öffnungszeiten.", 49, WHITE, 650)
    txt(layer, 83, 394 + dy, "Eine kleine Änderung.", 25, MUTED, 450)
    txt(layer, 83, 430 + dy, "Die Sie selbst anstossen können.", 25, MUTED, 450)
    compose(image, layer, opacity=alpha)


def typed_instruction(image: Image.Image, t: float) -> None:
    alpha = between(t, 7.65, 13.25)
    layer = blank()
    txt(layer, 83, 170, "IHRE ANWEISUNG", 15, MUTED, 450, True)
    txt(layer, 80, 220, "Ein Satz genügt.", 51, WHITE, 650)
    roundrect(layer, (80, 308, 582, 467), 16, PANEL, "#294454")
    line(layer, [(105, 334), (105, 440)], CYAN, 3)
    full_lines = ["Samstags neu bis", "16 Uhr geöffnet."]
    count = int(clamp((t - 8.25) / 2.75) * (len(full_lines[0]) + len(full_lines[1])))
    first = full_lines[0][:count]
    second = full_lines[1][:max(0, count - len(full_lines[0]))]
    txt(layer, 127, 339, first, 32, WHITE, 550)
    if second:
        txt(layer, 127, 385, second, 32, WHITE, 550)
    if 8.25 <= t <= 12.4 and (int(t * 2.6) % 2 == 0):
        shown = second if second else first
        cx = 127 + ImageDraw.Draw(layer).textlength(shown, font=font(32, 550)) / SS + 5
        cy = 387 if second else 341
        line(layer, [(cx, cy), (cx, cy + 31)], CYAN, 2)
    txt(layer, 83, 493, "Sie beschreiben. Die KI bereitet vor.", 22, MUTED, 450)
    compose(image, layer, opacity=alpha)


def scene_preview(image: Image.Image, t: float) -> None:
    alpha = between(t, 12.8, 19.3)
    layer = blank()
    txt(layer, 83, 170, "IHRE ENTSCHEIDUNG", 15, MUTED, 450, True)
    txt(layer, 80, 228, "Erst prüfen.", 56, WHITE, 650)
    txt(layer, 80, 296, "Dann freigeben.", 56, CYAN, 650)
    txt(layer, 83, 402, "Sie sehen die Änderung zuerst.", 25, MUTED, 450)
    txt(layer, 83, 440, "Sie geben den nächsten Schritt frei.", 25, MUTED, 450)
    compose(image, layer, opacity=alpha)


def key_icon(image: Image.Image, x: float, y: float) -> None:
    draw = ImageDraw.Draw(image)
    draw.ellipse((x * SS, y * SS, (x + 21) * SS, (y + 21) * SS), outline=rgb(CYAN), width=3 * SS)
    line(image, [(x + 18, y + 18), (x + 38, y + 38), (x + 44, y + 32)], CYAN, 3)
    line(image, [(x + 30, y + 30), (x + 36, y + 24)], CYAN, 3)


def code_icon(image: Image.Image, x: float, y: float) -> None:
    line(image, [(x + 11, y), (x, y + 17), (x + 11, y + 34)], CYAN, 3)
    line(image, [(x + 32, y), (x + 43, y + 17), (x + 32, y + 34)], CYAN, 3)
    line(image, [(x + 25, y - 2), (x + 18, y + 36)], CYAN, 3)


def open_lock_icon(image: Image.Image, x: float, y: float) -> None:
    roundrect(image, (x, y + 18, x + 38, y + 46), 6, outline=CYAN, width=3)
    draw = ImageDraw.Draw(image)
    draw.arc(((x + 11) * SS, (y - 6) * SS, (x + 40) * SS, (y + 24) * SS),
             170, 340, fill=rgb(CYAN), width=3 * SS)
    line(image, [(x + 18, y + 29), (x + 18, y + 35)], CYAN, 3)


def scene_ownership(image: Image.Image, t: float) -> None:
    out = 1 - progress(t, 23.65, 24.2)
    if not 18.7 <= t <= 24.2:
        return
    header = blank()
    txt(header, 96, 148, "DAS BLEIBT BEI IHNEN", 16, MUTED, 450, True)
    compose(image, header, opacity=progress(t, 19.0, 19.55) * out)
    rows = [("Eigene Zugänge.", key_icon, 236, 19.15),
            ("Ihr Website-Code.", code_icon, 355, 19.65),
            ("Kein Pflichtabo bei uns.", open_lock_icon, 474, 20.15)]
    for text, icon, y, start in rows:
        reveal = progress(t, start, start + 0.7)
        layer = blank()
        icon(layer, 102, y + 4)
        txt(layer, 180, y, text, 54, WHITE, 600)
        compose(image, layer, 0, 18 * (1 - reveal), reveal * out)


def scene_final(image: Image.Image, t: float) -> None:
    if t < 23.7:
        return
    reveal = progress(t, 23.7, 24.6)
    layer = blank()
    dy = 18 * (1 - reveal)
    roundrect(layer, (83, 177 + dy, 143, 237 + dy), 14, CYAN)
    txt(layer, 97, 190 + dy, "W", 36, BG, 800)
    txt(layer, 80, 277 + dy, "WebUpgrade Pro", 83, WHITE, 650)
    txt(layer, 83, 401 + dy, "Einmal aufgebaut. Selbst in der Hand.", 39, CYAN, 500)
    txt(layer, 85, 493 + dy, "webupgradepro.ch", 23, MUTED, 450, True)
    line(layer, [(85, 547), (85 + 84 * progress(t, 24.6, 25.5), 547)], CYAN, 3)
    compose(image, layer, opacity=reveal)


def render(t: float) -> Image.Image:
    image = background().copy()
    frame_brand(image, t)
    if t < 4.1:
        scene_intro(image, t)
    if 3.65 <= t <= 8.1:
        scene_change(image, t)
    if 7.65 <= t <= 13.25:
        typed_instruction(image, t)
    if 12.8 <= t <= 19.3:
        scene_preview(image, t)

    if t <= 19.35:
        arrival = progress(t, 0.65, 1.75)
        expanded = progress(t, 3.55, 4.3)
        scale = 0.865 + 0.135 * expanded
        exit_motion = progress(t, 18.8, 19.35)
        x = 730 - 74 * expanded + 38 * (1 - arrival) + 65 * exit_motion
        y = 186 - 10 * expanded + 18 * (1 - arrival)
        compose(image, website_window(t), x, y,
                arrival * (1 - exit_motion), scale)

    scene_ownership(image, t)
    scene_final(image, t)
    return image.convert("RGB").resize((W, H), Image.Resampling.LANCZOS)


def render_share_card() -> Image.Image:
    image = background().crop((0, 0, 1200 * SS, 630 * SS))
    roundrect(image, (64, 47, 92, 75), 7, fill=CYAN)
    txt(image, 70, 52, "W", 18, BG, 800)
    txt(image, 104, 50, "WebUpgrade Pro", 22, WHITE, 650)
    roundrect(image, (973, 45, 1136, 79), 17, outline="#325063")
    txt(image, 1054.5, 55, "Beispielablauf", 14, MUTED, 450, True, anchor="mt")
    txt(image, 80, 201, "Ihre Website.", 70, WHITE, 650)
    txt(image, 80, 283, "Ihre Kontrolle.", 70, CYAN, 650)
    txt(image, 83, 398, "Mit KI selbst weiterentwickeln.", 27, MUTED, 450)
    line(image, [(83, 454), (179, 454)], CYAN, 3)
    compose(image, website_window(2.8), 680, 164, scale=0.8)
    return image.convert("RGB").resize((1200, 630), Image.Resampling.LANCZOS)


VTT = """WEBVTT

00:00.000 --> 00:04.000
Ihre Website. Ihre Kontrolle.
Mit KI selbst weiterentwickeln.

00:04.000 --> 00:08.000
Ein Samstag. Neue Öffnungszeiten.
Beispielwebsite: Atelier Nord, bisher 09.00–12.00.

00:08.000 --> 00:13.000
Ihre Anweisung:
«Samstags neu bis 16 Uhr geöffnet.»

00:13.000 --> 00:17.100
Die Vorschau zeigt Samstag 09.00–16.00.
Erst prüfen. Dann freigeben.

00:17.100 --> 00:19.000
Die Änderung wird freigegeben.
Sie behalten die Entscheidung.

00:19.000 --> 00:24.000
Eigene Zugänge. Ihr Website-Code.
Kein Pflichtabo bei uns.

00:24.000 --> 00:28.000
WebUpgrade Pro – webupgradepro.ch
Einmal aufgebaut. Selbst in der Hand.
"""


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--qa-dir", type=Path)
    args = parser.parse_args()
    ASSETS.mkdir(parents=True, exist_ok=True)
    video = ASSETS / "website-control.mp4"
    poster = ASSETS / "website-control-poster.webp"
    captions = ASSETS / "website-control.vtt"
    share_card = ASSETS / "share-card.png"

    render(2.8).save(poster, "WEBP", quality=90, method=6)
    captions.write_text(VTT, encoding="utf-8")
    render_share_card().save(share_card, "PNG", optimize=True)

    if args.qa_dir:
        args.qa_dir.mkdir(parents=True, exist_ok=True)
        sheet = Image.new("RGB", (1280, 3 * 360), BG)
        for i, timestamp in enumerate([2.8, 6.0, 11.5, 15.6, 17.9, 26.0]):
            still = render(timestamp).resize((640, 360), Image.Resampling.LANCZOS)
            sheet.paste(still, ((i % 2) * 640, (i // 2) * 360))
        sheet.save(args.qa_dir / "explainer-contactsheet.jpg", quality=94)
        render(15.6).save(args.qa_dir / "explainer-preview-frame.png")
        render(21.7).save(args.qa_dir / "explainer-ownership-frame.png")

    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
               "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24",
               "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-an",
               "-c:v", "libx264", "-preset", "slow", "-crf", "24",
               "-pix_fmt", "yuv420p", "-movflags", "+faststart",
               "-metadata", "title=Ihre Website. Ihre Kontrolle.",
               "-metadata", "comment=Beispielablauf, stumme Motion-Grafik",
               str(video)]
    encoder = subprocess.Popen(command, stdin=subprocess.PIPE)
    assert encoder.stdin is not None
    try:
        for frame in range(FPS * DURATION):
            encoder.stdin.write(render(frame / FPS).tobytes())
            if frame % (FPS * 4) == 0:
                print(f"Rendered {frame // FPS}/{DURATION} seconds", flush=True)
    finally:
        encoder.stdin.close()
    if encoder.wait() != 0:
        raise RuntimeError("ffmpeg did not finish successfully")
    print(f"Video: {video} ({video.stat().st_size} bytes)")
    print(f"Poster: {poster} ({poster.stat().st_size} bytes)")
    print(f"Captions: {captions} ({captions.stat().st_size} bytes)")
    print(f"Share card: {share_card} ({share_card.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
