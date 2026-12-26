"""Bake mirrored glass, spectrum ribbons and a soft pulse profile for the ride."""
from pathlib import Path
import numpy as np
from PIL import Image

pi = np.pi
cos, sin = np.cos, np.sin
y, x = np.indices((384, 1024), dtype='f')
v = (y + .5) / 384
u = (x + .5) / 1024
# Each tile spans a complete reflection pair, with identical left and right seams.
a = abs(u*2-1)
t = 2*pi*u
s = 2*v-1
tiles = []


def colour(code):
    return np.array(list(bytes.fromhex(code)), dtype='f')


def dye(code, amount):
    return colour(code) * np.asarray(amount)[...,None]


def ray(d, width):
    return np.exp(-(d/width)**2)


def fire(d, colour, w=.011):
    return dye(colour, .62*ray(d, 9*w) + .77*ray(d, 2*w)) + dye('fffcf0', .91*ray(d, w))


def panel(c, mask=1):
    alpha = np.clip(np.max(c,axis=2)/72,0,1)*np.clip((1-abs(s))*12,0,1)*mask
    tiles.append(np.dstack((c,255*alpha)))


# Opalescent aurora. Two ribbons disappear behind one another in each repeat.
b = .39*cos(t)
c = dye('10308c', ray(s,.64)) + dye('1de4ff', ray(s-b,.27))
c += dye('c552fb', .93*ray(s+b,.26))
for sign, hue in [(1,'25fcfa'),(-1,'ff65cb')]:
    p = s - sign*b
    c += fire(p+.15,hue,.012) + .82*fire(p-.17,hue,.006)
    c += dye(hue, .45*ray(p,.11)*sin(64*p+cos(t)*3)**2)
c += fire(s-.76*cos(t), '91a6ff', .006)*.65
panel(c)

# Inside a cut stone, a reflected wedge breaks into triangular facets.
h = np.abs(s)
f = np.abs(a*3-1.5)
r = np.abs(f-1)+h
w = np.maximum(abs(f-.5),h)
c = dye('560ab0',ray(h,.54)) + dye('ec237c',.48*ray(r-.57,.27))
c += dye('ff9d67',ray(r-.56,.14)*(s>0)) + dye('674af6',ray(w-.58,.19)*(s<0))
c *= (.3+.64*np.mod(np.floor((s+f)*3)*.65+np.floor((s-f)*3)*.33,1))[...,None]
c += fire(r-.72,'ff5287')+fire(r-.46,'ffcc62',.008)+fire(w-.63,'7454ff',.009)
c += fire(abs(a-.5)*2+h-1,'de60fd',.006)
panel(c)

# Caustics crossing a flowing silk membrane.
p = 6*s+2.6*cos(t+.7*cos(t)) + .9*sin(9*s+2*cos(t))
p = .5*(p+6*s+2.6*cos(-t+.7*cos(t)) + .9*sin(9*s+2*cos(t)))
c = dye('0559ab',ray(s,.58)) + dye('00f5b5',.72*ray(s+.29*cos(t),.27))
c += dye('723eff',.85*ray(s-.38*cos(t),.38))
c += dye('56ffe2',.69*abs(cos(p))**12)+dye('afceff',.42*abs(sin(p*2))**16)
c += fire(s-.46*cos(t),'57afff') + fire(s+.44*cos(t),'37ffc5',.012)
panel(c*np.clip((1-abs(s))*2.7,0,1)[...,None])

# Petals and gold veins.
d = a + .78 * (abs(s-.08)**1.62)
c = dye('ac135b',.86*ray(d-.23,.39)) + dye('ff6511',.88*ray(d-.42,.17))
c += dye('ffbe50',.58*ray(d-.35,.25)*cos(24*d-4*s)**8)
c += fire(d-.62,'ff7e36',.011) + fire(d-.56,'ffe88c',.006)
c += fire(d-.29,'ff4089',.008) + fire(d-.71, 'fa3a9c',.007)
c += dye('fffacd',ray(a,.032)*ray(s,.48))
panel(c)

# Fine threads on a six-pointed star.
c = dye('712ade',.85*ray(s,.42)) + dye('3864eb',ray(abs(s)-.46,.21))
for i in [-1,1]:
    c += fire(s+i*.45*cos(2*t),'8c6df7',.009)
    c += fire(s+i*.7*cos(t),'f9bf66',.012)
    c += fire(s+i*.22*cos(t),'8381ff',.016)
panel(c)

# A narrow pearly ridge suspended in a wider, softly feathered glow.
c = dye('ffffff', ray(s,.079)*1.6+.64*ray(s,.22)+.38*ray(s,.57))
panel(c*(.89+.11*cos(t))[...,None])

Image.fromarray(np.clip(np.vstack(tiles),0,255).astype('uint8')).save(
    Path(__file__).resolve().parents[1]/'public/palace/prism.webp',quality=94,method=5)
