import gc
import json
import math
import os
import struct
import subprocess
import sys
import tempfile
import textwrap
import wave
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps


THEMES = {
    "modern_mint": {
        "grad_rgb": (10, 18, 34),       # Deep Architectural Navy-Slate
        "pill_bg": (5, 150, 105, 245),
        "pill_fg": (255, 255, 255, 255),
        "accent": (110, 231, 183, 255),
        "badge_bg": (6, 78, 59, 235),
        "badge_border": (52, 211, 153, 255),
        "chip_bg": (15, 23, 42, 220),
        "chip_fg": (236, 253, 245, 255),
        "cta_bg": (16, 185, 129, 255),
        "cta_fg": (255, 255, 255, 255),
        "frame_border": (110, 231, 183, 75),
    },
    "luxury_dark": {
        "grad_rgb": (14, 16, 24),
        "pill_bg": (180, 83, 9, 245),
        "pill_fg": (255, 251, 235, 255),
        "accent": (252, 211, 77, 255),
        "badge_bg": (17, 24, 39, 238),
        "badge_border": (251, 191, 36, 255),
        "chip_bg": (17, 24, 39, 225),
        "chip_fg": (254, 243, 199, 255),
        "cta_bg": (245, 158, 11, 255),
        "cta_fg": (15, 23, 42, 255),
        "frame_border": (251, 191, 36, 80),
    },
    "bold_offer": {
        "grad_rgb": (4, 47, 46),
        "pill_bg": (225, 29, 72, 245),
        "pill_fg": (255, 255, 255, 255),
        "accent": (167, 243, 208, 255),
        "badge_bg": (2, 44, 34, 238),
        "badge_border": (110, 231, 183, 255),
        "chip_bg": (2, 44, 34, 225),
        "chip_fg": (255, 255, 255, 255),
        "cta_bg": (255, 255, 255, 255),
        "cta_fg": (6, 78, 59, 255),
        "frame_border": (167, 243, 208, 85),
    },
}


def load_font(size: int, bold: bool = False):
    candidates = (
        [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
            r"C:\Windows\Fonts\calibrib.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        ]
        if bold
        else [
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arial.ttf",
            r"C:\Windows\Fonts\calibri.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
    )
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def safe_text(s: str) -> str:
    cleaned = (s or "").strip()
    cleaned = (
        cleaned.replace("\u20b9", "Rs. ")
        .replace("₹", "Rs. ")
        .replace("â‚¹", "Rs. ")
        .replace("â€¢", " | ")
        .replace("•", " | ")
        .replace("—", "-")
        .replace("–", "-")
    )
    return " ".join(cleaned.split())


def text_width(draw: ImageDraw.ImageDraw, txt: str, font) -> int:
    bbox = draw.textbbox((0, 0), txt, font=font)
    return max(0, int(bbox[2] - bbox[0]))


def draw_text_with_shadow(
    draw: ImageDraw.ImageDraw,
    xy: tuple[int, int],
    txt: str,
    font,
    fill,
    shadow_fill=(0, 0, 0, 170),
    offset: tuple[int, int] = (2, 3),
):
    x, y = xy
    draw.text((x + offset[0], y + offset[1]), txt, font=font, fill=shadow_fill)
    draw.text((x, y), txt, font=font, fill=fill)


def draw_rounded_rect_alpha(base_rgba: Image.Image, xy, radius: int, fill, outline=None, width: int = 1) -> Image.Image:
    layer = Image.new("RGBA", base_rgba.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)
    return Image.alpha_composite(base_rgba, layer)


def enhance_photo(photo: Image.Image) -> Image.Image:
    photo = ImageEnhance.Contrast(photo).enhance(1.06)
    photo = ImageEnhance.Color(photo).enhance(1.08)
    photo = ImageEnhance.Sharpness(photo).enhance(1.1)
    return photo


def render_split_card(
    width: int,
    height: int,
    bg_path: str,
    tag_label: str,
    brand_line: str,
    property_title: str,
    spec_badge: str,
    headline: str,
    subheadline: str,
    cta: str,
    highlights: list[str],
) -> Image.Image:
    photo_h = int(height * 0.50)
    if bg_path and os.path.exists(bg_path):
        photo = ImageOps.fit(Image.open(bg_path).convert("RGB"), (width, photo_h), method=Image.Resampling.LANCZOS)
        photo = enhance_photo(photo)
    else:
        photo = Image.new("RGB", (width, photo_h), (15, 23, 42))

    # Subtle top gradient on photo so tag pill pops
    photo_rgba = photo.convert("RGBA")
    top_grad = Image.new("RGBA", (width, photo_h), (0, 0, 0, 0))
    tg_draw = ImageDraw.Draw(top_grad)
    for y in range(min(180, photo_h)):
        a = int(145 * (1 - y / 180))
        tg_draw.line([(0, y), (width, y)], fill=(10, 18, 34, a))
    photo_rgba = Image.alpha_composite(photo_rgba, top_grad)

    canvas = Image.new("RGBA", (width, height), (248, 250, 252, 255))
    canvas.paste(photo_rgba.convert("RGB"), (0, 0))

    margin = 64
    f_tag = load_font(21, bold=True)
    f_brand = load_font(22, bold=True)
    f_title = load_font(34, bold=True)
    f_badge = load_font(23, bold=True)
    f_head = load_font(44, bold=True)
    f_sub = load_font(26, bold=False)
    f_chip = load_font(19, bold=True)
    f_cta = load_font(26, bold=True)

    tmp_draw = ImageDraw.Draw(canvas)
    tag_txt = safe_text(tag_label)
    tag_w = max(230, text_width(tmp_draw, tag_txt, f_tag) + 52)
    canvas = draw_rounded_rect_alpha(canvas, [margin, 40, margin + tag_w, 90], 25, fill=(5, 150, 105, 240))

    # Crisp architectural white bottom card with emerald accent strip
    card_top = photo_h - 34
    canvas = draw_rounded_rect_alpha(canvas, [0, card_top, width, height], 34, fill=(255, 255, 255, 255))

    draw = ImageDraw.Draw(canvas)
    draw.text((margin + 26, 52), tag_txt, font=f_tag, fill=(255, 255, 255, 255))

    # Accent vertical bar beside header
    draw.rounded_rectangle([margin, card_top + 32, margin + 8, card_top + 104], radius=4, fill=(16, 185, 129, 255))
    draw.text((margin + 22, card_top + 30), safe_text(brand_line)[:52], font=f_brand, fill=(5, 150, 105, 255))
    draw.text((margin + 22, card_top + 62), safe_text(property_title)[:36], font=f_title, fill=(15, 23, 42, 255))

    head_lines = textwrap.wrap(safe_text(headline), width=28)[:2]
    y_cursor = card_top + 122
    for line in head_lines:
        draw.text((margin, y_cursor), line, font=f_head, fill=(15, 23, 42, 255))
        y_cursor += 54

    spec_txt = safe_text(spec_badge)[:54]
    spec_w = min(width - 2 * margin, text_width(draw, spec_txt, f_badge) + 34)
    draw.rounded_rectangle(
        [margin, y_cursor + 6, margin + spec_w, y_cursor + 48],
        radius=12,
        fill=(236, 253, 245, 255),
        outline=(110, 231, 183, 255),
        width=2,
    )
    draw.text((margin + 17, y_cursor + 14), spec_txt, font=f_badge, fill=(6, 95, 70, 255))
    y_cursor += 64

    sub_lines = textwrap.wrap(safe_text(subheadline), width=46)[:2]
    for line in sub_lines:
        draw.text((margin, y_cursor), line, font=f_sub, fill=(71, 85, 105, 255))
        y_cursor += 35

    chip_y = y_cursor + 10
    cur_x = margin
    if chip_y < height - 155:
        for chip in highlights[:3]:
            txt = safe_text(chip)[:20]
            if not txt:
                continue
            cw = text_width(draw, txt, f_chip) + 30
            if cur_x + cw > width - margin:
                break
            draw.rounded_rectangle(
                [cur_x, chip_y, cur_x + cw, chip_y + 36],
                radius=18,
                fill=(241, 245, 249, 255),
                outline=(203, 213, 225, 255),
                width=1,
            )
            draw.text((cur_x + 15, chip_y + 7), txt, font=f_chip, fill=(30, 41, 59, 255))
            cur_x += cw + 10

    cta_y = height - 116
    draw.rounded_rectangle([margin, cta_y, width - margin, cta_y + 78], radius=18, fill=(15, 23, 42, 255))
    draw.text((margin + 28, cta_y + 22), f"{safe_text(cta)[:42]}  ->", font=f_cta, fill=(255, 255, 255, 255))

    return canvas.convert("RGB")


def build_background_layer(width: int, height: int, bg_path: str, theme: dict) -> Image.Image:
    gr, gg, gb = theme["grad_rgb"]
    if bg_path and os.path.exists(bg_path):
        base = Image.open(bg_path).convert("RGB")
        base = ImageOps.fit(base, (width, height), method=Image.Resampling.LANCZOS)
        base = enhance_photo(base)
    else:
        base = Image.new("RGB", (width, height), (gr, gg, gb))

    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ov_draw = ImageDraw.Draw(overlay)
    for y in range(height):
        ratio = y / height
        if ratio < 0.24:
            alpha = int(175 - ratio * 220)
        elif ratio < 0.44:
            alpha = 105
        else:
            alpha = int(105 + (ratio - 0.44) * 245)
        alpha = max(80, min(244, alpha))
        ov_draw.line([(0, y), (width, y)], fill=(gr, gg, gb, alpha))

    return Image.alpha_composite(base.convert("RGBA"), overlay)


def build_foreground_overlay(
    width: int,
    height: int,
    tag_label: str,
    brand_line: str,
    property_title: str,
    spec_badge: str,
    headline: str,
    subheadline: str,
    cta: str,
    theme: dict,
    highlights: list[str] | None = None,
    scene_progress: tuple[int, int] | None = None,
) -> Image.Image:
    is_reel = height > width
    composed = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    measure = ImageDraw.Draw(composed)

    margin = 54 if width <= 760 else 72
    scale = width / 1080.0
    f_tag = load_font(max(18, int((22 if not is_reel else 24) * scale)), bold=True)
    f_brand = load_font(max(19, int((24 if not is_reel else 27) * scale)), bold=True)
    f_title = load_font(max(24, int((34 if not is_reel else 37) * scale)), bold=True)
    f_badge = load_font(max(18, int((24 if not is_reel else 26) * scale)), bold=True)
    f_head = load_font(max(36, int((54 if not is_reel else 60) * scale)), bold=True)
    f_sub = load_font(max(21, int((28 if not is_reel else 32) * scale)), bold=False)
    f_chip = load_font(max(15, int(20 * scale)), bold=True)
    f_cta = load_font(max(21, int((28 if not is_reel else 30) * scale)), bold=True)

    # Architectural subtle inner frame
    inset = int(28 * scale)
    composed = draw_rounded_rect_alpha(
        composed,
        [inset, inset, width - inset, height - inset],
        int(24 * scale),
        fill=(0, 0, 0, 0),
        outline=theme.get("frame_border", (255, 255, 255, 55)),
        width=2,
    )

    # Top Pill
    tag_txt = safe_text(tag_label)
    tag_h = int(52 * scale)
    tag_top = int(60 * scale)
    tag_w = max(int(240 * scale), text_width(measure, tag_txt, f_tag) + int(52 * scale))
    composed = draw_rounded_rect_alpha(
        composed,
        [margin, tag_top, margin + tag_w, tag_top + tag_h],
        tag_h // 2,
        fill=theme["pill_bg"],
    )

    # Reel scene progress bars
    if scene_progress is not None:
        idx, total = scene_progress
        bar_y = int(242 * (height / 1920.0))
        gap = int(10 * scale)
        bar_w = (width - 2 * margin - gap * (total - 1)) // max(1, total)
        for i in range(total):
            x0 = margin + i * (bar_w + gap)
            color = theme["accent"] if i <= idx else (255, 255, 255, 85)
            composed = draw_rounded_rect_alpha(composed, [x0, bar_y, x0 + bar_w, bar_y + int(7 * scale)], 4, fill=color)

    head_lines = textwrap.wrap(safe_text(headline), width=19 if is_reel else 24)[:3]
    head_y = int(height * 0.48) if not is_reel else int(height * 0.45)

    # Spec badge box
    badge_text = safe_text(spec_badge)[:54]
    badge_w = min(width - 2 * margin, text_width(measure, badge_text, f_badge) + int(48 * scale))
    badge_top = head_y - int(88 * scale)
    badge_bottom = head_y - int(28 * scale)
    composed = draw_rounded_rect_alpha(
        composed,
        [margin, badge_top, margin + badge_w, badge_bottom],
        int(14 * scale),
        fill=theme["badge_bg"],
        outline=theme["badge_border"],
        width=2,
    )

    line_step = int((72 if is_reel else 64) * scale)
    sub_y = head_y + len(head_lines) * line_step + int(16 * scale)
    sub_lines = textwrap.wrap(safe_text(subheadline), width=32 if is_reel else 42)[:2]

    # Accent vertical bar alongside headline
    head_block_h = max(line_step, len(head_lines) * line_step - int(10 * scale))
    composed = draw_rounded_rect_alpha(
        composed,
        [margin, head_y + int(6 * scale), margin + int(8 * scale), head_y + head_block_h],
        4,
        fill=theme["accent"],
    )

    # Amenity chips (posts)
    chip_positions: list[tuple[int, int, str]] = []
    if not is_reel and highlights:
        chip_y = sub_y + len(sub_lines) * int(38 * scale) + int(16 * scale)
        if chip_y < height - int(210 * scale):
            cur_x = margin
            for chip in highlights[:3]:
                txt = safe_text(chip)[:20]
                if not txt:
                    continue
                cw = text_width(measure, txt, f_chip) + int(32 * scale)
                if cur_x + cw > width - margin:
                    break
                composed = draw_rounded_rect_alpha(
                    composed,
                    [cur_x, chip_y, cur_x + cw, chip_y + int(38 * scale)],
                    int(19 * scale),
                    fill=theme["chip_bg"],
                    outline=theme["accent"],
                    width=2,
                )
                chip_positions.append((cur_x + int(16 * scale), chip_y + int(8 * scale), txt))
                cur_x += cw + int(10 * scale)

    # Bottom CTA bar
    cta_h = int(88 * scale)
    cta_y = height - int(160 * scale)
    composed = draw_rounded_rect_alpha(composed, [margin, cta_y, width - margin, cta_y + cta_h], int(20 * scale), fill=theme["cta_bg"])

    draw = ImageDraw.Draw(composed)
    draw.text((margin + int(26 * scale), tag_top + int(12 * scale)), tag_txt, font=f_tag, fill=theme["pill_fg"])
    draw_text_with_shadow(draw, (margin, int(138 * scale)), safe_text(brand_line)[:52], font=f_brand, fill=(236, 253, 245, 255))
    draw_text_with_shadow(draw, (margin, int(178 * scale)), safe_text(property_title)[:38], font=f_title, fill=theme["accent"])
    draw.text((margin + int(24 * scale), badge_top + int(14 * scale)), badge_text, font=f_badge, fill=(236, 253, 245, 255))

    text_x = margin + int(22 * scale)
    for i, line in enumerate(head_lines):
        draw_text_with_shadow(draw, (text_x, head_y + i * line_step), line, font=f_head, fill=(255, 255, 255, 255))

    for i, line in enumerate(sub_lines):
        draw_text_with_shadow(draw, (margin, sub_y + i * int(39 * scale)), line, font=f_sub, fill=(226, 232, 240, 255))

    for cx, cy, ctxt in chip_positions:
        draw.text((cx, cy), ctxt, font=f_chip, fill=theme["chip_fg"])

    draw.text((margin + int(28 * scale), cta_y + int(25 * scale)), f"{safe_text(cta)[:40]} ->", font=f_cta, fill=theme["cta_fg"])
    return composed


def render_frame(
    width: int,
    height: int,
    bg_path: str,
    tag_label: str,
    brand_line: str,
    property_title: str,
    spec_badge: str,
    headline: str,
    subheadline: str,
    cta: str,
    template_style: str = "modern_mint",
    highlights: list[str] | None = None,
    scene_progress: tuple[int, int] | None = None,
) -> Image.Image:
    is_reel = height > width
    if not is_reel and template_style == "split_card":
        return render_split_card(
            width,
            height,
            bg_path,
            tag_label,
            brand_line,
            property_title,
            spec_badge,
            headline,
            subheadline,
            cta,
            highlights or [],
        )

    theme = THEMES.get(template_style, THEMES["modern_mint"])
    bg = build_background_layer(width, height, bg_path, theme)
    fg = build_foreground_overlay(
        width,
        height,
        tag_label,
        brand_line,
        property_title,
        spec_badge,
        headline,
        subheadline,
        cta,
        theme,
        highlights,
        scene_progress,
    )
    return Image.alpha_composite(bg, fg).convert("RGB")


def generate_ambient_wav(out_wav: str, duration_sec: float):
    """Generates a gentle, warm low-passed electric-piano lo-fi arpeggio track (no harsh buzz)."""
    sample_rate = 44100
    total_samples = int(sample_rate * duration_sec)
    # Warm lo-fi progression (lower, soothing octave: Cmaj9 -> Am7 -> Fmaj9 -> G6)
    chords = [
        [130.81, 196.00, 246.94, 293.66, 329.63],  # Cmaj9
        [110.00, 164.81, 196.00, 246.94, 261.63],  # Am9
        [174.61, 220.00, 261.63, 329.63, 392.00],  # Fmaj9
        [196.00, 246.94, 293.66, 329.63, 392.00],  # G6
    ]

    note_step = 0.65
    chord_dur = max(2.6, duration_sec / len(chords))
    # Precompute plucked note events: (start_sec, freq, pan_l, pan_r, amp)
    events = []
    t_cur = 0.0
    step_idx = 0
    while t_cur < duration_sec:
        c_idx = min(len(chords) - 1, int(t_cur / chord_dur))
        notes = chords[c_idx]
        freq = notes[step_idx % len(notes)]
        pan = 0.35 + 0.3 * ((step_idx % 3) / 2.0)
        events.append((t_cur, freq, 1.0 - pan * 0.4, 0.6 + pan * 0.4, 0.24))
        # Add soft root bass swell at the start of each chord
        if step_idx % 4 == 0:
            events.append((t_cur, notes[0], 0.85, 0.85, 0.32))
        t_cur += note_step
        step_idx += 1

    lp_l = 0.0
    lp_r = 0.0
    alpha = 0.11  # Smooth warm low-pass filter

    with wave.open(out_wav, "w") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        chunk = bytearray()
        ev_start_idx = 0
        for n in range(total_samples):
            t = n / sample_rate
            master_env = min(1.0, t / 0.6) * min(1.0, (duration_sec - t) / 1.0)
            while ev_start_idx < len(events) and events[ev_start_idx][0] + 2.8 < t:
                ev_start_idx += 1

            raw_l = 0.0
            raw_r = 0.0
            for j in range(ev_start_idx, len(events)):
                st, freq, pl, pr, amp = events[j]
                if st > t:
                    break
                dt = t - st
                env = (1.0 - math.exp(-dt * 42.0)) * math.exp(-dt * 1.95)
                tone = (
                    math.sin(2.0 * math.pi * freq * dt)
                    + 0.22 * math.sin(2.0 * math.pi * (freq * 2.0) * dt) * math.exp(-dt * 3.5)
                ) * env * amp
                raw_l += tone * pl
                raw_r += tone * pr

            lp_l += alpha * (raw_l - lp_l)
            lp_r += alpha * (raw_r - lp_r)
            s_l = int(max(-1.0, min(1.0, lp_l * 0.55 * master_env)) * 32767)
            s_r = int(max(-1.0, min(1.0, lp_r * 0.55 * master_env)) * 32767)
            chunk.extend(struct.pack("<hh", s_l, s_r))
            if len(chunk) >= 16384:
                wf.writeframes(chunk)
                chunk.clear()
        if chunk:
            wf.writeframes(chunk)


def main():
    raw_bytes = sys.stdin.buffer.read()
    payload = json.loads(raw_bytes.decode("utf-8"))
    content_type = payload.get("contentType", "post")
    is_reel = content_type == "reel"
    is_plot = payload.get("propertyType") == "plot"

    template_style = payload.get("templateStyle", "modern_mint")
    aspect_ratio = payload.get("aspectRatio", "1:1")
    audio_mode = payload.get("audioMode", "ambient")
    highlights = payload.get("highlights") or []

    tag_label = "RESIDENTIAL & NA PLOTS" if is_plot else "MODERN FLATS"
    brand_line = f"{payload.get('businessName', 'Vivek Enterprises').upper()} | {payload.get('location', '')}"
    property_title = payload.get("propertyTitle", "Featured Property")
    spec_badge = payload.get("specBadge", "")
    headline = payload.get("headline", property_title)
    subheadline = payload.get("subheadline", "")
    cta = payload.get("cta", "DM 'INFO' for Brochure & Tour")
    bg_path = payload.get("bgImagePath", "")
    reel_bg_paths = payload.get("reelBgPaths") or ([bg_path] if bg_path else [])
    out_image_path = payload["outImagePath"]
    out_video_path = payload.get("outVideoPath")

    os.makedirs(os.path.dirname(out_image_path), exist_ok=True)

    width = 1080
    height = 1920 if is_reel else (1350 if aspect_ratio == "4:5" else 1080)

    cover = render_frame(
        width=width,
        height=height,
        bg_path=bg_path,
        tag_label=tag_label,
        brand_line=brand_line,
        property_title=property_title,
        spec_badge=spec_badge,
        headline=headline,
        subheadline=subheadline,
        cta=cta,
        template_style=template_style,
        highlights=highlights,
        scene_progress=(0, max(1, len(payload.get("scenes") or []))) if is_reel else None,
    )
    cover.save(out_image_path, format="JPEG", quality=92)
    cover.close()
    del cover
    gc.collect()

    video_ok = False
    if is_reel and out_video_path:
        try:
            import imageio_ffmpeg

            ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
            scenes = payload.get("scenes") or [
                {"durationSec": "0-3s", "overlayText": headline, "voiceover": subheadline},
                {"durationSec": "3-6s", "overlayText": spec_badge, "voiceover": subheadline},
                {"durationSec": "6-9s", "overlayText": cta, "voiceover": property_title},
            ]
            scene_dur = 3.0
            fps = 24
            frames_per_scene = int(scene_dur * fps)
            total_dur = len(scenes) * scene_dur
            theme = THEMES.get(template_style, THEMES["modern_mint"])

            with tempfile.TemporaryDirectory() as tmpdir:
                scene_clips = []
                for idx, sc in enumerate(scenes):
                    sc_bg = reel_bg_paths[idx % len(reel_bg_paths)] if reel_bg_paths else bg_path
                    bg_img = build_background_layer(720, 1280, sc_bg, theme).convert("RGB")
                    fg_img = build_foreground_overlay(
                        width=720,
                        height=1280,
                        tag_label=f"REEL | {sc.get('durationSec', '')}",
                        brand_line=brand_line,
                        property_title=property_title,
                        spec_badge=spec_badge,
                        headline=sc.get("overlayText") or headline,
                        subheadline=sc.get("voiceover") or subheadline,
                        cta=cta,
                        theme=theme,
                        highlights=highlights,
                        scene_progress=(idx, len(scenes)),
                    )
                    bg_file = os.path.join(tmpdir, f"bg_{idx:02d}.jpg")
                    fg_file = os.path.join(tmpdir, f"fg_{idx:02d}.png")
                    scene_mp4 = os.path.join(tmpdir, f"scene_{idx:02d}.mp4")
                    bg_img.save(bg_file, format="JPEG", quality=90)
                    fg_img.save(fg_file, format="PNG")
                    bg_img.close()
                    fg_img.close()
                    del bg_img, fg_img
                    gc.collect()

                    zoom_expr = (
                        "min(zoom+0.0014,1.10)"
                        if idx % 2 == 0
                        else "if(lte(zoom,1.0),1.10,max(1.0,zoom-0.0014))"
                    )
                    fade_filters = []
                    if idx > 0:
                        fade_filters.append("fade=t=in:st=0:d=0.25")
                    if idx < len(scenes) - 1:
                        fade_filters.append(f"fade=t=out:st={scene_dur - 0.25:.2f}:d=0.25")
                    fade_chain = ("," + ",".join(fade_filters)) if fade_filters else ""

                    # Encode one scene at a time with -threads 1 to keep peak RAM minimal on 512MB hosts
                    scene_filter = (
                        f"[0:v]scale=792:1408,zoompan=z='{zoom_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
                        f"d={frames_per_scene}:s=720x1280:fps={fps}[z];"
                        f"[z][1:v]overlay=0:0:shortest=1{fade_chain},format=yuv420p[vout]"
                    )
                    scene_cmd = [
                        ffmpeg_exe,
                        "-y",
                        "-threads",
                        "1",
                        "-i",
                        bg_file,
                        "-loop",
                        "1",
                        "-t",
                        str(scene_dur),
                        "-i",
                        fg_file,
                        "-filter_complex",
                        scene_filter,
                        "-map",
                        "[vout]",
                        "-an",
                        "-c:v",
                        "libx264",
                        "-preset",
                        "superfast",
                        "-crf",
                        "26",
                        "-maxrate",
                        "1400k",
                        "-bufsize",
                        "700k",
                        "-r",
                        str(fps),
                        scene_mp4,
                    ]
                    sc_proc = subprocess.run(scene_cmd, capture_output=True, text=True, timeout=45)
                    for tmp_img in (bg_file, fg_file):
                        if os.path.exists(tmp_img):
                            os.remove(tmp_img)
                    if sc_proc.returncode != 0 or not os.path.exists(scene_mp4):
                        raise RuntimeError(f"Scene {idx} encode failed: {sc_proc.stderr[-300:]}")
                    scene_clips.append(scene_mp4)

                concat_txt = os.path.join(tmpdir, "concat.txt")
                with open(concat_txt, "w", encoding="utf-8") as cf:
                    for clip_path in scene_clips:
                        safe_clip = clip_path.replace("\\", "/").replace("'", "'\\''")
                        cf.write(f"file '{safe_clip}'\n")

                if audio_mode == "ambient":
                    audio_file = os.path.join(tmpdir, "ambient.wav")
                    generate_ambient_wav(audio_file, total_dur + 0.3)
                    audio_args = ["-i", audio_file]
                else:
                    audio_args = ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"]

                os.makedirs(os.path.dirname(out_video_path), exist_ok=True)
                mux_cmd = [
                    ffmpeg_exe,
                    "-y",
                    "-threads",
                    "1",
                    "-f",
                    "concat",
                    "-safe",
                    "0",
                    "-i",
                    concat_txt,
                    *audio_args,
                    "-map",
                    "0:v",
                    "-map",
                    "1:a",
                    "-c:v",
                    "copy",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "96k",
                    "-shortest",
                    "-movflags",
                    "+faststart",
                    out_video_path,
                ]
                proc = subprocess.run(mux_cmd, capture_output=True, text=True, timeout=45)
                if proc.returncode == 0 and os.path.exists(out_video_path):
                    video_ok = True
                else:
                    sys.stderr.write(proc.stderr[-500:] + "\n")
        except Exception as exc:
            sys.stderr.write(f"MP4 render warning: {exc}\n")

    print(json.dumps({"image": out_image_path, "video": out_video_path if video_ok else None}))


if __name__ == "__main__":
    main()
