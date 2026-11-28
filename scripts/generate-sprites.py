"""Original 96x96 pixel sprites. Requires Pillow; never fetches external assets."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import math, json
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/animations'; OUT.mkdir(parents=True,exist_ok=True)
W=H=96
INK='#24201b'; GOLD='#f7c74c'; LIGHT='#ffe07a'; SHADE='#d99732'; EAR='#c58a36'; DARK='#9d6225'; RED='#d53532'; WHITE='#fff6d7'; PAPER='#fff9dc'; BLUE='#6798b0'
# Separate cycles; idle/sleep use longer holds on selected frames.
STATES={'idle':(32,10),'greeting':(24,12),'thinking':(28,12),'reading':(28,12),'writing':(24,12),'searching':(28,12),'happy':(24,14),'celebrating':(32,16),'confused':(24,12),'sad':(28,10),'sleeping':(32,8),'reminder':(24,12),'error':(24,12),'goodbye':(32,12)}
def sample(values,t):
    j=max(0,min(len(values)-1,t*(len(values)-1)));k=int(j);return round(values[k]*(1-(j-k))+values[min(k+1,len(values)-1)]*(j-k))
def frame(state,i):
    im=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(im)
    n,fps=STATES[state];t=i/(n-1);p=2*math.pi*t
    seq=lambda values:sample(values,t)
    jump=seq([0,0,-2,-2,4,9,11,10,6,0,-3,0,4,9,10,5,0,0]) if state=='celebrating' else 0
    bounce=round(2.7*abs(math.sin(p*3))) if state=='happy' else 0
    if state=='goodbye': dx=seq([0,0,0,0,0,0,3,9,18,29,44,63,88])
    else: dx=0
    dy=-jump-bounce
    if state=='goodbye' and t>.43:dy=-round(2*abs(math.sin((t-.43)*math.pi*12)))
    def pts(p,ox=0,oy=0): return [(x+dx+ox,y+dy+oy) for x,y in p]
    def poly(p,fill,outline=INK,ox=0,oy=0):
        q=pts(p,ox,oy); d.polygon(q,fill=fill)
        if outline: d.line(q+[q[0]],fill=outline,width=2)
    def line(p,fill=INK,width=2,ox=0,oy=0): d.line(pts(p,ox,oy),fill=fill,width=width)
    def ell(b,fill,outline=INK,ox=0,oy=0):
        a,b1,c,e=b; d.ellipse((a+dx+ox,b1+dy+oy,c+dx+ox,e+dy+oy),fill=fill,outline=outline,width=2 if outline else 1)
    def rect(b,fill,outline=INK,ox=0,oy=0):
        a,b1,c,e=b; d.rectangle((a+dx+ox,b1+dy+oy,c+dx+ox,e+dy+oy),fill=fill,outline=outline,width=1)
    # tail behind body, all frames share the same palette and proportions
    wag=round((8 if state in ('happy','greeting','celebrating','goodbye') else 3)*math.sin(p*(4 if state in ('happy','greeting','celebrating','goodbye') else 2)))
    if state=='sad': wag=seq([3,6,9,9,7,3])
    if state=='sleeping':
        poly([(67,74),(75,75),(82,70),(86,71),(84,77),(77,82),(66,82)],GOLD)
        breathing=round(2*(1-math.cos(p*2))/2); ell((31,61-breathing,75,83),GOLD); ell((48,69-breathing,74,82),SHADE,None)
        ell((15,75,42,84),LIGHT); ell((36,77,54,85),GOLD)
        hx=-10; hy=20-round(breathing/2)
    else:
        poly([(65,65),(73,64),(81,54+wag),(85,52+wag),(88,55+wag),(84,63+wag),(77,73),(65,76)],GOLD)
        breathing=round((1-math.cos(p*2))/2) if state=='idle' else 0; ell((32,43-breathing,71,83),GOLD); ell((52,59,72,82),SHADE,None); ell((46,60,71,83),GOLD)
        ell((49,73,76,85),GOLD); ell((54,75,72,82),LIGHT,None)
        # front legs, seated body
        poly([(36,52),(47,53),(49,69),(45,79),(47,84),(28,84),(27,79),(34,75)],GOLD)
        ell((26,76,46,85),LIGHT); line([(32,81),(32,84)],SHADE,1); line([(39,81),(39,84)],SHADE,1)
        hx=0; hy=-breathing
        if state=='thinking': hx=seq([0,0,2,4,4,4,2,0]); hy=seq([0,0,-1,-3,-3,-2,-1,0])
        if state in ('sad','reading','writing'): hy=seq([0,3,5,5,4,3,0]) if state!='sad' else seq([0,3,8,9,9,5,0])
        if state=='reading': hx=round(2*math.sin(p*2))
        if state=='writing': hx=round(1.5*math.sin(p*3))
        if state=='searching': hx=round(3*math.sin(p));hy=round(2*math.sin(p*2))
        if state=='error': hy=seq([0,-5,-7,-3,0,1,0])
        if state=='confused': hx=seq([0,1,3,3,3,0]);hy=seq([0,-2,-1,0,0,0])
        if state in ('greeting','reminder'): hy=round(-2*abs(math.sin(p*2)))
        if state=='celebrating': hy=round(1.5*math.sin(p*3))
    # red collar before head
    poly([(32,45),(52,43),(58,48),(54,54),(34,54),(30,51)],RED,ox=hx,oy=hy)
    rect((45,49,49,53),'#ffde5d',ox=hx,oy=hy)
    head_layer=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(head_layer)
    # distant floppy ear, head and foreground ear
    poly([(43,17),(54,17),(61,25),(62,35),(58,45),(52,46),(47,39),(46,27)],EAR,ox=hx,oy=hy)
    poly([(26,18),(35,13),(45,14),(52,19),(56,28),(54,40),(48,46),(36,47),(27,42),(24,34),(23,26)],GOLD,ox=hx,oy=hy)
    poly([(28,19),(36,16),(44,17),(48,20),(39,20),(32,23),(28,27)],LIGHT,None,ox=hx,oy=hy)
    # near ear long and droopy
    ear_drop=seq([0,2,5,5,4,0]) if state=='sad' else round(2*math.sin(p*3-.7)) if state in ('happy','celebrating','greeting','error','goodbye') else round(math.sin(p*2))
    poly([(45,20),(53,20),(59,28),(59,39),(55,48+ear_drop),(49,49+ear_drop),(44,44+ear_drop),(43,35),(43,26)],EAR,ox=hx,oy=hy)
    line([(49,24),(53,28),(54,39),(51,45+ear_drop)],DARK,2,ox=hx,oy=hy)
    # muzzle facing left
    poly([(28,29),(20,30),(14,34),(14,40),(18,45),(28,47),(37,43),(40,36),(36,31)],LIGHT,ox=hx,oy=hy)
    ell((12,32,23,39),INK,None,ox=hx,oy=hy); rect((14,33,17,34),'#6c6258',None,ox=hx,oy=hy)
    blink=state=='sleeping' or (state=='idle' and i in (8,9,24)) or (state in ('reading','writing','sad','thinking') and i in (n//2,n//2+1))
    if blink: line([(29,26),(31,27),(34,26)],INK,2,ox=hx,oy=hy)
    else:
        ell((28,22,35,31),WHITE,ox=hx,oy=hy); gaze=round(math.sin(p*2)) if state in ('idle','reading','writing','searching') else 0; ell((29+gaze,25,32+gaze,29),INK,None,ox=hx,oy=hy)
        if state in ('confused','error'): line([(28,20),(32,18),(35,20)],INK,1,ox=hx,oy=hy)
    if state=='sad': line([(22,43),(27,40),(32,40)],INK,1,ox=hx,oy=hy)
    elif state in ('happy','celebrating','greeting','goodbye'):
        op=round(2*abs(math.sin(p*4)))+1; poly([(22,40),(31,40),(30,42+op),(26,43+op)],INK,ox=hx,oy=hy); rect((25,41+op,28,42+op),'#ef8074',None,ox=hx,oy=hy)
    elif state in ('confused','error'): ell((25,40,30,45),INK,None,ox=hx,oy=hy)
    else: line([(22,42),(27,43),(32,40)],INK,1,ox=hx,oy=hy)
    if state in ('thinking','confused'):
        angle=seq([0,-3,-9,-14,-14,-12,-4,0]) if state=='thinking' else seq([0,3,8,10,10,5,0])
        head_layer=head_layer.rotate(angle,Image.Resampling.NEAREST,center=(39+hx,34+hy))
    im.alpha_composite(head_layer); d=ImageDraw.Draw(im)
    # state props, in front of the same character
    if state=='reading':
        poly([(12,59),(25,60),(35,66),(47,61),(58,62),(55,80),(36,83),(16,77)],'#a64d37')
        poly([(13,56),(24,57),(35,63),(47,58),(57,59),(54,76),(36,79),(16,74)],PAPER)
        line([(35,63),(36,79)],SHADE,1)
        for y in (62,65,68): line([(19,y),(29,y+2)],'#9d9076',1); line([(41,y+2),(51,y)],'#9d9076',1)
        if .32<t<.73:
            flip=(t-.32)/.41; edge=round(55-39*flip); peak=round(8*math.sin(math.pi*flip));poly([(35,63),(edge,57-peak),(edge+1,74-peak),(36,79)],WHITE);line([(36,65),(edge,59-peak)],'#b9a884',1)
        ell((10,68,19,76),GOLD); ell((52,67,60,75),GOLD)
    elif state=='writing':
        poly([(15,69),(53,65),(65,79),(27,86)],PAPER)
        for y in (73,76,79): line([(25,y),(45,y-2)],'#aca18a',1)
        px=round(7*math.sin(p*2));py=round(2*math.sin(p*4));line([(23,77),(24+round(16*t),75)],'#84725c',1); line([(29+px,73+py),(44+px,54+py)],INK,5); line([(30+px,72+py),(43+px,55+py)],'#e7a42b',3)
        line([(28+px,74+py),(30+px,70+py)],INK,2); ell((35+px,61+py,43+px,69+py),GOLD)
    elif state=='searching':
        xx=round(8*math.sin(p)); yy=round(3*math.sin(p*2))
        line([(40+xx,66+yy),(51+xx,79+yy)],INK,6); line([(41+xx,67+yy),(50+xx,78+yy)],EAR,3)
        ell((21+xx,45+yy,45+xx,69+yy),BLUE); ell((25+xx,49+yy,41+xx,65+yy),'#cce5ed'); line([(28+xx,55+yy),(33+xx,51+yy)],WHITE,2); ell((42+xx,73+yy,50+xx,81+yy),GOLD)
    elif state in ('greeting','goodbye','reminder'):
        wave=round(-9*abs(math.sin(p*(3 if state=='greeting' else 2))));
        poly([(36,57),(29,53),(25,42+wave),(18,43+wave),(18,54+wave),(26,65),(36,67)],GOLD)
        ell((16,38+wave,27,50+wave),LIGHT)
        if i%4 in (1,2): line([(12,39+wave),(10,43+wave)],SHADE,1); line([(29,37+wave),(32,41+wave)],SHADE,1)
    elif state=='celebrating':
        poly([(38,56),(29,49),(22,47),(19,52),(24,59),(35,66)],GOLD)
        poly([(49,57),(57,50),(64,47),(67,53),(61,60),(52,65)],GOLD)
    # icons: block pixel glyphs, independent of OS fonts
    def glyph(kind,x,y,col=INK,scale=2):
        patterns={'?':['01110','10001','00001','00110','00100','00000','00100'],'!':['010','010','010','010','010','000','010'],'z':['11111','00010','00100','01000','11111'],'*':['00100','10101','01110','11111','01110','10101','00100']}
        for r,row in enumerate(patterns[kind]):
            for c,v in enumerate(row):
                if v=='1': d.rectangle((x+c*scale,y+r*scale,x+c*scale+scale-1,y+r*scale+scale-1),fill=col)
    if state=='thinking':
        for k in range(3):
            if t>k*.17 and t<.9: d.ellipse((59+k*9,11-k*2,62+k*9,14-k*2),fill=WHITE,outline=INK)
    if state=='confused': glyph('?',65,9+round(2*math.sin(p*2)),'#694a29',2)
    if state=='error': glyph('!',66,9,'#c9332e',3)
    if state=='reminder': glyph('!',66,12+round(3*abs(math.sin(p*2))),'#c9332e',2)
    if state=='sleeping':
        for j in range(3):
            q=(t+j/3)%1; glyph('z',round(58+27*q),round(30-27*q),'#645b50',1 if q<.4 else 2)
    if state=='celebrating' and .16<t<.9:
        glyph('*',round(1+2*math.sin(p*2)+2),round(7+4*math.cos(p*2)),'#e8ab26',1); glyph('*',76,round(20+8*math.sin(p*3)),'#d34a37',1)
        if jump>7:glyph('*',7,39,'#6798b0',1)
    if state=='goodbye' and i==n-1: return Image.new('RGBA',(W,H))
    return im
manifest={}
for state,(n,fps) in STATES.items():
    sheet=Image.new('RGBA',(W*n,H))
    for i in range(n):sheet.paste(frame(state,i),(W*i,0))
    sheet.save(OUT/f'{state}.png',optimize=True)
    manifest[state]={'file':f'{state}.png','frames':n,'frameWidth':W,'frameHeight':H,'fps':fps}
    if state in ('idle','sleeping'):
        holds=[round(1000/fps)]*n
        for k in ([0,5,13,18,29] if state=='idle' else [0,8,16,24]): holds[k]=550 if state=='idle' else 380
        manifest[state]['frameMs']=holds
(OUT/'sprites.json').write_text(json.dumps(manifest,indent=2)+'\n')
# optional overview for QA (not runtime asset)
preview=Image.new('RGB',(4*220,4*222),'#f7f4e9'); draw=ImageDraw.Draw(preview)
for j,s in enumerate(STATES):
    x=(j%4)*220; y=(j//4)*222
    draw.text((x+12,y+9),s.upper(),fill=INK)
    f=frame(s,STATES[s][0]//3 if s!='goodbye' else 6).resize((192,192),Image.Resampling.NEAREST)
    preview.paste(f,(x+14,y+25),f)
preview.save(ROOT/'sprite-preview.png')

# Lightweight animated preview; not shipped as a runtime asset.
frames=[]
for tick in range(48):
    canvas=Image.new('RGB',(4*148,4*151),'#f7f4e9');d=ImageDraw.Draw(canvas)
    for j,(state,(n,fps)) in enumerate(STATES.items()):
        x=(j%4)*148;y=(j//4)*151;d.text((x+7,y+5),state.upper(),fill=INK)
        spec=manifest[state];dur=spec.get('frameMs',[1000/fps]*n);clock=(tick*100)%sum(dur);i=0
        while i<n-1 and clock>=dur[i]:clock-=dur[i];i+=1
        f=frame(state,i).resize((128,128),Image.Resampling.NEAREST);canvas.paste(f,(x+10,y+20),f)
    frames.append(canvas)
frames[0].save(ROOT/'animation-preview.gif',save_all=True,append_images=frames[1:],duration=100,loop=0,optimize=True,disposal=2)
