#!/usr/bin/env python3
"""
Gera/atualiza automaticamente o documento:
  "00 - LEIA-ME E NOVIDADES - Crab Boxing.docx"
a partir de public/assets/fighters.json, public/assets/changelog.json e crab-boxing.jpeg.

Usa apenas a biblioteca padrão do Python 3 (+ Pillow opcional para otimizar o banner).
"""

from __future__ import annotations

import io
import json
import os
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
FIGHTERS_JSON = ROOT / "public" / "assets" / "fighters.json"
CHANGELOG_JSON = ROOT / "public" / "assets" / "changelog.json"
BANNER_JPEG = ROOT / "crab-boxing.jpeg"
OUTPUT_DOCX = ROOT / "00 - LEIA-ME E NOVIDADES - Crab Boxing.docx"

EFFECT_DESCRIPTIONS: dict[str, str] = {
    "trickster": "Finta rápida + mola gigante giratória de pura malandragem",
    "roar_heavy": "Braços gigantes, aura vermelha, onda de choque e super knockback",
    "fireball": "Projétil e rastro flamejante que cruza o ringue em direção ao nariz",
    "holy_beam": "Feixe de luz celestial purificador com auréola e raio sagrado",
    "dash_retreat": "Investida veloz verde-neon com fuga automática para trás",
    "coin_shower": "Aura dourada e chuva brilhante de moedas giratórias",
    "drumstick_melody": "Virada dupla de bateria com rajada de notas musicais e baquetas",
    "classic_burst": "Explosão clássica estilo arcade",
}


def load_banner_bytes() -> tuple[bytes | None, int, int]:
    """Carrega crab-boxing.jpeg otimizado para caber com nitidez e peso leve no .docx."""
    if not BANNER_JPEG.exists():
        return None, 0, 0
    try:
        from PIL import Image  # type: ignore

        with Image.open(BANNER_JPEG) as im:
            im = im.convert("RGB")
            if im.width > 1100:
                ratio = 1100 / im.width
                im = im.resize((1100, int(im.height * ratio)), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            im.save(buf, format="JPEG", quality=84, optimize=True)
            return buf.getvalue(), im.width, im.height
    except Exception:
        return BANNER_JPEG.read_bytes(), 1200, 675


def p_xml(
    text: str,
    *,
    bold: bool = False,
    italic: bool = False,
    size_pt: float = 10.5,
    color: str = "1E293B",
    align: str = "left",
    space_before: int = 40,
    space_after: int = 120,
    shading: str | None = None,
    left_indent: int = 0,
) -> str:
    sz = int(round(size_pt * 2))
    rpr = [f'<w:sz w:val="{sz}"/>', f'<w:szCs w:val="{sz}"/>', f'<w:color w:val="{color}"/>']
    rpr.append('<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>')
    if bold:
        rpr.append("<w:b/>")
    if italic:
        rpr.append("<w:i/>")

    ppr = [
        f'<w:spacing w:before="{space_before}" w:after="{space_after}" w:line="276" w:lineRule="auto"/>',
        f'<w:jc w:val="{align}"/>',
    ]
    if left_indent > 0:
        ppr.append(f'<w:ind w:left="{left_indent}"/>')
    if shading:
        ppr.append(f'<w:shd w:val="clear" w:color="auto" w:fill="{shading}"/>')

    return (
        f"<w:p>"
        f"<w:pPr>{''.join(ppr)}</w:pPr>"
        f"<w:r><w:rPr>{''.join(rpr)}</w:rPr><w:t xml:space=\"preserve\">{escape(text)}</w:t></w:r>"
        f"</w:p>"
    )


def rich_p_xml(
    runs: list[tuple[str, bool, str]],
    *,
    size_pt: float = 10.5,
    space_before: int = 40,
    space_after: int = 100,
    left_indent: int = 0,
    shading: str | None = None,
) -> str:
    sz = int(round(size_pt * 2))
    ppr = [f'<w:spacing w:before="{space_before}" w:after="{space_after}" w:line="276" w:lineRule="auto"/>']
    if left_indent > 0:
        ppr.append(f'<w:ind w:left="{left_indent}"/>')
    if shading:
        ppr.append(f'<w:shd w:val="clear" w:color="auto" w:fill="{shading}"/>')
    run_xml = []
    for text, bold, color in runs:
        rpr = [
            f'<w:sz w:val="{sz}"/>',
            f'<w:szCs w:val="{sz}"/>',
            f'<w:color w:val="{color}"/>',
            '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>',
        ]
        if bold:
            rpr.append("<w:b/>")
        run_xml.append(
            f'<w:r><w:rPr>{"".join(rpr)}</w:rPr><w:t xml:space="preserve">{escape(text)}</w:t></w:r>'
        )
    return f"<w:p><w:pPr>{''.join(ppr)}</w:pPr>{''.join(run_xml)}</w:p>"


def heading_xml(text: str, level: int = 1) -> str:
    if level == 1:
        return p_xml(
            text,
            bold=True,
            size_pt=15,
            color="0F172A",
            space_before=240,
            space_after=100,
            shading="FEF3C7",
        )
    return p_xml(
        text,
        bold=True,
        size_pt=12.5,
        color="1D4ED8",
        space_before=200,
        space_after=80,
    )


def banner_xml(width_px: int, height_px: int) -> str:
    # Largura alvo ~6.2 polegadas (5669280 EMU) mantendo proporção
    target_cx = 5669280
    target_cy = int(target_cx * (height_px / max(1, width_px)))
    return f"""
    <w:p>
      <w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="160"/></w:pPr>
      <w:r>
        <w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
            <wp:extent cx="{target_cx}" cy="{target_cy}"/>
            <wp:docPr id="1" name="Crab Boxing Banner"/>
            <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                  <pic:nvPicPr>
                    <pic:cNvPr id="1" name="crab-boxing.jpeg"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="rIdBanner"/>
                    <a:stretch><a:fillRect/></a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm><a:off x="0" y="0"/><a:ext cx="{target_cx}" cy="{target_cy}"/></a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    """


def table_xml(headers: list[str], rows: list[list[str]], col_widths_dxa: list[int]) -> str:
    borders = (
        '<w:tblBorders>'
        '<w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        '<w:left w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        '<w:right w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
        '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
        '</w:tblBorders>'
    )
    tbl_pr = (
        '<w:tblPr>'
        '<w:tblW w:w="9360" w:type="dxa"/>'
        '<w:jc w:val="center"/>'
        f"{borders}"
        '<w:tblCellMar>'
        '<w:top w:w="70" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/>'
        '<w:left w:w="110" w:type="dxa"/><w:right w:w="110" w:type="dxa"/>'
        '</w:tblCellMar>'
        '</w:tblPr>'
    )
    grid = "".join(f'<w:gridCol w:w="{w}"/>' for w in col_widths_dxa)

    def make_row(cells: list[str], is_header: bool, idx: int) -> str:
        fill = "0F172A" if is_header else ("F8FAFC" if idx % 2 == 1 else "FFFFFF")
        color = "FFD166" if is_header else "1E293B"
        out = []
        for ci, val in enumerate(cells):
            w = col_widths_dxa[ci]
            out.append(
                f'<w:tc><w:tcPr><w:tcW w:w="{w}" w:type="dxa"/>'
                f'<w:shd w:val="clear" w:color="auto" w:fill="{fill}"/></w:tcPr>'
                f'{p_xml(val, bold=is_header or ci == 0, size_pt=9.5, color=color, space_before=20, space_after=20)}'
                f"</w:tc>"
            )
        return f"<w:tr>{''.join(out)}</w:tr>"

    rows_xml = [make_row(headers, True, 0)]
    for i, row in enumerate(rows):
        rows_xml.append(make_row(row, False, i))
    return f"<w:tbl>{tbl_pr}<w:tblGrid>{grid}</w:tblGrid>{''.join(rows_xml)}</w:tbl>"


def build_document() -> None:
    fighters = json.loads(FIGHTERS_JSON.read_text(encoding="utf-8"))
    changelog = json.loads(CHANGELOG_JSON.read_text(encoding="utf-8"))

    current_version = changelog.get("currentVersion", "v1.4")
    releases = changelog.get("releases", [])
    latest_release = releases[0] if releases else None

    regular_fighters = [
        f
        for f in fighters
        if not f.get("secret", False)
        and not f.get("konamiUnlock", False)
        and not f.get("piBackdoorUnlock", False)
        and f.get("id") != "sparring"
    ]

    banner_bytes, bw, bh = load_banner_bytes()

    body: list[str] = []
    if banner_bytes:
        body.append(banner_xml(bw, bh))

    body.append(
        p_xml(
            f"CRAB BOXING — Manual & Novidades ({current_version})",
            bold=True,
            size_pt=20,
            color="0F172A",
            align="center",
            space_before=60,
            space_after=80,
        )
    )
    body.append(
        p_xml(
            "Bem-vindo ao ringue do Crab Boxing! Escolha seu lutador, encare os colegas em partidas locais, "
            "na rede (LAN com QR Code), no Modo Campeonato ou embarque na volta ao mundo no Modo História.",
            size_pt=10.5,
            color="334155",
            align="center",
            space_before=20,
            space_after=180,
        )
    )

    # 1. Novidades da versão atual (changelog.json)
    body.append(heading_xml(f"O Que Há de Novo na Versão {current_version}", level=1))
    if latest_release:
        body.append(
            p_xml(
                f"{latest_release['title']} ({latest_release['date']})",
                bold=True,
                size_pt=11,
                color="1D4ED8",
                space_before=40,
                space_after=80,
            )
        )
        for hl in latest_release.get("highlights", []):
            body.append(
                rich_p_xml(
                    [("▸  ", True, "D97706"), (hl, False, "1E293B")],
                    left_indent=240,
                    space_after=70,
                )
            )

    # 2. Elenco de Lutadores e Golpes Especiais (fighters.json)
    body.append(heading_xml("1. Elenco & Golpes Especiais (Special Punches)", level=2))
    body.append(
        p_xml(
            "Cada lutador possui uma barra de Especial (0% a 100%) que carrega ao acertar golpes (+12% em 1 pt, "
            "+20% em 2 pts) e também sobe ao receber dano (+10%), abrindo espaço para viradas épicas! "
            "Quando atingir 100%, dispare a técnica assinatura do seu personagem:"
        )
    )

    fighter_rows: list[list[str]] = []
    for f in regular_fighters:
        spec = f.get("special", {})
        eff = spec.get("effectType", "classic_burst")
        desc = EFFECT_DESCRIPTIONS.get(eff, "Golpe especial exclusivo de alto impacto")
        name_col = f"{f['name']} ({f.get('countryName', 'Ringue')})"
        spec_col = f"{spec.get('name', 'Super Soco')} ({spec.get('damagePoints', 8)} pts)"
        fighter_rows.append([name_col, spec_col, desc])

    body.append(
        table_xml(
            ["Lutador (Território)", "Golpe Especial", "Estilo / Efeito"],
            fighter_rows,
            [2500, 2600, 4260],
        )
    )
    body.append(
        rich_p_xml(
            [
                ("Regra de Ouro: ", True, "B45309"),
                (
                    "Apenas um lutador pode executar um Golpe Especial por vez. Quem ativar primeiro trava a arena até o golpe terminar!",
                    False,
                    "1E293B",
                ),
            ],
            space_before=100,
            space_after=120,
            shading="FFFBEB",
        )
    )

    # 3. Counter Hit
    body.append(heading_xml("2. Nova Mecânica: Counter Hit!", level=2))
    body.append(p_xml("Golpes Especiais são devastadores, mas não são invencíveis!"))
    body.append(
        rich_p_xml(
            [
                ("Como funciona: ", True, "0F172A"),
                (
                    "Se você acertar um soco rápido no nariz do adversário enquanto ele estiver executando um Golpe Especial, você dispara um Counter Hit.",
                    False,
                    "1E293B",
                ),
            ],
            left_indent=200,
        )
    )
    body.append(
        rich_p_xml(
            [
                ("Punição e Recompensa: ", True, "0F172A"),
                (
                    "O especial do oponente é cancelado na hora (sem dano fantasma), ele fica atordoado por 1,2s (Stun Estendido) e você ainda ganha +1 ponto bônus e +15% na barra de Especial!",
                    False,
                    "1E293B",
                ),
            ],
            left_indent=200,
        )
    )

    # 4. Modo História, Telas Pós-Luta e Campeonato
    body.append(heading_xml("3. Modo História (Volta ao Mundo), Pós-Luta SF2 & Campeonato", level=2))
    body.append(
        rich_p_xml(
            [
                ("Conquiste o Mapa-Múndi (6 Lutas): ", True, "0F172A"),
                (
                    "Cada campanha sorteia 6 desafiantes regulares em rota aleatória até o cinturão de Campeão Mundial (com o Bigode em Bigodestão reservado como Chefe Final tradicional).",
                    False,
                    "1E293B",
                ),
            ],
            left_indent=200,
        )
    )
    body.append(
        rich_p_xml(
            [
                ("Telas Clássicas de Pós-Luta (SF2): ", True, "0F172A"),
                (
                    "Ao fim de cada combate, os retratos exclusivos de Vitória e Derrota aparecem com frases personalizadas, placar detalhado (1 pt, 2 pts e Especiais) e contagem regressiva de CONTINUE? no Modo História.",
                    False,
                    "1E293B",
                ),
            ],
            left_indent=200,
        )
    )
    body.append(
        rich_p_xml(
            [
                ("Modo Campeonato (Local & LAN): ", True, "0F172A"),
                (
                    "Reúna de 4 a 8 jogadores em chaves eliminatórias automáticas (Quartas, Semifinal e Grande Final) com espectadores ao vivo no LAN e Pódio com confetes!",
                    False,
                    "1E293B",
                ),
            ],
            left_indent=200,
        )
    )

    # 5. Segredos do Underworld (sem spoilers!)
    body.append(heading_xml("4. Mistérios nas Profundezas... (Segredos!)", level=2))
    body.append(
        p_xml(
            "Há rumores de que o título de Campeão Mundial não é o verdadeiro fim do Modo História... "
            "Dizem que aqueles que demonstrarem domínio absoluto no ringue — vencendo seus oponentes com "
            "uma vantagem esmagadora — podem abrir uma fenda para um reino oculto muito abaixo da superfície.",
            italic=True,
            color="7F1D1D",
        )
    )
    body.append(
        p_xml(
            "Três entidades lendárias aguardam nas sombras por desafiantes dignos. Quanto mais cedo na reta final "
            "você provar sua superioridade, mais fundo poderá descer... e apenas quem derrotar os três guardiões "
            "conquistará o título secreto de Salvador do Mundo! (Você consegue descobrir a condição exata para abrir o portal?)",
            color="334155",
        )
    )

    # 6. Controles Rápidos (PC + Gamepad + Android Touch)
    body.append(heading_xml("Controles Rápidos (PC, Gamepad & Android)", level=1))
    body.append(
        table_xml(
            ["Ação", "Jogador 1 (PC)", "Jogador 2 (PC)", "Gamepad", "Android / Touch"],
            [
                ["Mover (8 direções)", "W, A, S, D", "Setas Direcionais", "Analógico / D-Pad", "Analógico Virtual Esq."],
                ["Soco (1 pt / 2 pts)", "Espaço ou F", "Enter ou L", "Botão A / X", "Botão SOCO (Dir.)"],
                ["Especial (100%)", "E, Shift Esq. ou segurar", "K, Shift Dir. ou segurar", "Y / Triângulo / R1", "Botão ESPECIAL (Dourado)"],
                ["Pausar / Voltar", "P / Esc", "P / Esc", "Start / B", "Botão || ou Voltar Android"],
            ],
            [1800, 1820, 1820, 1820, 2100],
        )
    )
    body.append(
        rich_p_xml(
            [
                ("Dica de Pontuação: ", True, "0F172A"),
                (
                    "Assim como no clássico original de Atari, só vale ponto acertar em cheio no nariz do adversário (1 pt no soco longo, 2 pts no soco curto). Quem fizer 100 pontos primeiro vence por Nocaute (K.O.)!",
                    False,
                    "1E293B",
                ),
            ],
            space_before=100,
            space_after=120,
            shading="F1F5F9",
        )
    )

    # 7. Como Jogar (Desktop, Android APK & LAN com QR Code)
    body.append(heading_xml("Como Jogar (PC, Android APK & Multiplayer LAN)", level=1))
    body.append(
        rich_p_xml(
            [
                ("No PC (Windows / Linux): ", True, "0F172A"),
                (
                    "Baixe e extraia o .zip (Windows) ou .tar.gz (Linux) e execute o binário Crab Boxing — tudo já está embutido em um único arquivo leve!",
                    False,
                    "1E293B",
                ),
            ],
            left_indent=200,
        )
    )
    body.append(
        rich_p_xml(
            [
                ("No Celular (Android APK): ", True, "0F172A"),
                (
                    "Instale o app-release.apk (habilitando 'Instalar apps desconhecidos'). O jogo abre automaticamente em modo paisagem (Landscape) em tela cheia com controles multi-touch.",
                    False,
                    "1E293B",
                ),
            ],
            left_indent=200,
        )
    )
    body.append(
        rich_p_xml(
            [
                ("Multiplayer LAN com QR Code: ", True, "0F172A"),
                (
                    "Um jogador cria a sala (Host) — a tela exibe o IP e um QR Code nítido. Os colegas na mesma rede Wi-Fi podem tocar em 'ESCANEAR QR CODE' dentro do jogo ou apontar a câmera nativa do Android (deep link crabboxing://join) para entrar na hora sem digitar IP!",
                    False,
                    "1E293B",
                ),
            ],
            left_indent=200,
        )
    )

    document_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        f"<w:body>{''.join(body)}"
        '<w:sectPr>'
        '<w:pgSz w:w="11906" w:h="16838"/>'
        '<w:pgMar w:top="900" w:right="1100" w:bottom="900" w:left="1100" w:header="708" w:footer="708" w:gutter="0"/>'
        '</w:sectPr>'
        "</w:body></w:document>"
    )

    content_types_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Default Extension="jpeg" ContentType="image/jpeg"/>'
        '<Override PartName="/word/document.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
        "</Types>"
    )

    root_rels_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
        'Target="word/document.xml"/>'
        "</Relationships>"
    )

    doc_rels_entries = []
    if banner_bytes:
        doc_rels_entries.append(
            '<Relationship Id="rIdBanner" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" '
            'Target="media/banner.jpeg"/>'
        )
    doc_rels_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        f"{''.join(doc_rels_entries)}"
        "</Relationships>"
    )

    with zipfile.ZipFile(OUTPUT_DOCX, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types_xml)
        zf.writestr("_rels/.rels", root_rels_xml)
        zf.writestr("word/document.xml", document_xml)
        zf.writestr("word/_rels/document.xml.rels", doc_rels_xml)
        if banner_bytes:
            zf.writestr("word/media/banner.jpeg", banner_bytes)

    size_kb = os.path.getsize(OUTPUT_DOCX) / 1024
    print(
        f"[update-manual-docx] Atualizado: {OUTPUT_DOCX.name} "
        f"({size_kb:.1f} KB | versão {current_version} | {len(regular_fighters)} lutadores regulares)"
    )


if __name__ == "__main__":
    build_document()
