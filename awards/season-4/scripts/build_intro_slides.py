import json
from pathlib import Path

BASE = Path("/Users/josemagrinho/.gemini/antigravity/brain/f6746965-e9b4-482a-942d-cef4a21dfb48")

# Existing slide object IDs in presentation 1upL5YHGYcdQuqWg3zxqMxu8bBmDgu2dnffGT_uhdEwA
S0 = "p"
S1 = "slide_1797767804198118000_20"
S2 = "slide_1797767804198341000_66"
S3 = "slide_1797767804198477000_96"
S4 = "slide_1797767804199949000_176"
S5 = "slide_1797767804200127000_214"
S6 = "slide_1797767804200362000_271"
S7 = "slide_1797767804200670000_339"

# Palette — House of Reds Editorial Minimal
DARK_BG = "#111318"
DARK_CARD = "#1B1F29"
DARK_LINE = "#2E3545"
DARK_TEXT = "#F8FAFC"
DARK_MUTED = "#94A3B8"

LIGHT_BG = "#EEF1F5"
LIGHT_CARD = "#FFFFFF"
LIGHT_CARD_ALT = "#F6F8FB"
LIGHT_LINE = "#DCE2EB"
LIGHT_TEXT = "#111827"
LIGHT_MUTED = "#5B6577"

RED = "#C81E1E"        # Crimson on light
RED_DARK = "#EF4444"   # Bright crimson on dark
RED_SOFT = "#FEECEC"   # Subtle red fill on light
RED_TINT_DARK = "#2A1519"

GREEN = "#047857"      # Emerald on light
GREEN_SOFT = "#E7F7F0"

AMBER = "#B45309"
AMBER_DARK = "#F59E0B"

SLATE_BAR = "#475569"
TRACK_LIGHT = "#E6EBF2"

FONT_HEAD = "Montserrat"
FONT_BODY = "Open Sans"

ops = []

# 1. Delete all existing elements on slides 0..7 so we refresh in-place cleanly
for step_num in range(613, 621):
    raw = (BASE / f".system_generated/steps/{step_num}/output.txt").read_text(encoding="utf-8")
    # Extract JSON array (starts at first '[')
    idx = raw.find("[")
    elements = json.loads(raw[idx:])
    for el in elements:
        oid = el.get("objectId")
        if oid:
            ops.append({"op": "delete-element", "element": oid})

deleted_count = len(ops)


def rect(slide, x, y, w, h, color, shape_type="RECTANGLE", alpha=None):
    op = {
        "op": "add-shape",
        "slide": slide,
        "shape_type": shape_type,
        "x": round(x, 1),
        "y": round(y, 1),
        "width": round(w, 1),
        "height": round(h, 1),
        "background_color": color,
    }
    if alpha is not None:
        op["alpha"] = alpha
    ops.append(op)


def text(
    slide,
    content,
    x,
    y,
    w,
    h,
    size=14,
    color=LIGHT_TEXT,
    font=FONT_BODY,
    bold=False,
    italic=False,
    align="left",
    valign="TOP",
    bg=None,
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
    if bg:
        op["background_color"] = bg
    if line_spacing:
        op["line_spacing"] = line_spacing
    ops.append(op)


def notes(slide, content):
    ops.append({"op": "set-notes", "slide": slide, "text": content})


def add_header(slide, kicker, title, dark=False, slide_num=""):
    bg = DARK_BG if dark else LIGHT_BG
    ops.append({"op": "set-background", "slide": slide, "color": bg})
    rect(slide, 0, 0, 720, 4, RED_DARK if dark else RED)
    text(
        slide,
        kicker,
        36,
        18,
        460,
        20,
        size=10,
        color=RED_DARK if dark else RED,
        font=FONT_HEAD,
        bold=True,
    )
    if slide_num:
        text(
            slide,
            f"HOUSE OF REDS  ·  {slide_num}",
            500,
            18,
            184,
            20,
            size=9,
            color=DARK_MUTED if dark else LIGHT_MUTED,
            font=FONT_HEAD,
            bold=True,
            align="right",
        )
    text(
        slide,
        title,
        36,
        36,
        648,
        44,
        size=28,
        color=DARK_TEXT if dark else LIGHT_TEXT,
        font=FONT_HEAD,
        bold=True,
    )


# =============================================================================
# SLIDE 0 (p): COVER — "House of Reds | Season 4"
# =============================================================================
ops.append({"op": "set-background", "slide": S0, "color": DARK_BG})

# Draw right panel FIRST, then full-width crimson hairline ON TOP so it spans edge-to-edge!
rect(S0, 535, 0, 185, 405, "#161A22")
rect(S0, 535, 0, 1.5, 405, DARK_LINE)
rect(S0, 0, 0, 720, 5, RED_DARK)

# Crisp architectural S4 emblem card on right panel
rect(S0, 566, 104, 122, 168, DARK_CARD)
rect(S0, 566, 104, 122, 4, RED_DARK)
text(S0, "S4", 566, 124, 122, 68, size=52, color=DARK_TEXT, font=FONT_HEAD, bold=True, align="center", valign="MIDDLE")
rect(S0, 598, 200, 58, 2, RED_DARK)
text(S0, "2026", 566, 212, 122, 24, size=14, color=DARK_MUTED, font=FONT_HEAD, bold=True, align="center")
text(S0, "SEM SPOILERS", 566, 238, 122, 20, size=8.5, color=RED_DARK, font=FONT_HEAD, bold=True, align="center")

# Left crimson vertical bar beside hero title
rect(S0, 44, 118, 5, 148, RED_DARK)

text(S0, "JANTAR DE ENCERRAMENTO", 64, 116, 440, 24, size=11, color=RED_DARK, font=FONT_HEAD, bold=True)
text(S0, "House of Reds", 62, 142, 455, 62, size=44, color=DARK_TEXT, font=FONT_HEAD, bold=True)
text(S0, "Season 4", 62, 198, 455, 46, size=32, color=RED_DARK, font=FONT_HEAD, bold=True)
text(
    S0,
    "As estatísticas, os milagres e as dores de alma da época.",
    64,
    252,
    445,
    30,
    size=14,
    color=DARK_MUTED,
    font=FONT_BODY,
)

rect(S0, 44, 336, 456, 1, DARK_LINE)
text(
    S0,
    "21 JORNADAS   ·   14 JOGADORES   ·   294 TIPS",
    44,
    348,
    456,
    24,
    size=10,
    color=DARK_MUTED,
    font=FONT_HEAD,
    bold=True,
)
notes(
    S0,
    "Boas-vindas ao Jantar de Encerramento da Temporada 4 da House of Reds! "
    "Antes de entregarmos os prémios individuais e gerais, vamos aquecer a sala com os números globais da época — 100% sem spoilers.",
)


# =============================================================================
# SLIDE 1: A Temporada 4 em Números
# =============================================================================
add_header(S1, "01 · VISÃO GERAL", "A Temporada 4 em Números", dark=False, slide_num="01 / 07")

kpis = [
    ("294", "Tips registadas", "21 jornadas · 291 reais\n3 anuladas · 3 sem aposta", RED),
    ("62,7%", "Taxa de acerto", "173 Verdes · 103 Reds\n20 jornadas + J21", GREEN),
    ("1,66", "Odd média", "Perfil equilibrado\nentre segurança e valor", SLATE_BAR),
    ("867", "Golos vistos", "3,12 golos/jogo (278 jogos)\n12 empates a 0-0", AMBER),
]
card_w = 152
gap = 13.3
for idx, (big, label, sub, accent) in enumerate(kpis):
    x = 36 + idx * (card_w + gap)
    rect(S1, x, 92, card_w, 146, LIGHT_CARD)
    rect(S1, x, 92, card_w, 4, accent)
    text(S1, big, x + 12, 108, card_w - 24, 46, size=34, color=accent, font=FONT_HEAD, bold=True)
    text(S1, label, x + 12, 156, card_w - 24, 22, size=12, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
    text(S1, sub, x + 12, 182, card_w - 24, 44, size=10, color=LIGHT_MUTED, font=FONT_BODY, line_spacing=135)

pills = [
    ("217", "Clubes diferentes"),
    ("35", "Competições"),
    ("26", "Países"),
    ("24", "Mercados"),
]
for idx, (num, lbl) in enumerate(pills):
    x = 36 + idx * (card_w + gap)
    rect(S1, x, 254, card_w, 62, LIGHT_CARD)
    rect(S1, x, 254, 4, 62, RED)
    text(S1, num, x + 15, 261, card_w - 24, 28, size=22, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
    text(S1, lbl, x + 15, 290, card_w - 24, 20, size=11, color=LIGHT_MUTED, font=FONT_BODY)

rect(S1, 36, 332, 648, 48, DARK_BG)
rect(S1, 36, 332, 5, 48, RED_DARK)
text(
    S1,
    "\"Não nos ficámos pela Premier League e pela Champions — arrastámos este grupo por 26 países e 217 clubes diferentes.\"",
    52,
    336,
    622,
    40,
    size=11.5,
    color=DARK_TEXT,
    font=FONT_BODY,
    italic=True,
    valign="MIDDLE",
)
notes(
    S1,
    "Frase para dizer na sala: \"Não nos ficámos pela Premier League e pela Champions — arrastámos este grupo por 26 países e 217 clubes diferentes.\" "
    "Destacar os 62,7% de acerto global (173V / 103D) e os 867 golos vistos.",
)


# =============================================================================
# SLIDE 2: O Dinheiro e o Milagre
# =============================================================================
add_header(S2, "02 · FINANÇAS DA ÉPOCA", "O Dinheiro e o Milagre", dark=False, slide_num="02 / 07")

lx, lw = 36, 314
rect(S2, lx, 92, lw, 286, LIGHT_CARD)
rect(S2, lx, 92, lw, 5, GREEN)

text(S2, "SALDO DAS MÚLTIPLAS", lx + 20, 110, lw - 40, 20, size=10, color=GREEN, font=FONT_HEAD, bold=True)
text(S2, "+€1.032,43", lx + 20, 132, lw - 40, 56, size=38, color=GREEN, font=FONT_HEAD, bold=True)
text(S2, "Lucro líquido em €588,00 apostados", lx + 20, 188, lw - 40, 22, size=12, color=LIGHT_MUTED, font=FONT_BODY)

rect(S2, lx + 18, 222, lw - 36, 98, GREEN_SOFT)
rect(S2, lx + 18, 222, 4, 98, GREEN)
text(S2, "O MILAGRE · J03 MÚLTIPLA B", lx + 32, 232, lw - 60, 20, size=10, color=GREEN, font=FONT_HEAD, bold=True)
text(S2, "Odd 115,75  →  €1.620,43", lx + 32, 254, lw - 60, 30, size=18, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
text(S2, "Numa aposta de apenas €14.", lx + 32, 286, lw - 60, 22, size=12, color=LIGHT_MUTED, font=FONT_BODY)

text(S2, "Múltiplas: 1 Ganha · 39 Perdidas (2 pendentes J21)", lx + 18, 340, lw - 32, 22, size=10, color=LIGHT_MUTED, font=FONT_BODY, bold=True)

rx, rw = 370, 314
rect(S2, rx, 92, rw, 286, LIGHT_CARD)
rect(S2, rx, 92, rw, 5, RED)

text(S2, "FUNDO DO JANTAR (MULTAS)", rx + 20, 110, rw - 40, 20, size=10, color=RED, font=FONT_HEAD, bold=True)
text(S2, "€714,15", rx + 20, 132, rw - 40, 56, size=38, color=RED, font=FONT_HEAD, bold=True)
text(S2, "Total gerado em multas ao longo da época", rx + 20, 188, rw - 40, 22, size=12, color=LIGHT_MUTED, font=FONT_BODY)

rect(S2, rx + 18, 222, rw - 36, 44, RED_SOFT)
rect(S2, rx + 18, 222, 4, 44, RED)
text(S2, "Multas de Red", rx + 32, 231, 150, 26, size=13, color=LIGHT_TEXT, font=FONT_BODY, bold=True, valign="MIDDLE")
text(S2, "€684,15", rx + 175, 231, 108, 26, size=16, color=RED, font=FONT_HEAD, bold=True, align="right", valign="MIDDLE")

rect(S2, rx + 18, 276, rw - 36, 44, LIGHT_CARD_ALT)
rect(S2, rx + 18, 276, 4, 44, SLATE_BAR)
text(S2, "Multas de Atraso (6)", rx + 32, 285, 165, 26, size=13, color=LIGHT_TEXT, font=FONT_BODY, bold=True, valign="MIDDLE")
text(S2, "€30,00", rx + 190, 285, 93, 26, size=16, color=SLATE_BAR, font=FONT_HEAD, bold=True, align="right", valign="MIDDLE")

text(S2, "Cada red doeu no momento — mas pagou a mesa hoje.", rx + 18, 340, rw - 32, 22, size=10, color=LIGHT_MUTED, font=FONT_BODY, italic=True)

notes(
    S2,
    "Contraste perfeito: de um lado o milagre da Jornada 3 Múltipla B a 115,75 que deu €1.620,43 e deixou um saldo positivo de +€1.032,43; "
    "do outro, €714,15 acumulados em multas (€684,15 de reds + €30,00 em 6 atrasos) para financiar o jantar.",
)


# =============================================================================
# SLIDE 3: A Montanha-Russa (3 Highlight Cards + Native Vector Bar Chart)
# =============================================================================
add_header(S3, "03 · VERDES E VERMELHOS POR JORNADA", "A Montanha-Russa", dark=False, slide_num="03 / 07")

highlights = [
    ("MELHORES JORNADAS", "J01 & J12", "11V / 3D (78,6%)  ·  J08: 76,9%", GREEN),
    ("O MASSACRE (ÚNICA NEGATIVA)", "J18", "5V / 7D (41,7%)  ·  Abaixo dos 50%", RED),
    ("MAIS CARA EM MULTAS", "J07 · €51,75", "Logo à frente da J13 (€50,35)", AMBER),
]
hw = 206
hgap = 15
for i, (k, val, desc, col) in enumerate(highlights):
    x = 36 + i * (hw + hgap)
    rect(S3, x, 88, hw, 74, LIGHT_CARD)
    rect(S3, x, 88, 4, 74, col)
    text(S3, k, x + 13, 95, hw - 20, 16, size=8.5, color=LIGHT_MUTED, font=FONT_HEAD, bold=True)
    text(S3, val, x + 13, 111, hw - 20, 28, size=19, color=col, font=FONT_HEAD, bold=True)
    text(S3, desc, x + 13, 141, hw - 20, 18, size=9.5, color=LIGHT_MUTED, font=FONT_BODY)

rect(S3, 36, 174, 648, 206, LIGHT_CARD)
text(S3, "Taxa de acerto por jornada concluída (J01–J20)", 52, 183, 420, 20, size=11, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
text(S3, "Média: 8,6V / 5,2D (62,5%)", 465, 183, 202, 20, size=10, color=LIGHT_MUTED, font=FONT_BODY, bold=True, align="right")

rounds_data = [
    ("J1", 78.6, "best"),
    ("J2", 71.4, "good"),
    ("J3", 64.3, "mid"),
    ("J4", 64.3, "mid"),
    ("J5", 64.3, "mid"),
    ("J6", 64.3, "mid"),
    ("J7", 57.1, "mid"),
    ("J8", 76.9, "good"),
    ("J9", 57.1, "mid"),
    ("J10", 57.1, "mid"),
    ("J11", 69.2, "good"),
    ("J12", 78.6, "best"),
    ("J13", 50.0, "even"),
    ("J14", 64.3, "mid"),
    ("J15", 50.0, "even"),
    ("J16", 50.0, "even"),
    ("J17", 61.5, "mid"),
    ("J18", 41.7, "worst"),
    ("J19", 57.1, "mid"),
    ("J20", 71.4, "good"),
]

base_y = 336
max_h = 112
scale_max = 90.0

y_50 = base_y - (50.0 / scale_max) * max_h
rect(S3, 76, y_50, 592, 1, LIGHT_LINE)
text(S3, "50%", 42, y_50 - 9, 32, 18, size=8.5, color=LIGHT_MUTED, font=FONT_HEAD, bold=True, align="right")
rect(S3, 76, base_y, 592, 1, "#CBD5E1")

start_x = 84
pitch = 29.2
bar_w = 19.0

for idx, (lbl, pct, tag) in enumerate(rounds_data):
    bx = start_x + idx * pitch
    bh = (pct / scale_max) * max_h
    by = base_y - bh
    if tag == "best":
        bcol = GREEN
    elif tag == "worst":
        bcol = RED
    elif tag == "good":
        bcol = "#34A87E"
    elif tag == "even":
        bcol = "#94A3B8"
    else:
        bcol = "#64748B"

    rect(S3, bx, by, bar_w, bh, bcol)
    text(S3, lbl, bx - 5, base_y + 3, bar_w + 10, 17, size=8.5, color=LIGHT_MUTED, font=FONT_BODY, bold=(tag in ("best", "worst")), align="center")

    if lbl in ("J1", "J8", "J12", "J18"):
        val_txt = f"{pct:.0f}%"
        tcol = GREEN if tag in ("best", "good") else RED
        text(S3, val_txt, bx - 7, by - 18, bar_w + 14, 17, size=8.5, color=tcol, font=FONT_HEAD, bold=True, align="center")

# Clean centered legend row inside chart card
ly = 362
rect(S3, 52, ly + 1, 9, 9, GREEN)
text(S3, "Melhores (78,6%)", 65, ly - 3, 115, 16, size=8.5, color=LIGHT_MUTED, font=FONT_BODY, valign="MIDDLE")
rect(S3, 184, ly + 1, 9, 9, "#34A87E")
text(S3, "Acima de 68%", 197, ly - 3, 100, 16, size=8.5, color=LIGHT_MUTED, font=FONT_BODY, valign="MIDDLE")
rect(S3, 300, ly + 1, 9, 9, "#64748B")
text(S3, "50%–65%", 313, ly - 3, 75, 16, size=8.5, color=LIGHT_MUTED, font=FONT_BODY, valign="MIDDLE")
rect(S3, 390, ly + 1, 9, 9, RED)
text(S3, "Única negativa (J18 · 41,7%)", 403, ly - 3, 185, 16, size=8.5, color=RED, font=FONT_BODY, bold=True, valign="MIDDLE")

notes(
    S3,
    "A consistência do grupo é impressionante: em 20 jornadas concluídas, só houve UMA jornada negativa (J18 com 5V/7D, 41,7%). "
    "As melhores foram J01 e J12 com 11V/3D (78,6%), seguidas da J08 (10V/3D, 76,9%). Em multas, J07 lidera com €51,75, seguida da J13 (€50,35).",
)


# =============================================================================
# SLIDE 4: A Dor de Alma (Dark Dramatic Emphasis Slide)
# =============================================================================
add_header(S4, "04 · MÚLTIPLAS PERDIDAS POR 1 JOGO", "A Dor de Alma", dark=True, slide_num="04 / 07")

rect(S4, 36, 92, 248, 108, DARK_CARD)
rect(S4, 36, 92, 5, 108, RED_DARK)
text(S4, "7", 52, 98, 58, 62, size=48, color=RED_DARK, font=FONT_HEAD, bold=True)
text(S4, "Múltiplas perdidas\npor apenas 1 jogo", 112, 106, 162, 48, size=13, color=DARK_TEXT, font=FONT_HEAD, bold=True, line_spacing=125)
text(S4, "Quase 1 em cada 5 múltiplas perdidas", 52, 168, 224, 22, size=10.5, color=DARK_MUTED, font=FONT_BODY)

rect(S4, 36, 212, 248, 100, DARK_CARD)
rect(S4, 36, 212, 5, 100, AMBER_DARK)
text(S4, "€1.145,49", 52, 222, 220, 42, size=29, color=DARK_TEXT, font=FONT_HEAD, bold=True)
text(S4, "Retorno potencial que escapou", 52, 265, 220, 20, size=11, color=AMBER_DARK, font=FONT_HEAD, bold=True)
text(S4, "Destaque: J17B (odd 26,61) → €372,47", 52, 286, 224, 20, size=10, color=DARK_MUTED, font=FONT_BODY)

rect(S4, 300, 92, 384, 120, DARK_CARD)
text(S4, "OS \"CERTINHOS\" TRAIDORES", 320, 104, 344, 20, size=10, color=RED_DARK, font=FONT_HEAD, bold=True)
text(S4, "4 das 7 múltiplas morreram em odds abaixo de 1,25:", 320, 125, 344, 22, size=12.5, color=DARK_TEXT, font=FONT_BODY)

tragic_odds = ["1,16", "1,20", "1,23", "1,24"]
for i, odd in enumerate(tragic_odds):
    px = 320 + i * 88
    rect(S4, px, 156, 76, 39, RED_TINT_DARK)
    rect(S4, px, 192, 76, 3, RED_DARK)
    text(S4, odd, px, 160, 76, 30, size=18, color=RED_DARK, font=FONT_HEAD, bold=True, align="center", valign="MIDDLE")

rect(S4, 300, 224, 384, 88, DARK_CARD)
text(S4, "IRONIA CRUEL", 320, 236, 344, 20, size=10, color=DARK_MUTED, font=FONT_HEAD, bold=True)
text(
    S4,
    "As nossas 3 melhores jornadas (J01, J08 e J12) tiveram todas uma múltipla morta por apenas 1 jogo.",
    320,
    257,
    344,
    46,
    size=13,
    color=DARK_TEXT,
    font=FONT_BODY,
    line_spacing=135,
)

rect(S4, 36, 326, 648, 54, RED_TINT_DARK)
rect(S4, 36, 326, 5, 54, RED_DARK)
text(
    S4,
    "\"Há 6 pessoas nesta sala responsáveis por essas 7 dores de alma… o que quer dizer que um de vocês conseguiu fazê-lo duas vezes.\"",
    52,
    331,
    622,
    44,
    size=12,
    color=DARK_TEXT,
    font=FONT_BODY,
    italic=True,
    valign="MIDDLE",
)
notes(
    S4,
    "Fazer pausa dramática na frase final! Sem dizer nomes: 6 pessoas são responsáveis por 7 múltiplas perdidas por 1 jogo — "
    "o que significa que alguém nesta sala matou duas múltiplas por 1 jogo. Guardem esse pensamento para os prémios!",
)


# =============================================================================
# SLIDE 5: O Paradoxo das Odds
# =============================================================================
add_header(S5, "05 · TAXA DE ACERTO POR FAIXA DE ODD", "O Paradoxo das Odds", dark=False, slide_num="05 / 07")

rect(S5, 36, 90, 456, 250, LIGHT_CARD)
text(S5, "FAIXA DE ODD", 52, 100, 95, 18, size=8.5, color=LIGHT_MUTED, font=FONT_HEAD, bold=True)
text(S5, "TAXA DE ACERTO", 156, 100, 175, 18, size=8.5, color=LIGHT_MUTED, font=FONT_HEAD, bold=True)
text(S5, "RESULTADO", 344, 100, 134, 18, size=8.5, color=LIGHT_MUTED, font=FONT_HEAD, bold=True, align="right")
rect(S5, 50, 119, 428, 1, LIGHT_LINE)

odds_rows = [
    ("1,00–1,29", 67.5, "27V / 13D", "normal"),
    ("1,30–1,49", 69.0, "60V / 27D", "volume"),
    ("1,50–1,69", 64.5, "40V / 22D", "normal"),
    ("1,70–1,89", 45.5, "15V / 18D", "cursed"),
    ("1,90–2,09", 76.0, "19V / 6D",  "best"),
    ("2,10–2,99", 40.0, "8V / 12D",  "low"),
    ("3,00+",     44.4, "4V / 5D",   "normal"),
]

row_start_y = 127
row_step = 30
track_x = 156
track_w = 176

for i, (rng, pct, vd, kind) in enumerate(odds_rows):
    ry = row_start_y + i * row_step
    if kind == "cursed":
        rect(S5, 46, ry - 3, 436, 26, RED_SOFT)
        rect(S5, 46, ry - 3, 3, 26, RED)
    elif kind == "best":
        rect(S5, 46, ry - 3, 436, 26, GREEN_SOFT)
        rect(S5, 46, ry - 3, 3, 26, GREEN)

    lbl_col = RED if kind == "cursed" else (GREEN if kind == "best" else LIGHT_TEXT)
    text(S5, rng, 54, ry, 94, 20, size=11, color=lbl_col, font=FONT_HEAD, bold=(kind in ("cursed", "best", "volume")), valign="MIDDLE")

    rect(S5, track_x, ry + 4, track_w, 12, TRACK_LIGHT)
    fill_w = max(8, (pct / 100.0) * track_w)
    bar_col = (
        RED if kind == "cursed"
        else GREEN if kind == "best"
        else "#DC5C5C" if kind == "low"
        else "#334155" if kind == "volume"
        else SLATE_BAR
    )
    rect(S5, track_x, ry + 4, fill_w, 12, bar_col)

    res_txt = f"{pct:.1f}%".replace(".", ",") + f"  ({vd})"
    text(S5, res_txt, 340, ry, 138, 20, size=10.5, color=lbl_col, font=FONT_BODY, bold=(kind in ("cursed", "best")), align="right", valign="MIDDLE")

rx = 506
rw = 178
rect(S5, rx, 90, rw, 118, LIGHT_CARD)
rect(S5, rx, 90, rw, 4, GREEN)
text(S5, "MELHOR FAIXA", rx + 14, 102, rw - 28, 16, size=9, color=GREEN, font=FONT_HEAD, bold=True)
text(S5, "76,0%", rx + 14, 118, rw - 28, 40, size=30, color=GREEN, font=FONT_HEAD, bold=True)
text(S5, "Odds 1,90–2,09", rx + 14, 158, rw - 28, 18, size=11.5, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
text(S5, "Melhor do que os \"certinhos\" de 1,00–1,29!", rx + 14, 176, rw - 28, 28, size=9.5, color=LIGHT_MUTED, font=FONT_BODY)

rect(S5, rx, 222, rw, 118, LIGHT_CARD)
rect(S5, rx, 222, rw, 4, RED)
text(S5, "ZONA AMALDIÇOADA", rx + 14, 234, rw - 28, 16, size=9, color=RED, font=FONT_HEAD, bold=True)
text(S5, "45,5%", rx + 14, 250, rw - 28, 40, size=30, color=RED, font=FONT_HEAD, bold=True)
text(S5, "Odds 1,70–1,89", rx + 14, 290, rw - 28, 18, size=11.5, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
text(S5, "Quase igual a arriscar em odds 3,00+ (44,4%).", rx + 14, 308, rw - 28, 28, size=9.5, color=LIGHT_MUTED, font=FONT_BODY)

rect(S5, 36, 352, 648, 30, LIGHT_CARD)
rect(S5, 36, 352, 4, 30, SLATE_BAR)
text(
    S5,
    "O nosso pão com manteiga: 91 apostas em 1,30–1,49 (69,0%)  ·  Oficialmente, 1,70–1,89 é uma armadilha.",
    50,
    356,
    624,
    22,
    size=10.5,
    color=LIGHT_TEXT,
    font=FONT_BODY,
    bold=True,
    valign="MIDDLE",
)
notes(
    S5,
    "Frase para dizer na sala: \"Acertamos 76% nas odds de ~2,00, mas só 67,5% nos supostos certinhos de 1,15–1,29 — "
    "e a faixa de 1,70–1,89 é oficialmente uma armadilha (45,5%, quase o mesmo que odds 3,00+!).\"",
)


# =============================================================================
# SLIDE 6: As Nossas Obsessões (3 Crisp Architectural Cards)
# =============================================================================
add_header(S6, "06 · PREFERÊNCIAS DO GRUPO", "As Nossas Obsessões", dark=False, slide_num="06 / 07")

cw = 206
cgap = 15

# Card 1: Clubes
c1x = 36
rect(S6, c1x, 90, cw, 288, LIGHT_CARD)
rect(S6, c1x, 90, cw, 4, RED)
text(S6, "CLUBES MAIS APOSTADOS", c1x + 14, 102, cw - 28, 20, size=10, color=RED, font=FONT_HEAD, bold=True)
rect(S6, c1x + 14, 124, cw - 28, 1, LIGHT_LINE)

clubs = [
    ("1. Sporting CP",    "18×", "9V / 9D · 50,0%", RED),
    ("2. FC Porto",       "14×", "9V / 4D · 69,2%", SLATE_BAR),
    ("3. Man. City",      "13×", "9V / 3D · 75,0%", SLATE_BAR),
    ("4. Atlético Madrid","12×", "9V / 2D · 81,8% ★", GREEN),
    ("5. PSG",            "12×", "7V / 5D · 58,3%", SLATE_BAR),
]
for i, (name, cnt, stat, scol) in enumerate(clubs):
    cy = 136 + i * 46
    if i == 3:
        rect(S6, c1x + 10, cy - 4, cw - 20, 42, GREEN_SOFT)
        rect(S6, c1x + 10, cy - 4, 3, 42, GREEN)
    text(S6, name, c1x + 16, cy, 140, 18, size=11, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
    text(S6, cnt, c1x + 150, cy, 42, 18, size=11, color=LIGHT_MUTED, font=FONT_HEAD, bold=True, align="right")
    text(S6, stat, c1x + 16, cy + 18, cw - 32, 17, size=10, color=scol, font=FONT_BODY, bold=(scol in (RED, GREEN)))

# Card 2: Competições
c2x = 36 + cw + cgap
rect(S6, c2x, 90, cw, 288, LIGHT_CARD)
rect(S6, c2x, 90, cw, 4, SLATE_BAR)
text(S6, "COMPETIÇÕES FAVORITAS", c2x + 14, 102, cw - 28, 20, size=10, color=SLATE_BAR, font=FONT_HEAD, bold=True)
rect(S6, c2x + 14, 124, cw - 28, 1, LIGHT_LINE)

comps = [
    ("Champions League", 63),
    ("Primeira Liga", 38),
    ("Europa League", 30),
    ("Serie A", 28),
    ("Premier League", 25),
]
for i, (cname, cval) in enumerate(comps):
    cy = 138 + i * 45
    text(S6, cname, c2x + 14, cy, 146, 18, size=11, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
    text(S6, str(cval), c2x + 156, cy, 36, 18, size=11, color=SLATE_BAR, font=FONT_HEAD, bold=True, align="right")
    rect(S6, c2x + 14, cy + 21, cw - 28, 8, TRACK_LIGHT)
    bw = (cval / 63.0) * (cw - 28)
    rect(S6, c2x + 14, cy + 21, bw, 8, RED if i == 0 else SLATE_BAR)

# Card 3: Mercados
c3x = 36 + 2 * (cw + cgap)
rect(S6, c3x, 90, cw, 288, LIGHT_CARD)
rect(S6, c3x, 90, cw, 4, GREEN)
text(S6, "MERCADOS PRINCIPAIS", c3x + 14, 102, cw - 28, 20, size=10, color=GREEN, font=FONT_HEAD, bold=True)
rect(S6, c3x + 14, 124, cw - 28, 1, LIGHT_LINE)

markets = [
    ("Resultado", "78 apostas", "68,4% acerto"),
    ("Early Win", "61 apostas", "64,9% acerto"),
    ("Resultado Duplo", "31 apostas", "70,0% acerto"),
]
for i, (mname, mcnt, mpct) in enumerate(markets):
    my = 136 + i * 48
    text(S6, mname, c3x + 14, my, cw - 28, 19, size=12, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
    text(S6, f"{mcnt}  ·  {mpct}", c3x + 14, my + 20, cw - 28, 18, size=10.5, color=LIGHT_MUTED, font=FONT_BODY)
    if i < 2:
        rect(S6, c3x + 14, my + 42, cw - 28, 1, LIGHT_LINE)

rect(S6, c3x + 12, 286, cw - 24, 80, GREEN_SOFT)
rect(S6, c3x + 12, 286, 4, 80, GREEN)
text(S6, "MVP ESCONDIDO", c3x + 24, 294, cw - 40, 16, size=9, color=GREEN, font=FONT_HEAD, bold=True)
text(S6, "Golos Equipa", c3x + 24, 312, cw - 40, 22, size=14, color=LIGHT_TEXT, font=FONT_HEAD, bold=True)
text(S6, "85,7% acerto (12V / 2D)", c3x + 24, 337, cw - 40, 20, size=11, color=GREEN, font=FONT_BODY, bold=True)

notes(
    S6,
    "O Sporting é o clube mais apostado (18×), mas deu uma moeda ao ar perfeita (50,0%). "
    "Já o Atlético de Madrid é o verdadeiro clube MVP do grupo (81,8% em 12 apostas)! "
    "Nos mercados, destaque para o MVP escondido: Golos Equipa com 85,7% de acerto (12V/2D).",
)


# =============================================================================
# SLIDE 7: Antes de Dizer Nomes…
# =============================================================================
add_header(S7, "07 · TRANSIÇÃO PARA OS PRÉMIOS", "Antes de Dizer Nomes…", dark=True, slide_num="07 / 07")

teasers = [
    ("10 VERDES SEGUIDOS", "Alguém nesta sala montou uma série de 10 verdes seguidos…"),
    ("5,40  vs.  1,16", "Alguém acertou uma odd de 5,40… e outro perdeu uma de 1,16…"),
    ("17 MERCADOS", "Alguém usou 17 mercados diferentes em apenas 20 jornadas…"),
    ("LIGA DE ISRAEL ×4", "Alguém apostou no campeonato de Israel 4 vezes…"),
    ("6× NO MESMO CLUBE", "Apostou 6× no mesmo clube — o seu maior verde foi contra ele…"),
    ("€90,80 EM MULTAS", "Alguém pagou €90,80 sozinho para ajudar a pagar o jantar hoje…"),
    ("2× POR 1 JOGO", "UMA pessoa matou duas múltiplas por 1 jogo — logo nas J1 e J2…"),
]

tw = 316
th = 62
tgap_x = 16
tgap_y = 11

for idx, (tag, line) in enumerate(teasers):
    col = idx % 2
    row = idx // 2
    tx = 36 + col * (tw + tgap_x)
    ty = 90 + row * (th + tgap_y)
    rect(S7, tx, ty, tw, th, DARK_CARD)
    rect(S7, tx, ty, 4, th, RED_DARK)
    text(S7, tag, tx + 14, ty + 7, tw - 24, 17, size=9.5, color=RED_DARK, font=FONT_HEAD, bold=True)
    text(S7, line, tx + 14, ty + 24, tw - 24, 34, size=11, color=DARK_TEXT, font=FONT_BODY, line_spacing=120)

cta_x = 36 + (tw + tgap_x)
cta_y = 90 + 3 * (th + tgap_y)
rect(S7, cta_x, cta_y, tw, th, RED)
text(S7, "Vamos aos prémios!  →", cta_x + 16, cta_y + 10, tw - 32, 26, size=17, color="#FFFFFF", font=FONT_HEAD, bold=True)
text(S7, "14 prémios individuais  ·  7 grandes prémios da época", cta_x + 16, cta_y + 37, tw - 32, 18, size=10, color="#FEE2E2", font=FONT_BODY)

notes(
    S7,
    "Ler devagar cada uma das 7 pistas enquanto o pessoal tenta adivinhar quem é quem na sala! "
    "No fim, clicar/avançar com energia: \"Vamos aos prémios!\"",
)

out_path = BASE / "scratch/slides_batch_v2.json"
out_path.write_text(json.dumps(ops, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Wrote {len(ops)} ops ({deleted_count} deletes + {len(ops)-deleted_count} rebuild ops) to {out_path}")
