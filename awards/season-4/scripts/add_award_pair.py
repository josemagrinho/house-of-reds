import json
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent

DARK_BG = "#111318"
DARK_CARD = "#1B1F29"
DARK_CARD_DEEP = "#151821"
DARK_SLOT = "#232836"
DARK_LINE = "#2E3545"
DARK_TEXT = "#F8FAFC"
DARK_MUTED = "#94A3B8"

RED = "#C81E1E"
RED_DARK = "#EF4444"
RED_TINT_DARK = "#2A1519"
GREEN_DARK = "#10B981"
AMBER_DARK = "#F59E0B"
GOLD_TEXT = "#FBBF24"
GOLD_TINT_DARK = "#241D11"
SLATE_ACCENT = "#64748B"

FONT_HEAD = "Montserrat"
FONT_BODY = "Open Sans"


def build_award_pair_ops(
    award_num: int,
    total_awards: int,
    award_title: str,
    subtitle_tag: str,
    player_name: str,
    stats: list,  # 3 tuples: (big_value, label, accent_hex)
    clues: list,  # 3 concise bullet strings (ZERO player names! Use greens/reds, never frango, almoço not jantar!)
    quote_mystery: str,  # ZERO player names!
    quote_reveal: str = None,  # Defaults to quote_mystery if omitted
    mystery_prompt: str = "Quem é o vencedor?",
    speaker_notes_mystery: str = "",
    speaker_notes_reveal: str = "",
    general_awards: list = None,  # Optional list of 1 or 2 Grande Prémio Geral titles for Dupla/Tripla Premiação!
):
    if quote_reveal is None:
        quote_reveal = quote_mystery
    general_awards = general_awards or []
    is_multi = len(general_awards) > 0
    is_triple = len(general_awards) >= 2

    ops = []

    def rect(slide, x, y, w, h, color, shape_type="RECTANGLE"):
        ops.append({
            "op": "add-shape",
            "slide": slide,
            "shape_type": shape_type,
            "x": round(x, 1),
            "y": round(y, 1),
            "width": round(w, 1),
            "height": round(h, 1),
            "background_color": color,
        })

    def text(
        slide,
        content,
        x,
        y,
        w,
        h,
        size=14,
        color=DARK_TEXT,
        font=FONT_BODY,
        bold=False,
        italic=False,
        align="left",
        valign="TOP",
        line_spacing=None,
    ):
        op = {
            "op": "add-textbox",
            "slide": slide,
            "text": content,
            "x": round(x, 1),
            "y": round(y, 1),
            "width": round(w, 1),
            "height": round(h, 1),
            "font_size": size,
            "color": color,
            "font_family": font,
            "alignment": align,
            "content_alignment": valign,
        }
        if bold:
            op["bold"] = True
        if italic:
            op["italic"] = True
        if line_spacing:
            op["line_spacing"] = line_spacing
        ops.append(op)

    slide_a = f"AWARD_{award_num:02d}_MYSTERY"
    slide_b = f"AWARD_{award_num:02d}_REVEAL"

    top_accent = AMBER_DARK if is_multi else RED_DARK

    for is_reveal, sid in ((False, slide_a), (True, slide_b)):
        ops.append({"op": "add-slide", "layout": "BLANK", "id": sid})
        ops.append({"op": "set-background", "slide": sid, "color": DARK_BG})

        # Top hairline (Gold for Dupla/Tripla Premiação, Crimson for Individual)
        rect(sid, 0, 0, 720, 4, top_accent)

        # Header kicker + right brand tag (no XX / 14 numbering so slides can be freely reordered)
        if is_triple:
            kicker_prefix = "★ TRIPLA PREMIAÇÃO"
        elif is_multi:
            kicker_prefix = "★ DUPLA PREMIAÇÃO"
        else:
            kicker_prefix = "PRÉMIO INDIVIDUAL"
        kicker = f"{kicker_prefix}  ·  {subtitle_tag.upper()}" if subtitle_tag else kicker_prefix
        text(sid, kicker, 36, 17, 470, 20, size=9.5, color=top_accent, font=FONT_HEAD, bold=True)
        text(sid, "HOUSE OF REDS  ·  S4", 510, 17, 174, 20, size=9, color=DARK_MUTED, font=FONT_HEAD, bold=True, align="right")

        # Main award title (single line)
        if len(award_title) > 42:
            title_size = 21
        elif len(award_title) > 34:
            title_size = 24
        else:
            title_size = 26
        text(sid, award_title, 36, 36, 648, 40, size=title_size, color=DARK_TEXT, font=FONT_HEAD, bold=True, valign="MIDDLE")

        # =====================================================================
        # LEFT COLUMN (x: 36..468, width: 432, y: 88..382)
        # =====================================================================
        if is_triple:
            # Gold Grande Prémio banner (2 lines)
            rect(sid, 36, 88, 432, 40, GOLD_TINT_DARK)
            rect(sid, 36, 88, 4, 40, AMBER_DARK)
            gp_txt = "\n".join(f"★ GRANDE PRÉMIO  ·  {g}" for g in general_awards[:2])
            text(sid, gp_txt, 46, 90, 418, 36, size=8.5, color=GOLD_TEXT, font=FONT_HEAD, bold=True, valign="MIDDLE", line_spacing=120)
            pill_y, pill_h, val_size = 134, 56, 19
            ev_y, ev_h, ev_font = 196, 110, 10
            q_y, q_h = 312, 70
        elif is_multi:
            # Gold Grande Prémio banner (1 line)
            rect(sid, 36, 88, 432, 28, GOLD_TINT_DARK)
            rect(sid, 36, 88, 4, 28, AMBER_DARK)
            text(
                sid,
                f"★ GRANDE PRÉMIO  ·  {general_awards[0]}",
                46,
                90,
                418,
                24,
                size=9.0,
                color=GOLD_TEXT,
                font=FONT_HEAD,
                bold=True,
                valign="MIDDLE",
            )
            pill_y, pill_h, val_size = 124, 60, 20
            ev_y, ev_h, ev_font = 192, 112, 10
            q_y, q_h = 312, 70
        else:
            pill_y, pill_h, val_size = 88, 68, 22
            ev_y, ev_h, ev_font = 168, 128, 10.5
            q_y, q_h = 308, 74

        # 3 Stat Pills
        pill_w = 136
        pill_gap = 12
        for i, (val, lbl, accent) in enumerate(stats):
            px = 36 + i * (pill_w + pill_gap)
            rect(sid, px, pill_y, pill_w, pill_h, DARK_CARD)
            rect(sid, px, pill_y, pill_w, 3.5, accent)
            v_sz = val_size if len(val) <= 6 else max(16, val_size - 3)
            text(sid, val, px + 10, pill_y + 7, pill_w - 20, 28, size=v_sz, color=accent, font=FONT_HEAD, bold=True)
            text(sid, lbl, px + 10, pill_y + pill_h - 24, pill_w - 20, 19, size=9.5, color=DARK_MUTED, font=FONT_BODY)

        # Evidence card ("AS PROVAS")
        rect(sid, 36, ev_y, 432, ev_h, DARK_CARD)
        rect(sid, 36, ev_y, 4, ev_h, RED_DARK)
        text(sid, "AS PROVAS", 52, ev_y + 7, 396, 17, size=9.5, color=RED_DARK, font=FONT_HEAD, bold=True)
        bullets_txt = "\n".join(f"•  {c}" for c in clues)
        text(
            sid,
            bullets_txt,
            50,
            ev_y + 25,
            406,
            ev_h - 30,
            size=ev_font,
            color=DARK_TEXT,
            font=FONT_BODY,
            line_spacing=128,
        )

        # Quote / delivery punchline card
        rect(sid, 36, q_y, 432, q_h, RED_TINT_DARK)
        rect(sid, 36, q_y, 4, q_h, RED_DARK)
        q = quote_reveal if is_reveal else quote_mystery
        text(
            sid,
            f'"{q}"',
            52,
            q_y + 4,
            404,
            q_h - 8,
            size=11.5,
            color=DARK_TEXT,
            font=FONT_BODY,
            italic=True,
            valign="MIDDLE",
            line_spacing=128,
        )

        # =====================================================================
        # RIGHT COLUMN (x: 484..684, width: 200, y: 88..382) — REVEAL ZONE!
        # Photo slot exact 3:4: x=494.75, y=98, width=178.5, height=238
        # Name banner: x=484, y=344, width=200, height=38 (y: 344..382)
        # =====================================================================
        rect(sid, 484, 88, 200, 294, DARK_CARD)
        rect(sid, 484, 88, 200, 4, top_accent)

        if not is_reveal:
            rect(sid, 493, 98, 182, 238, DARK_CARD_DEEP)
            text(sid, "?", 493, 134, 182, 118, size=86, color=top_accent, font=FONT_HEAD, bold=True, align="center", valign="MIDDLE")
            text(sid, mystery_prompt.upper(), 498, 256, 172, 34, size=10, color=DARK_MUTED, font=FONT_HEAD, bold=True, align="center", valign="MIDDLE")
            rect(sid, 484, 344, 200, 38, DARK_SLOT)
            text(sid, "???", 484, 346, 200, 34, size=16, color=SLATE_ACCENT, font=FONT_HEAD, bold=True, align="center", valign="MIDDLE")
            ops.append({"op": "set-notes", "slide": sid, "text": speaker_notes_mystery})
        else:
            rect(sid, 493, 98, 182, 238, DARK_CARD_DEEP)
            rect(sid, 484, 344, 200, 38, RED)
            name_size = 16 if len(player_name) <= 16 else 14
            text(sid, player_name, 486, 346, 196, 34, size=name_size, color="#FFFFFF", font=FONT_HEAD, bold=True, align="center", valign="MIDDLE")
            ops.append({"op": "set-notes", "slide": sid, "text": speaker_notes_reveal})

    return ops, slide_a, slide_b
