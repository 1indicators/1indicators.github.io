import random, math, numpy as np
from scipy.spatial import Delaunay
from matplotlib.path import Path
random.seed(11); np.random.seed(11)
W,H=1200,800
body=[(300,330),(360,312),(420,300),(500,276),(560,250),(620,226),(670,222),(712,234),(752,258),(800,300),(850,348),(880,370),
 (888,352),(905,318),(935,286),(975,266),(1012,268),(982,282),(952,302),(928,332),(916,368),
 (934,410),(955,458),(975,500),(986,524),(976,540),(946,546),(914,536),(884,520),(850,516),(812,540),(776,560),(736,572),
 (764,604),(800,652),(832,698),(858,732),(848,746),(820,742),(794,706),(756,658),(716,616),
 (660,606),(560,612),(470,602),(432,610),
 (402,650),(364,700),(334,734),(308,746),(296,736),(326,690),(350,640),(354,600),(330,560),(306,500),(296,432),(296,398),
 (270,414),(246,456),(236,500),(226,522),(212,544),(232,536),(250,506),(260,460),(280,420),(298,382)]
far=[[(690,600),(696,680),(702,734),(682,744),(670,736),(672,680),(656,606)],
     [(480,600),(494,670),(500,734),(478,744),(466,736),(464,670),(444,602)]]
horn2=[(866,360),(884,326),(910,300),(944,288),(920,306),(900,334),(888,366)]
def tri(poly,n):
    path=Path(poly); xs=[p[0] for p in poly]; ys=[p[1] for p in poly]
    pts=list(poly)
    while len(pts)<len(poly)+n:
        q=(random.uniform(min(xs),max(xs)),random.uniform(min(ys),max(ys)))
        if path.contains_point(q,radius=-6): pts.append(q)
    T=Delaunay(np.array(pts)); out=[]
    for s in T.simplices:
        c=np.array(pts)[s].mean(0)
        if path.contains_point(c): out.append([pts[i] for i in s])
    return pts,out
P=lambda pts:' '.join(f'{x:.0f},{y:.0f}' for x,y in pts)
bp,bt=tri(body,170)
fars=[tri(f,10) for f in far]
eye=(906,404)
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">','''<defs>
<filter id="g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="g2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter>
<radialGradient id="halo" cx="55%" cy="50%" r="55%"><stop offset="0" stop-color="#39ff14" stop-opacity=".14"/><stop offset="1" stop-color="#39ff14" stop-opacity="0"/></radialGradient>
<linearGradient id="lg" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5dff3a"/><stop offset=".6" stop-color="#16a41c"/><stop offset="1" stop-color="#05360a"/></linearGradient>
<style>
.ch{fill:none;stroke:#39ff14;stroke-width:3;stroke-linejoin:round;stroke-dasharray:3000;stroke-dashoffset:3000;animation:dr 3s ease-out .2s forwards}
.eye{animation:ep 2.4s ease-in-out infinite}.tw{animation:tw 3s ease-in-out infinite}
@keyframes dr{to{stroke-dashoffset:0}}@keyframes ep{50%{opacity:.45}}@keyframes tw{50%{opacity:.1}}
@media (prefers-reduced-motion:reduce){.ch{animation:none;stroke-dashoffset:0}.eye,.tw{animation:none}}
</style></defs>''']
o.append('<g stroke="#39ff14" stroke-opacity=".05">'+''.join(f'<path d="M{x},0V{H}"/>' for x in range(0,W+1,50))+''.join(f'<path d="M0,{y}H{W}"/>' for y in range(0,H+1,50))+'</g>')
o.append('<ellipse cx="640" cy="440" rx="470" ry="320" fill="url(#halo)"/>')
# rising chart behind
y=690; pts=[]
for x in range(0,1201,24):
    y+=random.uniform(-26,16)-4; y=max(90,min(720,y)); pts.append((x,y))
o.append(f'<polyline class="ch" points="{P(pts)}" stroke-opacity=".35" filter="url(#g)"/>')
# speed streaks behind the bull (charging left->right)
for i in range(14):
    yy=random.uniform(260,640); x1=random.uniform(0,180); ln=random.uniform(80,220)
    o.append(f'<path d="M{x1:.0f},{yy:.0f}h{ln:.0f}" stroke="#39ff14" stroke-opacity="{random.uniform(.08,.3):.2f}" stroke-width="{random.choice([1,1.5,2])}" stroke-linecap="round"/>')
# particles drifting off the back
o.append('<g fill="#8dff6a">')
for i in range(70):
    x=random.uniform(60,420); yy=random.uniform(220,620); r=random.uniform(.8,2.6)
    o.append(f'<circle class="{"tw" if i%3==0 else ""}" style="animation-delay:{(i%9)*.3:.1f}s" cx="{x:.0f}" cy="{yy:.0f}" r="{r:.1f}" opacity="{random.uniform(.25,.8):.2f}"/>')
o.append('</g>')
# far legs (dim)
for fp,ft in fars:
    for t in ft: o.append(f'<polygon points="{P(t)}" fill="#0b3d0e" fill-opacity=".9" stroke="#39ff14" stroke-opacity=".3" stroke-width="1"/>')
# glow underlay
o.append(f'<polygon points="{P(body)}" fill="#39ff14" opacity=".28" filter="url(#g2)"/>')
# faceted body: shade each triangle by light from top-right
for t in bt:
    cx=sum(p[0] for p in t)/3; cy=sum(p[1] for p in t)/3
    l=max(0,min(1,(cx-200)/900*0.55+(1-(cy-210)/520)*0.45))+random.uniform(-.12,.12)
    a=0.12+0.55*max(0,min(1,l))
    o.append(f'<polygon points="{P(t)}" fill="url(#lg)" fill-opacity="{a:.2f}" stroke="#39ff14" stroke-opacity=".45" stroke-width="1"/>')
o.append(f'<polygon points="{P(body)}" fill="none" stroke="#39ff14" stroke-width="3" stroke-linejoin="round" filter="url(#g)"/>')
o.append(f'<polygon points="{P(horn2)}" fill="#39ff14" fill-opacity=".35" stroke="#39ff14" stroke-width="2.5" filter="url(#g)"/>')
o.append('<g fill="#d6ffc8">'+''.join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="2.2" opacity=".8"/>' for x,y in bp[::2])+'</g>')
o.append(f'<g class="eye" filter="url(#g)"><path d="M{eye[0]-20},{eye[1]-9} L{eye[0]+18},{eye[1]+3} L{eye[0]-10},{eye[1]+10}Z" fill="#f4fff0"/><circle cx="{eye[0]}" cy="{eye[1]}" r="16" fill="#39ff14" opacity=".35"/></g>')
o.append('<g fill="#e8ffe0" filter="url(#g)"><ellipse cx="975" cy="526" rx="5" ry="4"/></g>')
# breath puff from the nose
o.append('<g fill="#39ff14" opacity=".25" filter="url(#g2)"><ellipse cx="1030" cy="548" rx="44" ry="16"/></g>')
o.append('</svg>')
open('/tmp/1ind-site/assets/pricing-bull.svg','w').write('\n'.join(o))
