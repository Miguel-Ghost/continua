from pathlib import Path
from xml.sax.saxutils import escape
import json

from reportlab.pdfgen import canvas
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'output' / 'pdf' / 'Triptico - Continua - Feria de Proyectos 2026 II.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
CAP = ROOT / '.work' / 'presentation-captures'
ASSET = Path(__file__).resolve().parent

for name, filename in [('Body', 'calibri.ttf'), ('BodyBold', 'calibrib.ttf'),
                       ('BodyItalic', 'calibrii.ttf'), ('Head', 'segoeuib.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(Path('C:/Windows/Fonts') / filename)))
pdfmetrics.registerFontFamily('Body', normal='Body', bold='BodyBold', italic='BodyItalic', boldItalic='BodyBold')

W, H = landscape(A4)
ORANGE = colors.HexColor('#C2410C')
DEEP = colors.HexColor('#3F2119')
INK = colors.HexColor('#3D3029')
MUTED = colors.HexColor('#786255')
PALE = colors.HexColor('#FFF0E3')
CREAM = colors.HexColor('#FFFBF7')
LINE = colors.HexColor('#EFDFD2')
WHITE = colors.white
STATS = []
c = canvas.Canvas(str(OUT), pagesize=(W, H), pageCompression=1)
c.setTitle('Continúa | Tríptico de la Feria de Proyectos 2026-II')
c.setAuthor('Grupo 1 - Gestión de Proyectos - FIIS / UNI')
c.setSubject('Prototipo de alerta temprana y acompañamiento universitario')
c.setViewerPreference('Duplex', 'DuplexFlipShortEdge')
c.setViewerPreference('PrintScaling', 'None')

def rect(x, top, w, h, fill):
    c.setFillColor(fill)
    c.rect(x, H-top-h, w, h, fill=1, stroke=0)

def rule(x, top, w, color=LINE, weight=.6):
    c.setStrokeColor(color)
    c.setLineWidth(weight)
    c.line(x, H-top, x+w, H-top)

def text(txt, x, top, width, size=11, leading=None, color=INK, font='Body', gap=0, align=0):
    style = ParagraphStyle('local', fontName=font, fontSize=size,
                           leading=leading or size*1.28, textColor=color,
                           spaceBefore=0, spaceAfter=0, alignment=align,
                           allowWidows=0, allowOrphans=0)
    para = Paragraph(txt, style)
    _, h = para.wrap(width, H)
    if top+h > H-22:
        raise ValueError(f'Texto fuera del área segura: {txt[:70]} termina en {top+h:.1f}')
    para.drawOn(c, x, H-top-h)
    STATS.append({'page': c.getPageNumber(), 'text': para.getPlainText(),
                  'x': round(x,2), 'y': round(top,2), 'width': round(width,2), 'height': round(h,2)})
    return top+h+gap

def image(path, x, top, width, max_height=None):
    pic = ImageReader(str(path))
    iw, ih = pic.getSize()
    scale = min(width/iw, max_height/ih) if max_height else width/iw
    w, h = iw*scale, ih*scale
    c.drawImage(pic, x+(width-w)/2, H-top-h, w, h, mask='auto')
    return top+h

def kicker(label, x, top, width):
    rule(x, top, 27, ORANGE, 2.8)
    return text(label, x, top+10, width, size=8.6, font='Head', color=ORANGE, gap=12)

def heading(label, x, top, width, size=21):
    return text(label, x, top, width, size=size, leading=size*1.08, font='Head', color=DEEP, gap=14)

def section(label, body, x, top, width, size=11.2, gap=14):
    y = text(label, x, top, width, size=12, font='BodyBold', color=ORANGE, gap=4)
    return text(body, x, y, width, size=size, gap=gap)

def footer(x, width, label):
    rule(x, 551, width)
    text(label, x, 559, width, size=7.4, color=MUTED)

def fold_marks(positions):
    c.setStrokeColor(colors.HexColor('#D7C7BC'))
    c.setLineWidth(.45)
    for x in positions:
        c.line(x, H-5, x, H-11)
        c.line(x, 5, x, 11)

def bullet(label, x, top, width, number=None, size=11.2):
    if number is None:
        c.setFillColor(ORANGE)
        c.circle(x+2.5, H-top-7, 1.8, fill=1, stroke=0)
        return text(label, x+13, top, width-13, size=size, gap=6)
    text(str(number).zfill(2), x, top-1, 22, size=12, font='Head', color=ORANGE)
    return text(label, x+30, top, width-30, size=size, gap=9)

# EXTERIOR: solapa más corta, contraportada, portada.
cuts = [0,97*mm,197*mm,W]
rect(0, 0, cuts[1], H, CREAM)
rect(cuts[1], 0, cuts[2]-cuts[1], H, PALE)
rect(cuts[2], 0, W-cuts[2], H, WHITE)
fold_marks(cuts[1:3])

x, w = 24, cuts[1]-48
y = kicker('EL RETO', x, 28, w)
y = heading('Una alerta necesita contexto', x, y, w)
y = text('Las dificultades para continuar los estudios pueden pasar inadvertidas cuando la información está dispersa y el seguimiento no tiene un responsable claro.', x, y, w, size=11.5, gap=20)
y = section('Información fragmentada', 'Los sistemas académicos y de aprendizaje guardan señales en distintos lugares.', x, y, w)
y = section('Señales difíciles de interpretar', 'Una puntuación necesita evidencia y contexto para orientar la revisión del tutor.', x, y, w)
y = section('Capacidad de atención limitada', 'Priorizar casos y conocer la carga de cada tutor ayuda a organizar el acompañamiento.', x, y, w, gap=17)
rule(x, y, w, ORANGE, 1)
y = text('Nuestra propuesta', x, y+12, w, size=10, font='Head', color=ORANGE, gap=7)
text('Reunir las señales, entender su aporte y organizar una respuesta humana.', x, y, w, size=17, leading=20, font='BodyBold', color=DEEP)
footer(x, w, 'CONTINÚA / GESTIÓN DE PROYECTOS')

x, w = cuts[1]+24, cuts[2]-cuts[1]-48
y = kicker('GRUPO 1 / UNI', x, 28, w)
y = heading('Equipo y alcance', x, y, w)
y = text('Facultad de Ingeniería Industrial y de Sistemas<br/>Escuela de Ingeniería de Sistemas', x, y, w, size=10.5, gap=17)
y = text('INTEGRANTES', x, y, w, size=8.5, font='Head', color=ORANGE, gap=7)
for name in ['Miguel Anderson Inocente Caro', 'Anthony Kevin Fernández Carbajal',
             'Yeison Stiven Urbano Chocce', 'Richard Roy Condori Cutipa']:
    y = text(escape(name), x, y, w, size=11, leading=14, gap=5)
y += 9
y = text('<b>Curso:</b> Gestión de Proyectos<br/><b>Docente:</b> Canchano Caro, Javier Tolentino', x, y, w, size=10.5, gap=18)
rule(x, y, w, colors.HexColor('#E4BEA5'))
y = text('Prototipo funcional local', x, y+12, w, size=12, font='Head', color=DEEP, gap=7)
y = text('Utiliza datos ficticios y una fórmula demostrativa sin entrenamiento. El modelo entrenado, los valores SHAP y las integraciones institucionales están pendientes.', x, y, w, size=10.3, leading=13.2, gap=16)
y = text('BASE DEL PROYECTO', x, y, w, size=8.3, font='Head', color=ORANGE, gap=6)
text('Artículo: <i>Sistema de alerta temprana con inteligencia artificial explicable para la retención universitaria en el Perú.</i><br/>Capturas: demostración local de Continúa.', x, y, w, size=9.1, leading=11.5, color=MUTED)
footer(x, w, 'FERIA Y CONCURSO DE PROYECTOS FIIS 2026-II')

x, w = cuts[2]+24, W-cuts[2]-48
image(ASSET/'image2.png', x, 27, 35, 47)
text('UNIVERSIDAD NACIONAL<br/>DE INGENIERÍA', x+47, 32, w-47, size=9.5, leading=12, font='BodyBold', color=DEEP)
text('FIIS / Ingeniería de Sistemas', x+47, 61, w-47, size=8.3, color=MUTED)
y = text('FERIA DE PROYECTOS / 2026-II', x, 101, w, size=8.4, font='Head', color=ORANGE)
y = text('Continúa', x, y+15, w, size=35, leading=41, font='Head', color=ORANGE, gap=11)
y = heading('Alerta temprana y acompañamiento universitario', x, y, w, size=21)
y = text('Señales comprensibles para orientar la tutoría y dar seguimiento a cada caso.', x, y, w, size=11.7, leading=15.2, gap=17)
image(CAP/'panel-general.jpg', x, y, w)
text('Panel general del software', x, 464, w, size=8.5, color=MUTED)
rule(x, 493, w, ORANGE, 1.2)
text('Tecnología para apoyar<br/>la revisión humana', x, 505, w, size=13.6, leading=16.2, font='BodyBold', color=DEEP)
footer(x, w, 'REACT + TYPESCRIPT / JAVA + SPRING BOOT')
c.showPage()

# INTERIOR: lectura de izquierda a derecha. El último panel es la solapa.
cuts = [0,100*mm,200*mm,W]
rect(0, 0, W, H, WHITE)
rect(cuts[1], 0, cuts[2]-cuts[1], H, CREAM)
fold_marks(cuts[1:3])

x, w = 24, cuts[1]-48
y = kicker('01 / DETECTAR', x, 28, w)
y = heading('Del dato al seguimiento', x, y, w)
y = text('La ficha reúne cortes de las semanas 4 a 6 y conserva el historial de cada estudiante.', x, y, w, size=11.4, gap=16)
y = text('Cinco dimensiones en la demo', x, y, w, size=12, font='BodyBold', color=ORANGE, gap=8)
for name in ['Académica', 'Desvinculación', 'Económica', 'Institucional', 'Trayectoria']:
    y = bullet(name, x, y, w, size=10.8)
y += 5
y = text('Ruta de atención', x, y, w, size=12, font='BodyBold', color=ORANGE, gap=10)
for n, label in enumerate(['Revisar la señal y su evidencia.', 'Priorizar la alerta según su nivel.',
                            'Asignar un tutor de la facultad.', 'Registrar la intervención y actualizar su estado.'],1):
    y = bullet(label, x, y, w, number=n, size=10.6)
y = image(CAP/'intervenciones.jpg', x, y+4, w)
text('Seguimiento con responsable y estado.', x, y+6, w, size=8.3, color=MUTED)
footer(x, w, 'HISTORIAL Y REVISIÓN HUMANA')

x, w = cuts[1]+24, cuts[2]-cuts[1]-48
y = kicker('02 / ENTENDER', x, 28, w)
y = heading('Explicaciones que se pueden revisar', x, y, w)
y = text('La ficha muestra cuánto aporta cada dimensión a la puntuación demostrativa y permite consultar la señal utilizada.', x, y, w, size=11.4, gap=17)
y = image(CAP/'explicabilidad.jpg', x, y, w)
y = text('Aportes de las dimensiones en un caso ficticio.', x, y+6, w, size=8.1, color=MUTED, gap=17)
y = text('¿Qué significa p.p.?', x, y, w, size=12, font='BodyBold', color=ORANGE, gap=7)
y = text('Son <b>puntos porcentuales</b>. Pasar de 13,03 % a 15,67 % representa un aumento de 2,64 p.p.', x, y, w, size=11.1, leading=14, gap=17)
y = section('Verificación humana', 'El tutor revisa la evidencia, confirma una señal o solicita su corrección. El sistema conserva la nota, el autor y la fecha.', x, y, w, size=11, gap=15)
rule(x, y, w)
text('La demo explica una fórmula ilustrativa. El cálculo de valores SHAP del modelo entrenado queda pendiente.', x, y+10, w, size=10.1, leading=13, color=MUTED)
footer(x, w, 'XAI / INTELIGENCIA ARTIFICIAL EXPLICABLE')

x, w = cuts[2]+24, W-cuts[2]-48
y = kicker('03 / EXPLORAR', x, 28, w)
y = heading('Simular escenarios sin alterar la ficha', x, y, w)
y = text('En la ficha del estudiante, abre <b>Explorar escenarios</b>:', x, y, w, size=11.2, gap=13)
for n, label in enumerate(['Ajusta una o más señales de 0 a 100.', 'Pulsa <b>Comparar escenario</b>.',
                            'Revisa el cambio de la puntuación.'], 1):
    y = bullet(label, x, y, w, number=n, size=10.9)
y = image(CAP/'simulador.jpg', x, y+7, w)
y = text('Ejemplo del simulador', x, y+12, w, size=12, font='BodyBold', color=ORANGE, gap=6)
y = text('De <b>35,70 %</b> a <b>25,33 %</b>', x, y, w, size=16, leading=19, font='BodyBold', color=DEEP, gap=7)
y = text('Al cambiar Académica de 81 a 40, la fórmula varía <b>-10,37 p.p.</b> en este caso ficticio.', x, y, w, size=10.5, leading=13.3, gap=13)
rule(x, y, w)
y = text('El escenario conserva intactos los cortes, las alertas y las intervenciones.', x, y+9, w, size=10.5, leading=13.3, gap=9)
text('Una variación del simulador no demuestra el efecto de una tutoría ni garantiza la retención.', x, y, w, size=10, leading=12.7, color=MUTED)
footer(x, w, 'ESCENARIOS HIPOTÉTICOS / DATOS FICTICIOS')

c.save()
reader = PdfReader(OUT)
assert len(reader.pages) == 2
all_text = '\n'.join(page.extract_text() for page in reader.pages)
for phrase in ['Continúa', 'Simular escenarios', '2,64 p.p.', '-10,37 p.p.', 'Richard Roy Condori Cutipa']:
    assert phrase in all_text, phrase
assert all(abs(float(page.mediabox.width)-W)<.1 and abs(float(page.mediabox.height)-H)<.1 for page in reader.pages)
(ASSET/'layout.json').write_text(json.dumps(STATS,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'path':str(OUT),'pages':len(reader.pages),'bytes':OUT.stat().st_size,'page_size':'A4 horizontal','panels':6},ensure_ascii=False))
