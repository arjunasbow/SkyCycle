"""Bake original ornament and star maps. Offline only. Python, Pillow, numpy, scipy."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import zoom, gaussian_filter

out = Path(__file__).resolve().parents[1] / 'public' / 'palace'
out.mkdir(exist_ok=True)
rng = np.random.default_rng(31241)
pi, sin, cos, exp = np.pi, np.sin, np.cos, np.exp


def grid(n):
    v, u = (np.indices((n, n), dtype=np.float32) + .5) / n
    return u, v, 2*u-1, 2*v-1


def noise(n, k):
    return zoom(rng.normal(size=(k, k)).astype('f'), n/k, order=3)


def rgb(code):
    return np.array(list(bytes.fromhex(code)), dtype='f')


def mix(a, b, t):
    return a + np.clip(t, 0, 1)[..., None]*(b-a)


def stroke(d, w, aa=.002):
    return np.clip(.5+(w-abs(d))/aa, 0, 1)


def save(name, c, alpha=None):
    if alpha is not None:
        c = np.dstack((c, alpha*255))
    Image.fromarray(np.uint8(np.clip(c, 0, 255))).save(out / (name+'.webp'), quality=93, method=5)


def star(x, y, n=8):
    a = (np.arctan2(y, x)+pi/n) % (2*pi/n)-pi/n
    return np.hypot(x, y)*(cos(a)+abs(sin(a))*.86)


def panels():
    # 4 x 4 atlas. Every panel has its own moulding or selvage.
    n = 512
    u, v, x, y = grid(n)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    gold, pearl, ink = rgb('edb863'), rgb('fff3c8'), rgb('142546')
    atlas = np.zeros((4*n, 4*n, 4))
    grain = noise(n, 240)*4 + noise(n, 24)*6 + noise(n, 6)*10
    metal = mix(rgb('8c471b'), pearl, .52+.25*sin(23*y)+.21*cos(13*y)+.12*sin(40*y+5*x))
    metal += grain[..., None]

    def panel(i, c, mask=1):
        block = atlas[i//4*n:(i//4+1)*n, i%4*n:(i%4+1)*n]
        block[:, :, :3] = c
        block[:, :, 3] = mask

    # Arabesque stars and alternating interlaced squares on glazed tile.
    for i, (base, enamel) in enumerate([('153654','28afaa'), ('191837','75315f'), ('215772','eee1cb')]):
        s, t = star(x,y), star(1-abs(x),1-abs(y))
        f = abs(sin(a*8+r*10))**3
        c = mix(rgb(base), rgb(enamel), .18+.55*f+.3*sin(24*s)+grain*.006)
        for q in (s, t):
            for d in (.31, .49, .85, .96):
                c = mix(c, ink, stroke(q-d,.031))
                c = mix(c, metal, stroke(q-d,.016))
                c = mix(c, pearl, stroke(q-d+.012,.004))
        c = mix(c, gold, stroke(r-.14-.06*cos(8*a),.015))
        panel(i,c)
    # Mirror shards with bevelled edges, reflecting a different patch of sky in each facet.
    X,Y = (x+y)*6, (x-y)*6
    m = np.floor(X)*32+np.floor(Y)
    value = .48+.22*sin(m*728)+.14*sin(m*34)+.18*cos(9*x+6*y)
    c = mix(rgb('263458'), rgb('fff7e2'), value)
    c += sin(m*13)[...,None]*np.array([27,3,-23])
    edge = np.minimum(abs(X%1-.5),abs(Y%1-.5))
    c = mix(c, ink, stroke(edge-.48,.02))
    c = mix(c, pearl, stroke(edge-.43,.025))
    panel(3, mix(c,metal,stroke(star(x,y)-.87,.018)))
    # Fluted shafts, repousse gold borders and silver crystal.
    flute = .5+.5*cos(16*pi*x)
    for i in range(4):
        col = mix(rgb(['102448','583322','497298','301839'][i]),
                  rgb(['19b6af','ffdb82','f1ffff','9869be'][i]), .17+.52*flute+.22*cos(6*x)+.1*y)
        col += (grain*.7+52*flute**6)[...,None]
        if i==1:
            col = metal.copy()
        vine = abs(sin(4*pi*x)*.48-y)
        for d in (vine, abs(cos(4*pi*x)*.48+y), abs(abs(y)-.81)):
            col = mix(col,ink,stroke(d,.077))
            col = mix(col,metal if i!=2 else rgb('a3f4ff'),stroke(d,.047))
            col = mix(col,pearl,stroke(d,.012))
        col = mix(col, pearl, stroke(abs(y)-.94,.04))
        panel(4+i,col)
    # Pierced mashrabiya and the long barbs of a peacock feather.
    d = np.minimum(abs(star(x,y)-.95), abs(star(1-abs(x),1-abs(y))-.95))
    panel(8,metal,stroke(d,.055))
    eye = np.hypot(x*1.25, (y+.32)*1.75)
    c = mix(rgb('042549'),rgb('12b49d'), .5+.3*cos(x*10)+.2*sin(85*(y+abs(x)*.68)))
    for radius, colour in zip([.79,.72,.67,.55,.49,.35,.29], [ink,gold,metal,rgb('009e8c'),rgb('0baecc'),rgb('243f9d'),rgb('100c43')]):
        c = mix(c,colour,stroke(eye,radius))
    c = mix(c,gold,stroke(x,.017)*(y>.1))
    panel(9, c+grain[...,None],stroke(x, np.sqrt(np.maximum(0,1-y*y))*(.67-.32*y)))
    # Layered translucent botanical shading. Parametric veins run base to tip.
    line = sin((x+.05*sin(y*5+x*8))*31)
    c = mix(rgb('882775'),rgb('ffa5be'),.4+.46*cos(4*x-1.6*y)+.19*y)
    c = mix(c,rgb('fff5db'), .25+.24*cos(x*4+y*4)+.48*(1-y)*.5)
    c = mix(c,rgb('ffbd48'), v**4)
    c += (30*line**12+grain*.36+58*exp(-abs(x)*90))[...,None]
    panel(10,mix(c,pearl,stroke(abs(x)-.97,.022)),1-.27*abs(x)**5)
    panel(11, rgb('ffffff'),exp(-r*r*5)*np.clip(3-3*r,0,1))
    # Stone and the glowing rib of a lantern.
    panel(12, mix(ink,rgb('604456'),.45+.4*sin(8*x+grain*.08)+grain*.01))
    panel(13, mix(rgb('ce5316'),pearl,.4+.5*cos(pi*x)+.25*sin(y*18)))
    panel(14, mix(rgb('29708c'),rgb('ecf9ff'),.5+.24*sin(a*8)+.22*cos(pi*y*5)))
    panel(15,rgb('ffffff'))
    save('inlay',atlas[:,:,:3],atlas[:,:,3])


def wheel(name, n):
    u,v,x,y = grid(n)
    r,a = np.hypot(x,y),np.arctan2(y,x)
    # The radial bands are cut apart and laid on separate curved surfaces at runtime.
    c = np.zeros((n,n,3),'f')
    alpha = np.zeros_like(r)
    grain = 8*noise(n,340)+10*noise(n,60)+18*noise(n,18)
    gold = mix(rgb('be7026'),rgb('fff1a7'),.55+.33*cos(11*a+53*r)+grain*.009)
    dark = rgb('100e2d')
    for j,(inner,outer,lobes) in enumerate([(.00,.195,12),(.195,.398,16),(.398,.605,24),(.605,.806,32),(.806,1,48)]):
        h = (r-inner)/(outer-inner)
        p = a*lobes/(2*pi)
        q = (p+.5)%1*2-1
        # A lancet, nested teardrops and a smaller counterpoint between each pair.
        leaf = np.hypot(q*.96, (h-.48)*1.95)+.24*abs(q)*(h-.5)
        bead = np.hypot(q, (h-.57)*2.1)
        cusp = np.hypot(1-abs(q), (h-.22)*2)
        idx = ((np.floor(p+.5)+j)%4).astype(int)
        cols = ['13c6b8','8443dc','f74a9d','1f94eb']
        tone = np.array([rgb(k) for k in cols])[idx]
        tone = mix(tone, rgb(['ffd263','fa7183','19cebd','5869d4','cd528c'][j]),.63)
        light = .51+.23*cos(leaf*19)+.17*cos(17*q)*sin(21*h)+.23*sin(q*3)+grain*.007
        enamel = mix(dark,tone,light)
        enamel += (exp(-bead**2*9)*154+exp(-cusp**2*32)*110)[...,None]
        metal = gold
        mask = (h>=0)&(h<1)
        opacity = np.maximum(stroke(leaf,.97),stroke(cusp,.42))
        for d,w in [(leaf-.93,.046),(leaf-.79,.017),(leaf-.59,.029),(bead-.33,.04),
                    (cusp-.43,.031),(cusp-.26,.036),(h-.04,.022),(h-.95,.022),
                    (h-.5-.36*cos(q*pi),.013)]:
            enamel = mix(enamel,dark,stroke(d,w+.025))
            enamel = mix(enamel,metal,stroke(d,w))
            opacity = np.maximum(opacity,stroke(d,w+.025))
        enamel = mix(enamel,rgb('fff6c1'),stroke(bead,.09))
        c[mask] = enamel[mask]
        alpha[mask] = opacity[mask]
    save(name,c,alpha)


def cathedral():
    # Dark leading around bright petal-shaped lights. Twelve tall lancets
    # alternate with a smaller, amber quatrefoil, all set into a stone wheel.
    n=1280
    u,v,x,y=grid(n)
    r,a=np.hypot(x,y),np.arctan2(y,x)
    q=(a*6/pi+.5)%1-.5
    i=np.floor(a*6/pi+.5).astype(int)
    grain=noise(n,28)*13+noise(n,76)*11+noise(n,400)*14
    stone=mix(rgb('090a1b'),rgb('48385b'),.5+.32*sin(r*40)+.006*grain)
    metal=mix(rgb('71391f'),rgb('ffd67e'),.53+.35*cos(a*5+17*r)+.003*grain)
    red,blue,teal,amber=[rgb(k) for k in ['ed152d','1545fd','00c5a1','ff8826']]
    c=stone.copy()
    for j in range(4):
        if j==0:
            b=(r-.54)/.326
            w=q*2.35
        elif j==1:
            w=(.5-abs(q))*2.3
            b=(r-.807)/.177
        elif j==2:
            w=((a*24/pi+.5)%1-.5)*2.65
            b=(r-.918)/.081
        else:
            w=x*5
            b=y*5
        h=np.arctan2(b,w)
        s=np.hypot(w,b)+.13*abs(w*b)
        petal=np.hypot(w,b)+.133*cos(4*h)
        col=np.array([red,blue,teal,red,blue,amber])[(i+j)%6]
        pieces=sin(np.floor((h+pi)*4/pi)*93+np.floor(s*6)*13)
        glass=mix(col,np.array([blue,teal,red,amber])[(i+j)%4],.49+.44*pieces)
        glass=mix(glass,amber,stroke(s-.69,.074))
        glass=mix(glass,teal,stroke(petal-.3,.14))
        glass*= (.81+.24*pieces+grain*.006)[...,None]
        glass+=(121*exp(-s*s*24)+33*exp(-abs(petal-.4)*12))[...,None]
        for d,t in [(s-1,.073),(petal-.43,.025),(s-.57,.022),(s-.8,.023),(sin(h*4),.065)]:
            glass=mix(glass,rgb('0a081d'),stroke(d,t+.018))
        glass=mix(glass,metal,stroke(s-1,.021))
        glass=mix(glass,rgb('ffe793'),stroke(s,.096))
        c=mix(c,glass,stroke(s,1.055))
    for k in [.191,.215,.974,.989]:
        c=mix(c,rgb('1f1220'),stroke(r-k,.009))
        c=mix(c,metal,stroke(r-k,.005))
    save('rose',c,stroke(r,.997))


if __name__ == '__main__':
    panels()
    cathedral()
    wheel('harmony',1536)

    # A spiral nursery with four arms, dark dust lanes and knots of young stars.
    n = 1280
    u,v,x,y = grid(n)
    r = np.hypot(x,y)
    clouds = sum(noise(n,2**i)*.79**(i-4) for i in range(4,11))
    arm = 4*np.arctan2(y,x)-10*np.log(.12+r)+.39*clouds
    bright = (.5+.5*cos(arm))**3
    dust = 1-.74*(.5+.5*cos(arm-1.18))**7
    gain = (1-r.clip(0,1)**2)**2*exp(-r*1.5)
    field = gain*(.45+bright*1.7)*dust*exp(clouds*.29)
    c = field[...,None]*mix(rgb('ff9353'),rgb('66baff'),r*3)
    c += exp(-r*10)[...,None]*rgb('ffbd87')*2.7
    c += (bright*gain*exp(clouds*.64))[...,None]*rgb('622659')
    c += (field*rng.random((n,n))**22)[...,None]*rgb('e9faff')*2
    save('spiral',c)
    # Backlit clouds on either side of the crossing.
    f = sum(noise(n,2**i)*.71**(i-3) for i in range(3,10))
    lane = abs(y+.46*x+.29*sin(5*x)+f*.10)
    dust = exp(-lane*4)*exp(.43*clouds)*(.38+.55*r)
    c = mix(rgb('401d62'),rgb('0a728f'),.5+x*.66+.16*f)*dust[...,None]
    c += rgb('b35248')*(exp(-abs(lane-.14)*16)*dust)[...,None]
    c += exp(-abs(f+.3))[...,None]*rgb('161847')
    for count, blur in [(45000,0),(1900,.8),(360,2)]:
        dots = np.zeros_like(x)
        dots[rng.integers(n,size=count),rng.integers(n,size=count)] = rng.uniform(.12,1,count)
        c += (dots+blur*6*gaussian_filter(dots,blur))[...,None]*rgb('bad7ff')
    # Feather all four sides into the star field on ultrawide displays.
    edge = np.clip((.995 - np.maximum(abs(x), abs(y))) / .13, 0, 1)
    save('nebula', c * (edge * edge * (3 - 2*edge))[...,None])
