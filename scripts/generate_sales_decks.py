#!/usr/bin/env python3
"""
Script generador de presentaciones ejecutivas oficiales en PowerPoint (.pptx) para QoreLiving y OJIAL Consulting.
Genera:
1. QoreLiving_Propuesta_Comercial_OJIAL.pptx
2. QoreLiving_Demo_Operativa_OJIAL.pptx
"""

import os
import sys
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

# Colores de la paleta oficial
COLOR_DARK_BG = RGBColor(15, 23, 42)       # Pizarra Profundo #0F172A
COLOR_DARK_CARD = RGBColor(30, 41, 59)     # Slate-800 #1E293B
COLOR_DARK_BORDER = RGBColor(51, 65, 85)   # Slate-700 #334155
COLOR_LIGHT_BG = RGBColor(248, 250, 252)   # Slate-50 #F8FAFC
COLOR_WHITE = RGBColor(255, 255, 255)      # White
COLOR_CARD_BORDER = RGBColor(226, 232, 240)# Slate-200 #E2E8F0

COLOR_EMERALD = RGBColor(5, 150, 105)      # Emerald-600 #059669
COLOR_EMERALD_LIGHT = RGBColor(16, 185, 129)# Emerald-500 #10B981
COLOR_EMERALD_BG = RGBColor(236, 253, 245) # Emerald-50 #ECFDF5

COLOR_BLUE = RGBColor(2, 132, 199)         # Sky/Cyan #0284C7
COLOR_BLUE_DARK = RGBColor(37, 99, 235)    # Blue-600 #2563EB
COLOR_BLUE_BG = RGBColor(240, 249, 255)    # Sky-50 #F0F9FF

COLOR_TEXT_DARK = RGBColor(15, 23, 42)     # Slate-900
COLOR_TEXT_MUTED = RGBColor(100, 116, 139) # Slate-500
COLOR_TEXT_LIGHT = RGBColor(241, 245, 249) # Slate-100
COLOR_TEXT_MUTED_LIGHT = RGBColor(148, 163, 184) # Slate-400

# Rutas de assets
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO_QORE_ICON = os.path.join(BASE_DIR, 'public/images/logo/qore-icon.png')
LOGO_QORE_HERO = os.path.join(BASE_DIR, 'public/icon-512.png')
LOGO_OJIAL_COLOR = os.path.join(BASE_DIR, 'public/images/ojial/ojial-logo-color-transparent.png')
LOGO_OJIAL_WHITE = os.path.join(BASE_DIR, 'public/images/ojial/ojial-logo-white.png')

SCREEN_TENANT = '/tmp/qore_screens/vista_1_tenant.png'
SCREEN_CASETA = '/tmp/qore_screens/vista_2_caseta.png'
SCREEN_CLUBHOUSE = '/tmp/qore_screens/vista_3_clubhouse.png'
SCREEN_COMUNICADOS = '/tmp/qore_screens/vista_4_comunicados.png'


def create_deck():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    return prs


def add_slide_background(slide, is_dark=False):
    bg = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, 0, 0, Inches(13.333), Inches(7.5)
    )
    bg.fill.solid()
    bg.fill.fore_color.rgb = COLOR_DARK_BG if is_dark else COLOR_LIGHT_BG
    bg.line.fill.background()
    return bg


def add_header(slide, kicker_text, title_text, is_dark=False):
    # Header contenedor
    header_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.4), Inches(8.5), Inches(1.2))
    tf = header_box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_top = tf.margin_right = tf.margin_bottom = 0

    p_kicker = tf.paragraphs[0]
    p_kicker.text = kicker_text.upper()
    p_kicker.font.size = Pt(10)
    p_kicker.font.bold = True
    p_kicker.font.color.rgb = COLOR_EMERALD_LIGHT if is_dark else COLOR_EMERALD

    p_title = tf.add_paragraph()
    p_title.text = title_text
    p_title.font.size = Pt(22)
    p_title.font.bold = True
    p_title.font.color.rgb = COLOR_WHITE if is_dark else COLOR_TEXT_DARK
    p_title.space_before = Pt(4)

    # Logos en esquina superior derecha
    # Logo Qore
    if os.path.exists(LOGO_QORE_ICON):
        slide.shapes.add_picture(LOGO_QORE_ICON, Inches(10.2), Inches(0.42), height=Inches(0.55))
    
    # Divisor sutil
    div = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(10.85), Inches(0.45), Inches(0.015), Inches(0.48))
    div.fill.solid()
    div.fill.fore_color.rgb = COLOR_DARK_BORDER if is_dark else COLOR_CARD_BORDER
    div.line.fill.background()

    # Logo OJIAL
    ojial_logo = LOGO_OJIAL_WHITE if is_dark else LOGO_OJIAL_COLOR
    if os.path.exists(ojial_logo):
        slide.shapes.add_picture(ojial_logo, Inches(11.05), Inches(0.42), height=Inches(0.55))


def add_footer(slide, is_dark=False):
    footer_box = slide.shapes.add_textbox(Inches(0.8), Inches(7.05), Inches(11.733), Inches(0.35))
    tf = footer_box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_top = tf.margin_right = tf.margin_bottom = 0

    p = tf.paragraphs[0]
    p.text = "QoreLiving SaaS Residencial  ·  Una solución de transformación digital desarrollada y operada por OJIAL Consulting"
    p.font.size = Pt(9)
    p.font.color.rgb = COLOR_TEXT_MUTED_LIGHT if is_dark else COLOR_TEXT_MUTED


def add_card(slide, left, top, width, height, is_dark=False, border_color=None, bg_color=None):
    card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
    card.fill.solid()
    if bg_color:
        card.fill.fore_color.rgb = bg_color
    else:
        card.fill.fore_color.rgb = COLOR_DARK_CARD if is_dark else COLOR_WHITE

    if border_color:
        card.line.color.rgb = border_color
        card.line.width = Pt(1.5)
    else:
        card.line.color.rgb = COLOR_DARK_BORDER if is_dark else COLOR_CARD_BORDER
        card.line.width = Pt(1)
    return card


# ==============================================================================
# PRESENTACIÓN 1: PROPUESTA COMERCIAL Y PRECIOS
# ==============================================================================
def build_proposal_deck():
    prs = create_deck()

    # --------------------------------------------------------------------------
    # SLIDE 1: Portada Ejecutiva Co-Branding (Dark)
    # --------------------------------------------------------------------------
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide, is_dark=True)

    # Acento decorativo sutil
    accent_bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.8), Inches(1.1), Inches(1.2), Inches(0.06))
    accent_bar.fill.solid()
    accent_bar.fill.fore_color.rgb = COLOR_EMERALD_LIGHT
    accent_bar.line.fill.background()

    # Logos de portada en grande
    if os.path.exists(LOGO_QORE_HERO):
        slide.shapes.add_picture(LOGO_QORE_HERO, Inches(0.8), Inches(1.4), height=Inches(1.2))

    div_cover = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(2.25), Inches(1.5), Inches(0.02), Inches(1.0))
    div_cover.fill.solid()
    div_cover.fill.fore_color.rgb = COLOR_DARK_BORDER
    div_cover.line.fill.background()

    if os.path.exists(LOGO_OJIAL_WHITE):
        slide.shapes.add_picture(LOGO_OJIAL_WHITE, Inches(2.45), Inches(1.5), height=Inches(0.95))

    # Títulos principales
    title_box = slide.shapes.add_textbox(Inches(0.8), Inches(2.85), Inches(11.5), Inches(2.6))
    tf = title_box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_top = tf.margin_right = tf.margin_bottom = 0

    p_kicker = tf.paragraphs[0]
    p_kicker.text = "PROPTECH & ECOSSISTEMA SAAS RESIDENCIAL"
    p_kicker.font.size = Pt(12)
    p_kicker.font.bold = True
    p_kicker.font.color.rgb = COLOR_EMERALD_LIGHT

    p_h1 = tf.add_paragraph()
    p_h1.text = "Ecosistema SaaS de Operación,\nSeguridad Perimetral y Postventa Residencial"
    p_h1.font.size = Pt(36)
    p_h1.font.bold = True
    p_h1.font.color.rgb = COLOR_WHITE
    p_h1.space_before = Pt(8)

    p_sub = tf.add_paragraph()
    p_sub.text = "Digitalización Integral para Desarrolladores Inmobiliarios, Comités de Administración y Fraccionamientos"
    p_sub.font.size = Pt(16)
    p_sub.font.color.rgb = COLOR_TEXT_MUTED_LIGHT
    p_sub.space_before = Pt(12)

    # Tarjeta de co-branding y pie de portada
    bottom_card = add_card(slide, Inches(0.8), Inches(5.8), Inches(11.733), Inches(0.95), is_dark=True, border_color=COLOR_EMERALD)
    tf_b = bottom_card.text_frame
    tf_b.word_wrap = True
    tf_b.margin_left = Inches(0.25)
    tf_b.margin_top = Inches(0.2)
    p_b1 = tf_b.paragraphs[0]
    p_b1.text = "Propuesta Comercial y Modelo de Suscripción  ·  Solución Diseñada y Operada por OJIAL Consulting"
    p_b1.font.size = Pt(12)
    p_b1.font.bold = True
    p_b1.font.color.rgb = COLOR_WHITE
    p_b2 = tf_b.add_paragraph()
    p_b2.text = "México 2026  ·  Arquitectura Cloud Multi-Tenant  ·  SLA de Alta Disponibilidad  ·  PWA Nativa iOS & Android"
    p_b2.font.size = Pt(10)
    p_b2.font.color.rgb = COLOR_EMERALD_LIGHT
    p_b2.space_before = Pt(3)

    # --------------------------------------------------------------------------
    # SLIDE 2: Diagnóstico del Mercado Inmobiliario en México (Light)
    # --------------------------------------------------------------------------
    slide2 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide2, is_dark=False)
    add_header(slide2, "Diagnóstico y Problemática Residencial", "Los 4 Dolores Críticos en la Gestión de Fraccionamientos en México")
    add_footer(slide2, is_dark=False)

    pain_points = [
        ("1. Fricción y Vulnerabilidad en Caseta", [
            "• Filas de hasta 15-20 minutos en horarios pico de acceso y salida.",
            "• Bitácoras manuales en cuadernos de papel vulnerables y expuestas al público (riesgo legal LFPDPPP).",
            "• Ingreso descontrolado de paquetería y repartidores sin confirmación del residente."
        ]),
        ("2. Morosidad Crónica (20% al 35%)", [
            "• Conciliación manual de transferencias bancarias en hojas de Excel dispersas.",
            "• Falta de consecuencias técnicas: vecinos con adeudos siguen usando amenidades sin restricción.",
            "• Fricción interpersonal directa y desgaste social del comité de administración al cobrar."
        ]),
        ("3. Descontrol en Casa Club y Amenidades", [
            "• Reservaciones empalmadas gestionadas informalmente por mensajes de WhatsApp.",
            "• Desconocimiento del aforo real en albercas, asadores y salones; conflictos vecinales continuos.",
            "• Ausencia de un mecanismo digital objetivo que valide solvencia antes de permitir el ingreso."
        ]),
        ("4. Pérdidas en Postventa y Garantías (Desarrollador)", [
            "• Reclamos de vicios ocultos perdidos entre correos y mensajes, sin folios auditables para contratistas.",
            "• Desgaste en la entrega-recepción del fraccionamiento a la primera mesa directiva.",
            "• Afectación directa a la reputación comercial y valor de reventa de la desarrolladora inmobiliaria."
        ])
    ]

    card_positions = [
        (Inches(0.8), Inches(1.75)),
        (Inches(6.8), Inches(1.75)),
        (Inches(0.8), Inches(4.3)),
        (Inches(6.8), Inches(4.3)),
    ]

    for idx, (title, items) in enumerate(pain_points):
        left, top = card_positions[idx]
        card = add_card(slide2, left, top, Inches(5.733), Inches(2.35), is_dark=False)
        tf_c = card.text_frame
        tf_c.word_wrap = True
        tf_c.margin_left = Inches(0.25)
        tf_c.margin_top = Inches(0.2)
        tf_c.margin_right = Inches(0.25)

        p_t = tf_c.paragraphs[0]
        p_t.text = title
        p_t.font.size = Pt(13)
        p_t.font.bold = True
        p_t.font.color.rgb = COLOR_TEXT_DARK

        for item in items:
            p_i = tf_c.add_paragraph()
            p_i.text = item
            p_i.font.size = Pt(10)
            p_i.font.color.rgb = COLOR_TEXT_MUTED
            p_i.space_before = Pt(4)

    # --------------------------------------------------------------------------
    # SLIDE 3: Arquitectura Multiclúster y Gobernanza por Roles (Light)
    # --------------------------------------------------------------------------
    slide3 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide3, is_dark=False)
    add_header(slide3, "Arquitectura de Software y Gobernanza", "Estructura Multiclúster Diseñada para Desarrolladores y Privadas")
    add_footer(slide3, is_dark=False)

    roles = [
        ("Tenant Inmobiliario", "Desarrollador (SADASI)", COLOR_BLUE_DARK, [
            "• Tablero macro multiclúster",
            "• Monitoreo de garantías postventa",
            "• Asignación ágil de administradores",
            "• Métricas y analítica consolidada"
        ]),
        ("Administrador Local", "Mesa Directiva / Comité", COLOR_EMERALD, [
            "• Centro de operación de la privada",
            "• Corte de caja y cobranza auditada",
            "• Recibos inmutables foliados",
            "• Emisión de comunicados y multas"
        ]),
        ("Caseta de Vigilancia", "Guardias (PWA Táctil)", COLOR_TEXT_DARK, [
            "• Lectura QR dinámica en < 2 seg.",
            "• Validación de visitas y placas",
            "• Paquetería custodiada con PIN",
            "• Operación ágil 2x2 sin papel"
        ]),
        ("Casa Club / Staff", "Personal de Amenidades", COLOR_EMERALD, [
            "• Semáforo de solvencia en vivo",
            "• Bloqueo objetivo por adeudo",
            "• Acreditación de reservas activas",
            "• Bitácora digital de aforo"
        ]),
        ("App del Residente", "Familias / Habitantes", COLOR_BLUE_DARK, [
            "• Pases para visitas en 3 toques",
            "• Carnet QR dinámico anti-captura",
            "• Estado de cuenta y solvencia en vivo",
            "• Reporte de incidencias con foto"
        ])
    ]

    card_w = Inches(2.226)
    gap = Inches(0.15)
    for idx, (role_name, subtitle, pill_color, bullets) in enumerate(roles):
        left = Inches(0.8) + idx * (card_w + gap)
        top = Inches(1.75)
        height = Inches(4.9)
        card = add_card(slide3, left, top, card_w, height, is_dark=False)

        tf_r = card.text_frame
        tf_r.word_wrap = True
        tf_r.margin_left = Inches(0.15)
        tf_r.margin_top = Inches(0.2)
        tf_r.margin_right = Inches(0.15)

        p_rn = tf_r.paragraphs[0]
        p_rn.text = role_name
        p_rn.font.size = Pt(12)
        p_rn.font.bold = True
        p_rn.font.color.rgb = pill_color

        p_sub = tf_r.add_paragraph()
        p_sub.text = subtitle
        p_sub.font.size = Pt(9.5)
        p_sub.font.color.rgb = COLOR_TEXT_MUTED
        p_sub.space_before = Pt(2)

        p_div = tf_r.add_paragraph()
        p_div.text = "─────────────────"
        p_div.font.size = Pt(7)
        p_div.font.color.rgb = COLOR_CARD_BORDER
        p_div.space_before = Pt(6)

        for b in bullets:
            p_b = tf_r.add_paragraph()
            p_b.text = b
            p_b.font.size = Pt(9.5)
            p_b.font.color.rgb = COLOR_TEXT_DARK
            p_b.space_before = Pt(6)

    # --------------------------------------------------------------------------
    # SLIDE 4: Modelo de Precios Justificado (Light)
    # --------------------------------------------------------------------------
    slide4 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide4, is_dark=False)
    add_header(slide4, "Inversión y Planes SaaS", "Modelo de Precios Transparente y Justificado por Vivienda")
    add_footer(slide4, is_dark=False)

    pricing_plans = [
        ("PRIVADA STARTER", "$1,490 MXN", "/ mes por privada", "Hasta 80 viviendas  (~$18.60 MXN/casa/mes)", False, [
            "✓ Caseta de Vigilancia QR ilimitada (PWA)",
            "✓ Padrón de viviendas, residentes e inquilinos",
            "✓ Finanzas, adeudos y recibos oficiales",
            "✓ App del Residente con pases WhatsApp",
            "✓ Centro de comunicados y avisos generales",
            "✓ Mesa de ayuda digital con respuesta < 24h"
        ]),
        ("PRIVADA EXECUTIVE", "$2,490 MXN", "/ mes por privada", "Hasta 200 viviendas  (~$12.45 MXN/casa/mes)", True, [
            "★ MÁS POPULAR PARA PRIVADAS CON CASA CLUB",
            "✓ Todo lo incluido en Plan Starter",
            "✓ Módulo de Casa Club y agenda de amenidades",
            "✓ Semáforo de Solvencia en vivo en escáner",
            "✓ Custodia de Paquetería en caseta con PIN secreto",
            "✓ Alertas Web Push directas de cobranza por casa",
            "✓ Onboarding virtual y canal directo por WhatsApp"
        ]),
        ("TENANT CORPORATIVO", "$8 a $12 MXN", "/ mes por vivienda", "Desarrolladores Inmobiliarios (SADASI)", False, [
            "✓ Consola corporativa de macro-desarrollos",
            "✓ Módulo oficial de Garantías y Vicios Ocultos",
            "✓ Alta centralizada de administradores locales",
            "✓ Despliegue escalonado por etapas de entrega",
            "✓ Facturación corporativa unificada",
            "✓ SLA 99.9%, Account Manager y soporte 24/7"
        ])
    ]

    p_card_w = Inches(3.72)
    p_gap = Inches(0.28)
    for idx, (p_name, p_price, p_period, p_calc, is_highlight, p_feats) in enumerate(pricing_plans):
        left = Inches(0.8) + idx * (p_card_w + p_gap)
        top = Inches(1.75)
        height = Inches(4.9)
        border_col = COLOR_EMERALD if is_highlight else COLOR_CARD_BORDER
        bg_col = COLOR_EMERALD_BG if is_highlight else COLOR_WHITE
        card = add_card(slide4, left, top, p_card_w, height, is_dark=False, border_color=border_col, bg_color=bg_col)

        tf_p = card.text_frame
        tf_p.word_wrap = True
        tf_p.margin_left = Inches(0.2)
        tf_p.margin_top = Inches(0.25)
        tf_p.margin_right = Inches(0.2)

        p_pn = tf_p.paragraphs[0]
        p_pn.text = p_name
        p_pn.font.size = Pt(11)
        p_pn.font.bold = True
        p_pn.font.color.rgb = COLOR_EMERALD if is_highlight else COLOR_TEXT_MUTED

        p_pr = tf_p.add_paragraph()
        p_pr.text = p_price
        p_pr.font.size = Pt(24)
        p_pr.font.bold = True
        p_pr.font.color.rgb = COLOR_TEXT_DARK
        p_pr.space_before = Pt(4)

        p_per = tf_p.add_paragraph()
        p_per.text = p_period
        p_per.font.size = Pt(9.5)
        p_per.font.color.rgb = COLOR_TEXT_MUTED

        p_cl = tf_p.add_paragraph()
        p_cl.text = p_calc
        p_cl.font.size = Pt(10)
        p_cl.font.bold = True
        p_cl.font.color.rgb = COLOR_BLUE_DARK
        p_cl.space_before = Pt(4)

        p_dv = tf_p.add_paragraph()
        p_dv.text = "──────────────────────────────"
        p_dv.font.size = Pt(7)
        p_dv.font.color.rgb = COLOR_CARD_BORDER
        p_dv.space_before = Pt(6)

        for feat in p_feats:
            p_f = tf_p.add_paragraph()
            p_f.text = feat
            p_f.font.size = Pt(9.5)
            if feat.startswith("★"):
                p_f.font.bold = True
                p_f.font.color.rgb = COLOR_EMERALD
            else:
                p_f.font.color.rgb = COLOR_TEXT_DARK
            p_f.space_before = Pt(5)

    # --------------------------------------------------------------------------
    # SLIDE 5: Niveles de Soporte y Acompañamiento Incluidos (Light)
    # --------------------------------------------------------------------------
    slide5 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide5, is_dark=False)
    add_header(slide5, "Soporte, SLA y Continuidad Operativa", "Acompañamiento Estratégico Garantizado por OJIAL Consulting")
    add_footer(slide5, is_dark=False)

    support_tiers = [
        ("Nivel 1 · Soporte Starter", "Incluido en Plan Starter", COLOR_TEXT_DARK, [
            "• Mesa de ayuda digital mediante tickets y correo oficial.",
            "• Centro de conocimiento interactivo con guías paso a paso.",
            "• Videos demostrativos de uso para comités y residentes.",
            "• Tiempo de respuesta garantizado: Menor a 24 horas hábiles.",
            "• Actualizaciones automáticas de software y seguridad sin costo extra."
        ]),
        ("Nivel 2 · Soporte Executive", "Incluido en Plan Executive", COLOR_EMERALD, [
            "• Onboarding virtual guiado para la Mesa Directiva y Guardias.",
            "• Canal exclusivo y directo por WhatsApp para incidencias operativas.",
            "• Tiempo de respuesta prioritario: Menor a 4 horas hábiles.",
            "• Acompañamiento en la primera asamblea y entrega de accesos.",
            "• Sesión mensual virtual de revisión y optimización de cobranza."
        ]),
        ("Nivel 3 · Soporte Enterprise", "Alianza Desarrollador (SADASI)", COLOR_BLUE_DARK, [
            "• Acuerdo de Nivel de Servicio (SLA) 99.9% de disponibilidad cloud.",
            "• Executive Account Manager dedicado de OJIAL Consulting.",
            "• Capacitación presencial e in-situ a personal de vigilancia y staff.",
            "• Soporte técnico telefónico y guardia 24/7 en incidentes críticos.",
            "• Servicio completo de migración y depuración de padrones desde Excel."
        ])
    ]

    for idx, (s_title, s_sub, s_color, s_bullets) in enumerate(support_tiers):
        left = Inches(0.8) + idx * (p_card_w + p_gap)
        top = Inches(1.75)
        height = Inches(4.9)
        card = add_card(slide5, left, top, p_card_w, height, is_dark=False)

        tf_s = card.text_frame
        tf_s.word_wrap = True
        tf_s.margin_left = Inches(0.2)
        tf_s.margin_top = Inches(0.25)
        tf_s.margin_right = Inches(0.2)

        p_st = tf_s.paragraphs[0]
        p_st.text = s_title
        p_st.font.size = Pt(13)
        p_st.font.bold = True
        p_st.font.color.rgb = s_color

        p_ss = tf_s.add_paragraph()
        p_ss.text = s_sub
        p_ss.font.size = Pt(9.5)
        p_ss.font.color.rgb = COLOR_TEXT_MUTED
        p_ss.space_before = Pt(2)

        p_sd = tf_s.add_paragraph()
        p_sd.text = "──────────────────────────────"
        p_sd.font.size = Pt(7)
        p_sd.font.color.rgb = COLOR_CARD_BORDER
        p_sd.space_before = Pt(6)

        for b in s_bullets:
            p_b = tf_s.add_paragraph()
            p_b.text = b
            p_b.font.size = Pt(10)
            p_b.font.color.rgb = COLOR_TEXT_DARK
            p_b.space_before = Pt(7)

    # --------------------------------------------------------------------------
    # SLIDE 6: Retorno de Inversión y Caso de Negocio (Dark)
    # --------------------------------------------------------------------------
    slide6 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide6, is_dark=True)
    add_header(slide6, "Impacto Financiero y Caso de Negocio", "Retorno de Inversión (ROI) Inmediato para la Comunidad", is_dark=True)
    add_footer(slide6, is_dark=True)

    kpis = [
        ("+35%", "Cobranza Puntual", "El semáforo de solvencia en Casa Club y avisos push reducen drásticamente la morosidad desde el primer mes."),
        ("-65%", "Tiempos en Caseta", "Validación QR en menos de 2 segundos vs. 2 a 3 minutos del registro tradicional en libreta de papel."),
        ("$0 MXN", "Inversión en Hardware", "Opera como PWA nativa sobre cualquier smartphone o tablet Android/iOS sin comprar torniquetes propietarios."),
        ("100%", "Trazabilidad Jurídica", "Expediente digital inmutable de pagos, bitácora de paquetería y garantías de obra listo para entrega-recepción.")
    ]

    kpi_w = Inches(2.72)
    kpi_gap = Inches(0.28)
    for idx, (num, label, desc) in enumerate(kpis):
        left = Inches(0.8) + idx * (kpi_w + kpi_gap)
        top = Inches(1.85)
        height = Inches(3.4)
        card = add_card(slide6, left, top, kpi_w, height, is_dark=True, border_color=COLOR_EMERALD)

        tf_k = card.text_frame
        tf_k.word_wrap = True
        tf_k.margin_left = Inches(0.2)
        tf_k.margin_top = Inches(0.25)
        tf_k.margin_right = Inches(0.2)

        p_num = tf_k.paragraphs[0]
        p_num.text = num
        p_num.font.size = Pt(32)
        p_num.font.bold = True
        p_num.font.color.rgb = COLOR_EMERALD_LIGHT

        p_lbl = tf_k.add_paragraph()
        p_lbl.text = label
        p_lbl.font.size = Pt(13)
        p_lbl.font.bold = True
        p_lbl.font.color.rgb = COLOR_WHITE
        p_lbl.space_before = Pt(4)

        p_desc = tf_k.add_paragraph()
        p_desc.text = desc
        p_desc.font.size = Pt(10)
        p_desc.font.color.rgb = COLOR_TEXT_MUTED_LIGHT
        p_desc.space_before = Pt(8)

    # Contacto final
    cta_card = add_card(slide6, Inches(0.8), Inches(5.5), Inches(11.733), Inches(1.2), is_dark=True, border_color=COLOR_BLUE)
    tf_cta = cta_card.text_frame
    tf_cta.word_wrap = True
    tf_cta.margin_left = Inches(0.25)
    tf_cta.margin_top = Inches(0.2)
    p_c1 = tf_cta.paragraphs[0]
    p_c1.text = "Inicia tu Prueba Piloto de 30 Días sin Compromiso Financiero"
    p_c1.font.size = Pt(13)
    p_c1.font.bold = True
    p_c1.font.color.rgb = COLOR_WHITE

    p_c2 = tf_cta.add_paragraph()
    p_c2.text = "OJIAL Consulting  ·  contacto@ojialconsulting.com  ·  Tel/WhatsApp: +52 (55) 5451-8669  ·  www.ojialconsulting.com"
    p_c2.font.size = Pt(10)
    p_c2.font.color.rgb = COLOR_BLUE
    p_c2.space_before = Pt(4)

    out_path = os.path.join(BASE_DIR, 'QoreLiving_Propuesta_Comercial_OJIAL.pptx')
    prs.save(out_path)
    print(f"[OK] Presentación 1 guardada: {out_path}")


# ==============================================================================
# PRESENTACIÓN 2: DEMO OPERATIVA "UN DÍA EN LA VIDA"
# ==============================================================================
def build_demo_deck():
    prs = create_deck()

    # --------------------------------------------------------------------------
    # SLIDE 1: Portada Demo (Dark)
    # --------------------------------------------------------------------------
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide, is_dark=True)

    accent_bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.8), Inches(1.1), Inches(1.2), Inches(0.06))
    accent_bar.fill.solid()
    accent_bar.fill.fore_color.rgb = COLOR_EMERALD_LIGHT
    accent_bar.line.fill.background()

    if os.path.exists(LOGO_QORE_HERO):
        slide.shapes.add_picture(LOGO_QORE_HERO, Inches(0.8), Inches(1.4), height=Inches(1.2))

    div_cover = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(2.25), Inches(1.5), Inches(0.02), Inches(1.0))
    div_cover.fill.solid()
    div_cover.fill.fore_color.rgb = COLOR_DARK_BORDER
    div_cover.line.fill.background()

    if os.path.exists(LOGO_OJIAL_WHITE):
        slide.shapes.add_picture(LOGO_OJIAL_WHITE, Inches(2.45), Inches(1.5), height=Inches(0.95))

    title_box = slide.shapes.add_textbox(Inches(0.8), Inches(2.85), Inches(11.5), Inches(2.6))
    tf = title_box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_top = tf.margin_right = tf.margin_bottom = 0

    p_kicker = tf.paragraphs[0]
    p_kicker.text = "EXPERIENCIA DE USUARIO & GUÍA OPERATIVA"
    p_kicker.font.size = Pt(12)
    p_kicker.font.bold = True
    p_kicker.font.color.rgb = COLOR_EMERALD_LIGHT

    p_h1 = tf.add_paragraph()
    p_h1.text = "Un Día en la Vida con QoreLiving:\nTransformación Digital del Fraccionamiento"
    p_h1.font.size = Pt(36)
    p_h1.font.bold = True
    p_h1.font.color.rgb = COLOR_WHITE
    p_h1.space_before = Pt(8)

    p_sub = tf.add_paragraph()
    p_sub.text = "Demostración Práctica: De la Caseta de Vigilancia a la Gobernanza y Postventa"
    p_sub.font.size = Pt(16)
    p_sub.font.color.rgb = COLOR_TEXT_MUTED_LIGHT
    p_sub.space_before = Pt(12)

    bottom_card = add_card(slide, Inches(0.8), Inches(5.8), Inches(11.733), Inches(0.95), is_dark=True, border_color=COLOR_EMERALD)
    tf_b = bottom_card.text_frame
    tf_b.word_wrap = True
    tf_b.margin_left = Inches(0.25)
    tf_b.margin_top = Inches(0.2)
    p_b1 = tf_b.paragraphs[0]
    p_b1.text = "Demostración de Funcionalidades en Tiempo Real  ·  Desarrollado y Operado por OJIAL Consulting"
    p_b1.font.size = Pt(12)
    p_b1.font.bold = True
    p_b1.font.color.rgb = COLOR_WHITE
    p_b2 = tf_b.add_paragraph()
    p_b2.text = "Capturas reales tomadas del entorno productivo  ·  Plataforma PWA Responsiva  ·  Seguridad Criptográfica JWT"
    p_b2.font.size = Pt(10)
    p_b2.font.color.rgb = COLOR_EMERALD_LIGHT
    p_b2.space_before = Pt(3)

    # --------------------------------------------------------------------------
    # SLIDE 2: Escena 1 - Caseta de Vigilancia (Light)
    # --------------------------------------------------------------------------
    slide2 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide2, is_dark=False)
    add_header(slide2, "Escena 1 · Control de Acceso Perimetral", "Caseta de Vigilancia: Del Cuaderno de Papel al Escaneo en 2 Segundos")
    add_footer(slide2, is_dark=False)

    # Captura móvil de Caseta a la izquierda
    if os.path.exists(SCREEN_CASETA):
        # Marco de smartphone
        phone_card = add_card(slide2, Inches(0.8), Inches(1.75), Inches(2.6), Inches(5.0), is_dark=False, border_color=COLOR_TEXT_DARK)
        slide2.shapes.add_picture(SCREEN_CASETA, Inches(0.85), Inches(1.8), width=Inches(2.5))

    # Puntos de valor a la derecha
    content_card = add_card(slide2, Inches(3.65), Inches(1.75), Inches(8.883), Inches(5.0), is_dark=False)
    tf_c = content_card.text_frame
    tf_c.word_wrap = True
    tf_c.margin_left = Inches(0.35)
    tf_c.margin_top = Inches(0.3)
    tf_c.margin_right = Inches(0.35)

    p_t = tf_c.paragraphs[0]
    p_t.text = "Operación Ágil para Guardias en Dispositivos Móviles y Tablets"
    p_t.font.size = Pt(15)
    p_t.font.bold = True
    p_t.font.color.rgb = COLOR_TEXT_DARK

    features_caseta = [
        ("Lectura de Código QR en menos de 2 Segundos",
         "El guardia utiliza la cámara del dispositivo móvil para leer el pase QR del visitante o carnet del residente con validación criptográfica en tiempo real. Cero tiempo de captura manual."),
        ("Identificación de Placas y Tipo de Visita",
         "La pantalla muestra inmediatamente nombre completo, domicilio autorizado, placas vehiculares registradas y clasificación: Visita Social, Proveedor de Servicio o Delivery."),
        ("Custodia de Paquetería con PIN de Seguridad",
         "Recepción inmediata de entregas de Amazon, Mercado Libre o paquetería general. El sistema emite un PIN de 4 dígitos al residente para retirar el paquete sin extravíos."),
        ("Erradicación de Cuadernos y Privacidad Garantizada",
         "Cumplimiento cabal con la Ley Federal de Protección de Datos Personales (LFPDPPP). Ningún visitante ve la lista ni teléfonos de los demás colonos.")
    ]

    for title, desc in features_caseta:
        p_ft = tf_c.add_paragraph()
        p_ft.text = f"✓ {title}"
        p_ft.font.size = Pt(11)
        p_ft.font.bold = True
        p_ft.font.color.rgb = COLOR_EMERALD
        p_ft.space_before = Pt(10)

        p_fd = tf_c.add_paragraph()
        p_fd.text = desc
        p_fd.font.size = Pt(9.5)
        p_fd.font.color.rgb = COLOR_TEXT_MUTED
        p_fd.space_before = Pt(2)

    # --------------------------------------------------------------------------
    # SLIDE 3: Escena 2 - Experiencia del Residente (Light)
    # --------------------------------------------------------------------------
    slide3 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide3, is_dark=False)
    add_header(slide3, "Escena 2 · Autogestión Residencial Móvil", "El Residente: Control Total del Hogar y Visitas desde el Teléfono")
    add_footer(slide3, is_dark=False)

    res_cards = [
        ("1. Pases WhatsApp en 3 Toques", COLOR_EMERALD, [
            "• Programación rápida indicando nombre, fecha de vigencia y placas del invitado.",
            "• Genera enlace seguro con vista interactiva optimizada para enviar por WhatsApp.",
            "• El invitado abre su QR en el celular y lo muestra en caseta sin descargar apps.",
            "• El residente recibe notificación instantánea cuando su visita ingresa."
        ]),
        ("2. Carnet Dinámico Anti-Captura", COLOR_BLUE_DARK, [
            "• Código QR dinámico firmado con algoritmo HMAC que se regenera cada 60 segundos.",
            "• Imposible de reutilizar o compartir mediante capturas de pantalla estáticas.",
            "• Vinculado en tiempo real al estatus de solvencia financiera del domicilio.",
            "• Agiliza el carril de residentes en caseta para acceso expedito a toda la familia."
        ]),
        ("3. Finanzas, Recibos e Incidencias", COLOR_TEXT_DARK, [
            "• Semáforo de solvencia en vivo: 'Al Corriente' o detalle exacto de adeudo.",
            "• Descarga de recibos foliados emitidos por el administrador con validez contable.",
            "• Levantamiento de tickets de desperfectos en áreas comunes con fotografía.",
            "• Trazabilidad y seguimiento hasta que el comité o técnico resuelve el reporte."
        ])
    ]

    p_card_w = Inches(3.72)
    p_gap = Inches(0.28)
    for idx, (title, col, bullets) in enumerate(res_cards):
        left = Inches(0.8) + idx * (p_card_w + p_gap)
        top = Inches(1.75)
        height = Inches(4.9)
        card = add_card(slide3, left, top, p_card_w, height, is_dark=False)

        tf_r = card.text_frame
        tf_r.word_wrap = True
        tf_r.margin_left = Inches(0.2)
        tf_r.margin_top = Inches(0.25)
        tf_r.margin_right = Inches(0.2)

        p_t = tf_r.paragraphs[0]
        p_t.text = title
        p_t.font.size = Pt(13)
        p_t.font.bold = True
        p_t.font.color.rgb = col

        p_dv = tf_r.add_paragraph()
        p_dv.text = "──────────────────────────────"
        p_dv.font.size = Pt(7)
        p_dv.font.color.rgb = COLOR_CARD_BORDER
        p_dv.space_before = Pt(6)

        for b in bullets:
            p_b = tf_r.add_paragraph()
            p_b.text = b
            p_b.font.size = Pt(10)
            p_b.font.color.rgb = COLOR_TEXT_DARK
            p_b.space_before = Pt(8)

    # --------------------------------------------------------------------------
    # SLIDE 4: Escena 3 - Casa Club & Amenidades (Light)
    # --------------------------------------------------------------------------
    slide4 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide4, is_dark=False)
    add_header(slide4, "Escena 3 · Convivencia y Amenidades", "Casa Club: Reglas Claras, Aforo Controlado y Solvencia en Vivo")
    add_footer(slide4, is_dark=False)

    if os.path.exists(SCREEN_CLUBHOUSE):
        phone_card_ch = add_card(slide4, Inches(0.8), Inches(1.75), Inches(2.6), Inches(5.0), is_dark=False, border_color=COLOR_TEXT_DARK)
        slide4.shapes.add_picture(SCREEN_CLUBHOUSE, Inches(0.85), Inches(1.8), width=Inches(2.5))

    content_card_ch = add_card(slide4, Inches(3.65), Inches(1.75), Inches(8.883), Inches(5.0), is_dark=False)
    tf_ch = content_card_ch.text_frame
    tf_ch.word_wrap = True
    tf_ch.margin_left = Inches(0.35)
    tf_ch.margin_top = Inches(0.3)
    tf_ch.margin_right = Inches(0.35)

    p_tch = tf_ch.paragraphs[0]
    p_tch.text = "Gestión Imparcial y Digital de Áreas Comunes"
    p_tch.font.size = Pt(15)
    p_tch.font.bold = True
    p_tch.font.color.rgb = COLOR_TEXT_DARK

    features_clubhouse = [
        ("Semáforo Automático de Solvencia Condominal",
         "Al escanear el carnet QR en Casa Club, el sistema consulta el saldo en tiempo real. Si la vivienda tiene cuotas vencidas, la pantalla muestra alerta roja con el monto exacto del adeudo."),
        ("Eliminación de Discusiones Subjetivas con el Staff",
         "La validación técnica es neutral y automática. El personal de staff y los guardias quedan blindados de agresiones o reclamos: el sistema mismo condiciona el acceso a estar al corriente."),
        ("Verificación de Reservas y Aforos en Tiempo Real",
         "Confirmación visual instantánea de reservaciones aprobadas para alberca, asadores, palapa o canchas en el horario consultado, evitando invasión de áreas apartadas."),
        ("Bitácora Digital de Check-Ins Auditables",
         "Registro del titular residente, acompañantes e invitados para control sanitario, seguridad y trazabilidad en caso de algún incidente dentro de las instalaciones.")
    ]

    for title, desc in features_clubhouse:
        p_ft = tf_ch.add_paragraph()
        p_ft.text = f"✓ {title}"
        p_ft.font.size = Pt(11)
        p_ft.font.bold = True
        p_ft.font.color.rgb = COLOR_EMERALD
        p_ft.space_before = Pt(10)

        p_fd = tf_ch.add_paragraph()
        p_fd.text = desc
        p_fd.font.size = Pt(9.5)
        p_fd.font.color.rgb = COLOR_TEXT_MUTED
        p_fd.space_before = Pt(2)

    # --------------------------------------------------------------------------
    # SLIDE 5: Escena 4 - Administración y Desarrollador (Light)
    # --------------------------------------------------------------------------
    slide5 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide5, is_dark=False)
    add_header(slide5, "Escena 4 · Control Gerencial y Desarrollador", "Consola Web: Inteligencia Operativa, Finanzas y Postventa")
    add_footer(slide5, is_dark=False)

    # Captura panorámica superior
    screen_to_use = SCREEN_TENANT if os.path.exists(SCREEN_TENANT) else SCREEN_COMUNICADOS
    if os.path.exists(screen_to_use):
        screen_frame = add_card(slide5, Inches(0.8), Inches(1.75), Inches(11.733), Inches(2.7), is_dark=False, border_color=COLOR_CARD_BORDER)
        slide5.shapes.add_picture(screen_to_use, Inches(0.85), Inches(1.8), width=Inches(11.633), height=Inches(2.6))

    # 3 Cards de inteligencia operativa abajo
    sub_cards = [
        ("Comunicados en Cascada", COLOR_BLUE_DARK, [
            "Emisión masiva a clústeres completos o notificaciones directas por adeudo con Web Push nativo."
        ]),
        ("Finanzas Auditadas en Vivo", COLOR_EMERALD, [
            "Recaudado del mes, saldo en caja, control de morosos y conciliación ágil sin hojas de cálculo dispersas."
        ]),
        ("Garantías Postventa (SADASI)", COLOR_TEXT_DARK, [
            "Folios oficiales (SADASI-GAR-2026-XXXX) con bitácora fotográfica de obra y confirmación de satisfacción."
        ])
    ]

    sc_w = Inches(3.72)
    sc_gap = Inches(0.28)
    for idx, (sc_title, sc_col, sc_texts) in enumerate(sub_cards):
        left = Inches(0.8) + idx * (sc_w + sc_gap)
        top = Inches(4.65)
        height = Inches(2.0)
        card = add_card(slide5, left, top, sc_w, height, is_dark=False)

        tf_sc = card.text_frame
        tf_sc.word_wrap = True
        tf_sc.margin_left = Inches(0.2)
        tf_sc.margin_top = Inches(0.18)
        tf_sc.margin_right = Inches(0.2)

        p_t = tf_sc.paragraphs[0]
        p_t.text = sc_title
        p_t.font.size = Pt(11.5)
        p_t.font.bold = True
        p_t.font.color.rgb = sc_col

        for txt in sc_texts:
            p_x = tf_sc.add_paragraph()
            p_x.text = txt
            p_x.font.size = Pt(9.5)
            p_x.font.color.rgb = COLOR_TEXT_MUTED
            p_x.space_before = Pt(5)

    # --------------------------------------------------------------------------
    # SLIDE 6: Resumen de Beneficios y Cierre Comercial (Dark)
    # --------------------------------------------------------------------------
    slide6 = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_background(slide6, is_dark=True)
    add_header(slide6, "Conclusiones y Próximos Pasos", "Transforma la Operación de tus Desarrollos con QoreLiving", is_dark=True)
    add_footer(slide6, is_dark=True)

    pillars = [
        ("Para el Desarrollador (SADASI)", COLOR_BLUE_DARK, [
            "• Incremento inmediato en la plusvalía y atractivo comercial de venta del desarrollo.",
            "• Entrega-recepción ordenada con padrón digital depurado y reglas claras.",
            "• Canal formal e inmutable de atención a garantías y vicios ocultos."
        ]),
        ("Para el Comité de Administración", COLOR_EMERALD, [
            "• Incremento sustancial en la cobranza de cuotas desde el primer mes.",
            "• Control total del acceso perimetral y erradicación de bitácoras de papel.",
            "• Paz y armonía vecinal al delegar el cobro y acceso a reglas técnicas objetivas."
        ]),
        ("Para las Familias Residentes", COLOR_EMERALD_LIGHT, [
            "• Seguridad perimetral moderna y certeza de quién entra a su privada.",
            "• Facilidad para recibir visitas y paquetería en segundos desde su celular.",
            "• Transparencia absoluta en el manejo y aplicación de los fondos de mantenimiento."
        ])
    ]

    pil_w = Inches(3.72)
    pil_gap = Inches(0.28)
    for idx, (pil_title, pil_col, pil_bullets) in enumerate(pillars):
        left = Inches(0.8) + idx * (pil_w + pil_gap)
        top = Inches(1.85)
        height = Inches(3.4)
        card = add_card(slide6, left, top, pil_w, height, is_dark=True, border_color=COLOR_DARK_BORDER)

        tf_p = card.text_frame
        tf_p.word_wrap = True
        tf_p.margin_left = Inches(0.2)
        tf_p.margin_top = Inches(0.25)
        tf_p.margin_right = Inches(0.2)

        p_pt = tf_p.paragraphs[0]
        p_pt.text = pil_title
        p_pt.font.size = Pt(12.5)
        p_pt.font.bold = True
        p_pt.font.color.rgb = pil_col

        p_dv = tf_p.add_paragraph()
        p_dv.text = "──────────────────────────────"
        p_dv.font.size = Pt(7)
        p_dv.font.color.rgb = COLOR_DARK_BORDER
        p_dv.space_before = Pt(4)

        for b in pil_bullets:
            p_b = tf_p.add_paragraph()
            p_b.text = b
            p_b.font.size = Pt(9.5)
            p_b.font.color.rgb = COLOR_TEXT_MUTED_LIGHT
            p_b.space_before = Pt(7)

    # CTA Card
    cta_card2 = add_card(slide6, Inches(0.8), Inches(5.5), Inches(11.733), Inches(1.2), is_dark=True, border_color=COLOR_EMERALD)
    tf_cta2 = cta_card2.text_frame
    tf_cta2.word_wrap = True
    tf_cta2.margin_left = Inches(0.25)
    tf_cta2.margin_top = Inches(0.2)
    p_c1 = tf_cta2.paragraphs[0]
    p_c1.text = "Solicita una Demostración en Vivo o Arranca un Piloto de 30 Días"
    p_c1.font.size = Pt(13)
    p_c1.font.bold = True
    p_c1.font.color.rgb = COLOR_WHITE

    p_c2 = tf_cta2.add_paragraph()
    p_c2.text = "OJIAL Consulting  ·  Lic. Omar Jiménez  ·  contacto@ojialconsulting.com  ·  Tel/WhatsApp: +52 (55) 5451-8669"
    p_c2.font.size = Pt(10)
    p_c2.font.color.rgb = COLOR_EMERALD_LIGHT
    p_c2.space_before = Pt(4)

    out_path = os.path.join(BASE_DIR, 'QoreLiving_Demo_Operativa_OJIAL.pptx')
    prs.save(out_path)
    print(f"[OK] Presentación 2 guardada: {out_path}")


if __name__ == '__main__':
    print("Iniciando compilación de presentaciones ejecutivas oficiales...")
    build_proposal_deck()
    build_demo_deck()
    print("¡Ambas presentaciones se generaron exitosamente!")
