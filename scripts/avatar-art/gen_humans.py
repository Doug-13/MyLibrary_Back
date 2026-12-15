import cairosvg, os, sys
OUT=sys.argv[1]
SK={'escura':('#6B4226','#55331D'),'morena':('#A0673F','#86522F'),'parda':('#C68A5B','#A9714A'),'clara':('#F2C9A5','#DDAE88'),'asiatica':('#EBC08F','#D3A473')}
def face(skin):
    s,sh=SK[skin]
    return (f'<path d="M58 256 Q58 196 128 188 Q198 196 198 256Z" fill="{{shirt}}"/>'
            f'<rect x="112" y="160" width="32" height="34" rx="10" fill="{sh}"/>'
            f'<ellipse cx="78" cy="124" rx="10" ry="14" fill="{s}"/><ellipse cx="178" cy="124" rx="10" ry="14" fill="{s}"/>'
            f'<ellipse cx="128" cy="118" rx="50" ry="58" fill="{s}"/>')
def features(skin, glasses=False, beard=None, lips='#B5525B', eyecol='#2B2B2B'):
    s,sh=SK[skin]
    out=(f'<circle cx="108" cy="120" r="6" fill="{eyecol}"/><circle cx="148" cy="120" r="6" fill="{eyecol}"/>'
         f'<path d="M98 104 Q108 98 118 104" stroke="#2B2B2B" stroke-width="4" fill="none" stroke-linecap="round"/>'
         f'<path d="M138 104 Q148 98 158 104" stroke="#2B2B2B" stroke-width="4" fill="none" stroke-linecap="round"/>'
         f'<path d="M128 124 Q124 138 130 140" stroke="{sh}" stroke-width="4" fill="none" stroke-linecap="round"/>'
         f'<path d="M114 152 Q128 162 142 152" stroke="{lips}" stroke-width="5" fill="none" stroke-linecap="round"/>')
    if beard:
        out+=f'<path d="M80 128 Q82 178 128 182 Q174 178 176 128 Q168 160 150 164 Q128 150 106 164 Q88 160 80 128Z" fill="{beard}"/><path d="M114 154 Q128 162 142 154" stroke="#F4D6D6" stroke-width="4" fill="none" stroke-linecap="round"/>'
    if glasses:
        out+=(f'<g fill="rgba(255,255,255,.15)" stroke="{glasses}" stroke-width="4"><rect x="90" y="106" width="34" height="28" rx="9"/><rect x="132" y="106" width="34" height="28" rx="9"/></g>'
              f'<path d="M124 118 L132 118" stroke="{glasses}" stroke-width="4"/>')
    return out
H={
 'curto': lambda c: f'<path d="M76 112 Q72 56 128 54 Q184 56 180 112 Q170 80 128 78 Q86 80 76 112Z" fill="{c}"/>',
 'topete': lambda c: f'<path d="M76 116 Q66 50 130 44 Q196 48 180 116 Q176 84 150 80 Q120 92 96 82 Q80 90 76 116Z" fill="{c}"/>',
 'black': lambda c: f'<circle cx="128" cy="86" r="66" fill="{c}"/><circle cx="76" cy="110" r="26" fill="{c}"/><circle cx="180" cy="110" r="26" fill="{c}"/>',
 'cacheado': lambda c: ''.join(f'<circle cx="{x}" cy="{y}" r="20" fill="{c}"/>' for x,y in [(80,92),(98,68),(128,58),(158,68),(176,92),(72,124),(184,124),(70,156),(186,156)]),
 'longo': lambda c: f'<path d="M70 120 Q66 52 128 50 Q190 52 186 120 L190 206 Q170 214 160 200 L164 110 Q150 84 128 82 Q104 84 92 110 L96 200 Q86 214 66 206Z" fill="{c}"/>',
 'coque': lambda c: f'<circle cx="128" cy="44" r="24" fill="{c}"/><path d="M76 116 Q72 58 128 56 Q184 58 180 116 Q170 82 128 80 Q86 82 76 116Z" fill="{c}"/>',
 'tranças': lambda c: f'<path d="M74 118 Q70 54 128 52 Q186 54 182 118 Q172 82 128 80 Q84 82 74 118Z" fill="{c}"/>'+''.join(f'<rect x="{x}" y="110" width="14" height="96" rx="7" fill="{c}"/>' for x in (62,180)),
 'chanel': lambda c: f'<path d="M70 150 Q62 52 128 50 Q194 52 186 150 L168 150 Q170 96 150 84 Q120 100 90 86 Q86 100 88 150Z" fill="{c}"/>',
 'careca': lambda c: '',
 'raspado': lambda c: f'<path d="M78 108 Q76 62 128 60 Q180 62 178 108 Q168 82 128 80 Q88 82 78 108Z" fill="{c}" opacity=".85"/>',
}
# id, bg, skin, hair style, hair color, glasses, beard, shirt
P=[
 ('leitora-1','#FFE3B3','escura','black','#1E1A18',None,None,'#E8574A'),
 ('leitor-1','#D6F0E0','escura','raspado','#1E1A18','#3B2F2F','#1E1A18','#4A90D9'),
 ('leitora-2','#E6E0F8','clara','longo','#E0B04A','#3B2F2F',None,'#3FA77A'),
 ('leitor-2','#FFD9D9','clara','topete','#6B4226',None,None,'#7B5EA7'),
 ('leitora-3','#DDEEFF','morena','cacheado','#3A2418',None,None,'#F2B33D'),
 ('leitor-3','#E3F5D0','parda','curto','#2B1D14','#C9732E','#2B1D14','#E8574A'),
 ('leitora-4','#FDE2E4','asiatica','chanel','#1A1A1A','#E8574A',None,'#4A90D9'),
 ('leitor-4','#FFF1C7','asiatica','curto','#1A1A1A',None,None,'#3FA77A'),
 ('leitora-5','#D4ECF7','escura','tranças','#1E1A18','#7B5EA7',None,'#F2B33D'),
 ('leitor-5','#F6E2FF','morena','careca','#000','#3B2F2F','#3A2418','#2F3A4A'),
 ('leitora-6','#E0F2EE','clara','coque','#B5562B',None,None,'#E8574A'),
 ('leitor-6','#FFF0E0','clara','curto','#B8BEC6','#3B2F2F','#B8BEC6','#4A90D9'),
 ('leitora-7','#FFE3B3','parda','longo','#2B1D14',None,None,'#7B5EA7'),
 ('leitor-7','#DDEEFF','escura','curto','#1E1A18',None,None,'#3FA77A'),
 ('leitora-8','#E6E0F8','clara','chanel','#B8BEC6','#3B2F2F',None,'#2F3A4A'),
 ('leitor-8','#D6F0E0','parda','cacheado','#2B1D14','#3B2F2F',None,'#F2B33D'),
]
for pid,bg,skin,hs,hc,gl,beard,shirt in P:
    back=H[hs](hc) if hs in ('longo','tranças','black','cacheado','chanel') else ''
    front=H[hs](hc) if hs not in ('longo','tranças','black','cacheado','chanel') else ''
    # for back styles draw a fringe on top of face
    fringe=''
    if hs in ('longo','chanel'): fringe=f'<path d="M78 110 Q80 62 128 60 Q176 62 178 110 Q160 84 128 84 Q96 84 78 110Z" fill="{hc}"/>'
    if hs=='black': fringe=f'<path d="M84 94 Q90 66 128 64 Q166 66 172 94 Q152 80 128 80 Q104 80 84 94Z" fill="{hc}"/>'
    elif hs=='cacheado': fringe=f'<path d="M80 104 Q84 66 128 64 Q172 66 176 104 Q156 86 128 86 Q100 86 80 104Z" fill="{hc}"/>'
    if hs=='tranças': fringe=H['tranças'](hc).split('<rect')[0]
    body=back+face(skin).replace('{shirt}',shirt)+fringe+front+features(skin, gl, beard)
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><clipPath id="c"><circle cx="128" cy="128" r="128"/></clipPath><g clip-path="url(#c)"><rect width="256" height="256" fill="{bg}"/>{body}</g></svg>'
    cairosvg.svg2png(bytestring=svg.encode(), write_to=os.path.join(OUT,f'{pid}.png'), output_width=256, output_height=256)
print(len(P))
