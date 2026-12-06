import json
import math
import os
import struct
import subprocess
import sys
import tempfile
import textwrap
import wave
from PIL import Image, ImageDraw, ImageFont, ImageOps


THEMES = {
    "modern_mint": {
        "grad_rgb": (15, 23, 42),       # Deep Architectural Slate
        "pill_bg": (5, 150, 105, 255),
        "pill_fg": (255, 255, 255, 255),
        "accent": (110, 231, 183, 255),
        "badge_bg": (6, 78, 59, 235),
        "badge_border": (52, 211, 153, 255),
        "chip_bg": (15, 23, 42, 215),
        "chip_fg": (236, 253, 245, 255),
        "cta_bg": (16, 185, 129, 255),
        "cta_fg": (255, 255, 255, 255),
    },
    "luxury_dark": {
        "grad_rgb": (17, 24, 39),
        "pill_bg": (217, 119, 6, 255),
        "pill_fg": (255, 255, 255, 255),
        "accent": (252, 211, 77, 255),
        "badge_bg": (15, 23, 42, 235),
        "badge_border": (251, 191, 36, 255),
        "chip_bg": (17, 24, 39, 220),
        "chip_fg": (254, 243, 199, 255),
        "cta_bg": (251, 191, 36, 255),
        "cta_fg": (15, 23, 42, 255),
    },
    "bold_offer": {
        "grad_rgb": (6, 78, 59),
        "pill_bg": (244, 63, 94, 255),
        "pill_fg": (255, 255, 255, 255),
        "accent": (167, 243, 208, 255),
        "badge_bg": (2, 44, 34, 235),
        "badge_border": (110, 231, 183, 255),
        "chip_bg": (2, 44, 34, 220),
        "chip_fg": (255, 255, 255, 255),
        "cta_bg": (255, 255, 255, 255),
        "cta_fg": (6, 78, 59, 255),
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
    # Fix any accidental mojibake and normalize symbols so Windows TTF fonts always render cleanly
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


def draw_rounded_rect_alpha(base_rgba: Image.Image, xy, radius: int, fill, outline=None, width: int = 1) -> Image.Image:
    layer = Image.new("RGBA", base_rgba.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)
    return Image.alpha_composite(base_rgba, layer)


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
    photo_h = int(height * 0.52)
    if bg_path and os.path.exists(bg_path):
        photo = ImageOps.fit(Image.open(bg_path).convert("RGB"), (width, photo_h), method=Image.Resampling.LANCZOS)
    else:
        photo = Image.new("RGB", (width, photo_h), (15, 23, 42))

    canvas = Image.new("RGBA", (width, height), (248, 250, 252, 255))
    canvas.paste(photo, (0, 0))

    margin = 64
    f_tag = load_font(22, bold=True)
    f_brand = load_font(24, bold=True)
    f_title = load_font(36, bold=True)
    f_badge = load_font(25, bold=True)
    f_head = load_font(46, bold=True)
    f_sub = load_font(27, bold=False)
    f_chip = load_font(20, bold=True)
    f_cta = load_font(28, bold=True)

    # Top pill on photo (composited cleanly)
    tmp_draw = ImageDraw.Draw(canvas)
    tag_txt = safe_text(tag_label)
    tag_w = max(240, text_width(tmp_draw, tag_txt, f_tag) + 56)
    canvas = draw_rounded_rect_alpha(canvas, [margin, 44, margin + tag_w, 96], 26, fill=(5, 150, 105, 240))

    # Bottom white card
    card_top = photo_h - 36
    canvas = draw_rounded_rect_alpha(canvas, [0, card_top, width, height], 36, fill=(255, 255, 255, 255))

    draw = ImageDraw.Draw(canvas)
    draw.text((margin + 28, 56), tag_txt, font=f_tag, fill=(255, 255, 255, 255))

    draw.text((margin, card_top + 32), safe_text(brand_line)[:50], font=f_brand, fill=(5, 150, 105, 255))
    draw.text((margin, card_top + 66), safe_text(property_title)[:36], font=f_title, fill=(15, 23, 42, 255))

    head_lines = textwrap.wrap(safe_text(headline), width=28)[:2]
    y_cursor = card_top + 120
    for line in head_lines:
        draw.text((margin, y_cursor), line, font=f_head, fill=(15, 23, 42, 255))
        y_cursor += 56

    draw.text((margin, y_cursor + 6), safe_text(spec_badge)[:54], font=f_badge, fill=(5, 150, 105, 255))
    y_cursor += 48

    sub_lines = textwrap.wrap(safe_text(subheadline), width=46)[:2]
    for line in sub_lines:
        draw.text((margin, y_cursor), line, font=f_sub, fill=(71, 85, 105, 255))
        y_cursor += 36

    # Amenity chips (solid mint tint + dark emerald text)
    chip_y = y_cursor + 12
    cur_x = margin
    for chip in highlights[:3]:
        txt = safe_text(chip)[:20]
        if not txt:
            continue
        cw = text_width(draw, txt, f_chip) + 34
        if cur_x + cw > width - margin:
            break
        draw.rounded_rectangle([cur_x, chip_y, cur_x + cw, chip_y + 38], radius=19, fill=(236, 253, 245, 255), outline=(110, 231, 183, 255), width=2)
        draw.text((cur_x + 17, chip_y + 7), txt, font=f_chip, fill=(6, 95, 70, 255))
        cur_x += cw + 10

    cta_y = height - 122
    draw.rounded_rectangle([margin, cta_y, width - margin, cta_y + 82], radius=18, fill=(15, 23, 42, 255))
    draw.text((margin + 28, cta_y + 23), safe_text(cta)[:44], font=f_cta, fill=(255, 255, 255, 255))

    return canvas.convert("RGB")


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
    gr, gg, gb = theme["grad_rgb"]

    if bg_path and os.path.exists(bg_path):
        base = Image.open(bg_path).convert("RGB")
        base = ImageOps.fit(base, (width, height), method=Image.Resampling.LANCZOS)
    else:
        base = Image.new("RGB", (width, height), (gr, gg, gb))

    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ov_draw = ImageDraw.Draw(overlay)
    for y in range(height):
        ratio = y / height
        if ratio < 0.25:
            alpha = int(165 - ratio * 160)
        elif ratio < 0.45:
            alpha = 115
        else:
            alpha = int(115 + (ratio - 0.45) * 235)
        alpha = max(85, min(242, alpha))
        ov_draw.line([(0, y), (width, y)], fill=(gr, gg, gb, alpha))

    composed = Image.alpha_composite(base.convert("RGBA"), overlay)
    measure = ImageDraw.Draw(composed)

    margin = 72
    f_tag = load_font(22 if not is_reel else 24, bold=True)
    f_brand = load_font(25 if not is_reel else 28, bold=True)
    f_title = load_font(34 if not is_reel else 36, bold=True)
    f_badge = load_font(24 if not is_reel else 26, bold=True)
    f_head = load_font(54 if not is_reel else 60, bold=True)
    f_sub = load_font(29 if not is_reel else 33, bold=False)
    f_chip = load_font(20, bold=True)
    f_cta = load_font(29 if not is_reel else 31, bold=True)

    # Top Pill
    tag_txt = safe_text(tag_label)
    tag_w = max(250, text_width(measure, tag_txt, f_tag) + 56)
    composed = draw_rounded_rect_alpha(composed, [margin, 64, margin + tag_w, 118], 27, fill=theme["pill_bg"])

    # Reel scene progress bars
    if scene_progress is not None:
        idx, total = scene_progress
        bar_y = 248
        gap = 12
        bar_w = (width - 2 * margin - gap * (total - 1)) // max(1, total)
        for i in range(total):
            x0 = margin + i * (bar_w + gap)
            color = theme["accent"] if i == idx else (255, 255, 255, 95)
            composed = draw_rounded_rect_alpha(composed, [x0, bar_y, x0 + bar_w, bar_y + 8], 4, fill=color)

    head_lines = textwrap.wrap(safe_text(headline), width=20 if is_reel else 24)[:3]
    head_y = int(height * 0.48) if not is_reel else 840

    # Spec badge box (measured accurately + alpha composited)
    badge_text = safe_text(spec_badge)[:54]
    badge_w = min(width - 2 * margin, text_width(measure, badge_text, f_badge) + 52)
    composed = draw_rounded_rect_alpha(
        composed,
        [margin, head_y - 96, margin + badge_w, head_y - 32],
        14,
        fill=theme["badge_bg"],
        outline=theme["badge_border"],
        width=2,
    )

    line_step = 74 if is_reel else 66
    sub_y = head_y + len(head_lines) * line_step + 18
    sub_lines = textwrap.wrap(safe_text(subheadline), width=34 if is_reel else 42)[:2]

    # Pre-composite amenity chips BEFORE drawing text so text is always crisp & opaque!
    chip_positions: list[tuple[int, int, str]] = []
    if not is_reel and highlights:
        chip_y = sub_y + len(sub_lines) * 40 + 18
        if chip_y < height - 220:
            cur_x = margin
            for chip in highlights[:3]:
                txt = safe_text(chip)[:20]
                if not txt:
                    continue
                cw = text_width(measure, txt, f_chip) + 34
                if cur_x + cw > width - margin:
                    break
                composed = draw_rounded_rect_alpha(
                    composed,
                    [cur_x, chip_y, cur_x + cw, chip_y + 40],
                    20,
                    fill=theme["chip_bg"],
                    outline=theme["accent"],
                    width=2,
                )
                chip_positions.append((cur_x + 17, chip_y + 8, txt))
                cur_x += cw + 12

    # Bottom CTA bar
    cta_y = height - 166
    composed = draw_rounded_rect_alpha(composed, [margin, cta_y, width - margin, cta_y + 92], 20, fill=theme["cta_bg"])

    # Now draw all text cleanly on top of composited layers
    draw = ImageDraw.Draw(composed)
    draw.text((margin + 28, 76), tag_txt, font=f_tag, fill=theme["pill_fg"])
    draw.text((margin, 146), safe_text(brand_line)[:52], font=f_brand, fill=(236, 253, 245, 255))
    draw.text((margin, 186), safe_text(property_title)[:38], font=f_title, fill=theme["accent"])
    draw.text((margin + 26, head_y - 80), badge_text, font=f_badge, fill=(236, 253, 245, 255))

    for i, line in enumerate(head_lines):
        draw.text((margin, head_y + i * line_step), line, font=f_head, fill=(255, 255, 255, 255))

    for i, line in enumerate(sub_lines):
        draw.text((margin, sub_y + i * 40), line, font=f_sub, fill=(226, 232, 240, 255))

    for cx, cy, ctxt in chip_positions:
        draw.text((cx, cy), ctxt, font=f_chip, fill=theme["chip_fg"])

    draw.text((margin + 30, cta_y + 27), safe_text(cta)[:44], font=f_cta, fill=theme["cta_fg"])

    return composed.convert("RGB")


def generate_ambient_wav(out_wav: str, duration_sec: float):
    sample_rate = 44100
    total_samples = int(sample_rate * duration_sec)
    freqs = [261.63, 329.63, 392.00, 493.88]
    with wave.open(out_wav, "w") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        chunk = bytearray()
        for n in range(total_samples):
            t = n / sample_rate
            env = min(1.0, t / 1.2) * min(1.0, (duration_sec - t) / 1.2)
            lfo = 0.7 + 0.3 * math.sin(2.0 * math.pi * 0.25 * t)
            val = sum(math.sin(2.0 * math.pi * f * t) for f in freqs) / len(freqs)
            sample = int(max(-1.0, min(1.0, val * 0.14 * env * lfo)) * 32767)
            chunk.extend(struct.pack("<hh", sample, sample))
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
    brand_line = f"{payload.get('businessName', 'RealtyCMO').upper()} | {payload.get('location', '')}"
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
            fade_dur = 0.5
            total_dur = len(scenes) * scene_dur - (len(scenes) - 1) * fade_dur

            with tempfile.TemporaryDirectory() as tmpdir:
                inputs = []
                filter_parts = []
                for idx, sc in enumerate(scenes):
                    sc_bg = reel_bg_paths[idx % len(reel_bg_paths)] if reel_bg_paths else bg_path
                    frame = render_frame(
                        width=720,
                        height=1280,
                        bg_path=sc_bg,
                        tag_label=f"REEL | {sc.get('durationSec', '')}",
                        brand_line=brand_line,
                        property_title=property_title,
                        spec_badge=spec_badge,
                        headline=sc.get("overlayText") or headline,
                        subheadline=sc.get("voiceover") or subheadline,
                        cta=cta,
                        template_style=template_style,
                        highlights=highlights,
                        scene_progress=(idx, len(scenes)),
                    )
                    fpath = os.path.join(tmpdir, f"scene_{idx:02d}.jpg")
                    frame.save(fpath, format="JPEG", quality=90)
                    inputs.extend(["-loop", "1", "-t", str(scene_dur), "-i", fpath])

                audio_idx = len(scenes)
                if audio_mode == "ambient":
                    wav_path = os.path.join(tmpdir, "ambient.wav")
                    generate_ambient_wav(wav_path, total_dur + 0.5)
                    inputs.extend(["-i", wav_path])
                else:
                    inputs.extend(["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"])

                if len(scenes) == 1:
                    filter_complex = "[0:v]fps=24,format=yuv420p[vout]"
                else:
                    prev_label = "0:v"
                    for i in range(1, len(scenes)):
                        offset = round(i * (scene_dur - fade_dur), 2)
                        out_label = "vout" if i == len(scenes) - 1 else f"v{i}"
                        transition = "fade" if i % 2 == 1 else "slideleft"
                        filter_parts.append(
                            f"[{prev_label}][{i}:v]xfade=transition={transition}:duration={fade_dur}:offset={offset}[{out_label}]"
                        )
                        prev_label = out_label
                    filter_complex = ";".join(filter_parts) + ";[vout]fps=24,format=yuv420p[vfinal]"

                vmap = "[vfinal]" if len(scenes) > 1 else "[vout]"
                os.makedirs(os.path.dirname(out_video_path), exist_ok=True)
                cmd = [
                    ffmpeg_exe,
                    "-y",
                    *inputs,
                    "-filter_complex",
                    filter_complex,
                    "-map",
                    vmap,
                    "-map",
                    f"{audio_idx}:a",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "veryfast",
                    "-c:a",
                    "aac",
                    "-shortest",
                    "-movflags",
                    "+faststart",
                    out_video_path,
                ]
                proc = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
                if proc.returncode == 0 and os.path.exists(out_video_path):
                    video_ok = True
                else:
                    sys.stderr.write(proc.stderr[-500:] + "\n")
        except Exception as exc:
            sys.stderr.write(f"MP4 render warning: {exc}\n")

    print(json.dumps({"image": out_image_path, "video": out_video_path if video_ok else None}))


if __name__ == "__main__":
    main()
