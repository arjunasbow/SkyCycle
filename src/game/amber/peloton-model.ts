import * as THREE from 'three';
import { bindArt, RoadArt, type Point } from './road-art';

const carbon = 0x182439, ink = 0x273650, alloy = 0x86909b, pearl = 0xfff6e1, rubber = 0x151d27;
export const WHEEL = .343, HUB = .295, CRANK = .169;
export const teams = [
  { jersey: 0x078f87, trim: 0xf6be56, skin: 0xc98e69, hair: 0x4b2d26, bib: '01' },
  { jersey: 0xd04332, trim: 0xffd18e, skin: 0xa96443, hair: 0x342421, bib: '24' },
  { jersey: 0x2965bd, trim: 0x82e0ff, skin: 0xe9ac7b, hair: 0x8e452a, bib: '17' },
  { jersey: 0x834e9b, trim: 0xfda79c, skin: 0xf0b089, hair: 0xcf944d, bib: '32' },
  { jersey: 0xf3a516, trim: 0xa31f34, skin: 0x85482d, hair: 0x231e21, bib: '08' },
  { jersey: 0x487e44, trim: 0xdaed9d, skin: 0xdf9973, hair: 0x603a2d, bib: '45' },
];
type Team = typeof teams[number];

/** One mip chain for all six printed race numbers and the blank white swatch. */
export function jerseyMaterial(numbers: boolean) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (numbers && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 256;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.textAlign = 'center';
    teams.forEach(({bib}, i) => {
      const x = (1 + i % 3) * 128 + 64, y = Math.floor(i / 3) * 128;
      c.fillStyle = '#efad3b'; c.fillRect(x-64, y+5, 128, 27);
      c.fillStyle = '#182637'; c.font = 'bold 18px Arial, sans-serif';
      c.fillText('WACHAU', x, y+25);
      c.font = 'bold 84px Arial, sans-serif'; c.fillText(bib, x, y+104);
    });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    material.map = map;
  }
  return material;
}

function wheel(m: RoadArt, near: boolean, team: Team) {
  // A continuous rubber, rim and brake track section. Keep the spokes
  // dark and few, rather than a bright subpixel wheel at riding speed.
  const profile = [
    [-.009,.297,carbon], [-.012,.309,alloy], [-.014,.317,0x806143],
    [-.016,.329,rubber], [-.011,.34,rubber], [0,WHEEL,rubber], [.011,.34,rubber],
    [.016,.329,rubber], [.014,.317,0x806143], [.012,.309,alloy], [.009,.297,carbon], [-.009,.297,carbon]
  ];
  const section = near ? profile : [profile[0],profile[3],profile[5],profile[8],profile[10],profile[11]];
  const rows = near ? 44 : 24;
  const start = m.count;
  for (let j = 0; j < rows; j++) {
    const a = j * Math.PI * 2 / rows;
    section.forEach(([x, r, c], k) => {
      const id = m.vertex(x, r * Math.cos(a), r * Math.sin(a), c);
      if (k) {
        const d = j === rows - 1 ? start + k : id + section.length;
        m.quad(id - 1, d - 1, d, id);
      }
    });
  }
  m.tube([-.067,0,0],[.067,0,0],.024,team.jersey);
  for (let i = 0; i < (near ? 16 : 8); i++) {
    const a = i * Math.PI * 2 / (near ? 16 : 8), x = (i % 2 ? -.04 : .04);
    m.tube([x,0,0],[0,.301*Math.cos(a),.301*Math.sin(a)],near ? .0019 : .003,0x5b6468,undefined,3);
  }
}

function frame(m: RoadArt, near: boolean, team: Team) {
  const bracket: Point = [0,HUB,.085], head: Point = [0,.686,-.409], seat: Point = [0,.777,.219];
  m.tube(bracket,head,.035,team.jersey,.026);
  m.tube(head,[0,.884,-.351],.029,carbon);
  m.tube(seat,bracket,.019,carbon,.027);
  m.tube(seat,[0,.824,-.366],.02,team.jersey,.027);
  m.tube([0,.777,.219],[0,.934,.265],.014,alloy);
  m.ball(0,.955,.278,.087,.032,.141,rubber,8,4);
  m.tube([0,.878,-.351],[0,.912,-.492],.02,carbon);
  m.tube([-.208,.915,-.492],[.208,.915,-.492],.016,ink);
  for (const side of [-1,1]) {
    const rear: Point = [side*.06,WHEEL,.505];
    m.tube([side*.014,.732,.206],rear,.011,carbon);
    m.tube([side*.018,HUB,.085],rear,.016,carbon,.011);
    m.tube([side*.023,.696,-.409],[side*.053,WHEEL,-.505],.021,team.jersey,.012);
    const x = side*.208;
    const drops: Point[] = [[x,.915,-.492],[x,.926,-.566],[x,.898,-.597],[x,.837,-.602],[x,.791,-.573],[x,.777,-.486]];
    for (let i=1;i<drops.length;i++) m.tube(drops[i-1],drops[i],.017,carbon,.017,5);
    m.tube([x,.937,-.589],[x,.839,-.624],.008,alloy);
    m.tube([x,.921,-.553],[x,.959,-.593],.019,rubber);
  }
  if (!near) return;
  for (const side of [-1,1]) m.tube([side*.02,.667,.185],[side*.048,.433,.445],.013,team.trim,.008);
  m.tube([0,.368,-.01],[0,.409,-.061],.036,pearl,.035);
  m.tube([0,.409,-.061],[0,.426,-.083],.035,team.trim);
  m.tube([-.117,HUB,.085],[.117,HUB,.085],.021,alloy);
  m.tube([.081,HUB,.085],[.088,HUB,.085],.092,alloy,.092,20,true);
  m.tube([.088,HUB,.085],[.091,HUB,.085],.079,carbon,.079,20,true);
  m.tube([.069,WHEEL,.505],[.088,WHEEL,.505],.051,alloy,.035,12,true);
  for (const side of [-1,1]) m.tube([.084,HUB+side*.093,.085],[.083,WHEEL+side*.044,.505],.005,rubber);
  m.tube([.085,WHEEL,.505],[.082,.262,.523],.011,carbon);
  m.ball(0,.885,.277,.024,.021,.017,0xdc3924,6,3);
}

function torso(m: RoadArt, index: number, near: boolean, t: Team) {
  // Sections run from the seat to the collar along the inclined spine.
  m.shape([
    [-.084,.03,.046,carbon],[-.05,.14,.10,ink],[.016,.17,.128,ink],
    [.079,.159,.124,carbon],[.079,.159,.124,t.jersey],[.139,.149,.112,t.jersey],
    [.242,.138,.101,t.jersey],[.34,.154,.116,t.jersey],[.41,.177,.118,t.jersey],
    [.41,.177,.118,pearl],[.436,.184,.117,pearl],[.436,.184,.117,t.trim],
    [.457,.187,.116,t.trim],[.457,.187,.116,t.jersey],[.499,.176,.108,t.jersey],
    [.536,.147,.086,t.jersey],[.555,.074,.071,t.jersey],[.559,.019,.016,ink],
  ], near ? 14 : 9);
  if (!near) return;
  // Curved cloth number, fitted against the actual jersey profile.
  const sx = (index % 3 + 1) / 4, sy = Math.floor(index / 3) / 2;
  for (const [y,z,v] of [[.171,.119,0],[.241,.111,.41],[.34,.125,1]]) {
    for (let j=0;j<=4;j++) {
      const f = j/4;
      const i = m.vertex((f-.5)*.212, y, z - .026*(2*f-1)**2, pearl,
        sx + (.018 + .964*f)/4, 1 - sy - (.985 - .951*v)/2);
      if (j && v) m.quad(i-6,i-5,i,i-1);
    }
  }
  for(const s of [-1,1]) m.tube([s*.143,.114,0],[s*.14,.364,0],.014,t.trim);
}

function head(m: RoadArt, near: boolean, t: Team, index: number) {
  const light = (index === 0 || index === 3 || index === 4) ? pearl : t.jersey;
  const accent = light === pearl ? t.jersey : t.trim;
  m.shape([
    [-.111,.001,.001,t.skin,-.038],[-.108,.039,.037,t.skin,-.038],[-.09,.064,.071,t.skin,-.021],
    [-.03,.086,.099,t.skin,-.007],[.041,.086,.107,t.skin],
    [.077,.071,.089,t.skin],[.1,.026,.057,t.skin],
  ],near ? 10 : 7);
  m.ball(0,.016,.047,.09,.078,.073,t.hair,near ? 10 : 7,4);
  m.shape([
    [.01,.069,.104,ink,.02],[.025,.105,.147,ink,.018],
    [.036,.117,.154,light,.016],[.07,.116,.156,light,.016],
    [.108,.097,.129,light,.01],[.139,.064,.085,light],
    [.151,.012,.018,light],[.152,.001,.001,light],
  ],near ? 14 : 8);
  m.ball(0,.002,-.071,.096,.039,.063,0x1d3853,8,4);
  if (!near) return;
  for(const s of [-1,1]) {
    m.ball(.086*s,-.023,.008,.015,.029,.019,t.skin,6,4);
    m.tube([s*.092,.002,.033],[s*.06,-.078,-.033],.006,carbon);
    m.tube([s*.097,.022,-.076],[s*.097,.007,.034],.008,pearl);
    // Air scoops and raised longitudinal ribs run over the crown.
    for(const [x,colour] of [[.034,carbon],[.059,accent],[.081,carbon]]) {
      const r = Math.sqrt(1-(x/.125)**2);
      const points: Point[] = [];
      for(let j=0;j<=7;j++) {
        const a = -.88 + j*.315;
        points.push([s*x,.046+.100*r*Math.cos(a),.017+.151*r*Math.sin(a)]);
        if (j) m.tube(points[j-1],points[j],.012,colour,j===7 ? .005 : .013,6);
      }
    }
  }
  m.ball(0,-.037,-.101,.017,.024,.024,t.skin,6,3);
  m.ball(0,.056,.17,.058,.017,.009,accent,8,3);
  if(index===1||index===3) {
    m.tube([0,-.021,.096],[0,-.069,.167],.034,t.hair,.043);
    m.tube([0,-.069,.167],[0,-.206,.199],.043,t.hair,.017);
    m.tube([0,-.04,.117],[0,-.05,.127],.039,t.trim);
  }
}

function limbs(m: RoadArt, joint: (name:string)=>THREE.Bone, side: number, near: boolean, t: Team) {
  const n = near ? 9 : 6;
  const upper = joint('sleeve'+side);
  m.shape([[-.063,.001,.001,t.jersey],[-.04,.057,.056,t.jersey],[.018,.072,.076,t.jersey],[.158,.058,.06,t.jersey],
    [.158,.058,.06,t.trim],[.194,.056,.054,t.trim],[.194,.056,.054,t.skin],
    [.296,.042,.044,t.skin],[.326,.037,.036,t.skin]],n);
  const lower = joint('forearm'+side);
  m.shape([[-.03,.001,.001,t.skin],[-.02,.034,.035,t.skin],[0,.041,.045,t.skin],[.092,.044,.047,t.skin],
    [.244,.029,.028,t.skin],[.264,.028,.03,t.skin],[.264,.028,.03,ink],[.31,.036,.035,ink]],n);
  m.ball(0,.323,0,.043,.058,.041,ink,n,4);

  const thigh = joint('thigh'+side);
  m.shape([[-.056,.001,.001,ink],[-.032,.065,.077,ink],[.041,.089,.092,ink],[.149,.081,.082,ink],
    [.267,.068,.071,carbon],[.267,.068,.071,t.jersey],[.284,.067,.07,t.jersey],
    [.284,.067,.07,t.trim],[.301,.065,.069,t.trim],[.301,.065,.069,t.skin],
    [.41,.054,.056,t.skin],[.45,.05,.052,t.skin]],n);
  const shin = joint('shin'+side);
  m.ball(0,0,0,.05,.053,.055,t.skin,n,4);
  m.shape([[0,.046,.048,t.skin],[.116,.061,.061,t.skin],[.174,.054,.054,t.skin],
    [.254,.04,.042,t.skin],[.254,.04,.042,pearl],[.269,.04,.042,pearl],
    [.269,.04,.042,t.jersey],[.286,.04,.041,t.jersey],[.286,.04,.041,pearl],
    [.414,.031,.034,pearl],[.464,.038,.033,pearl]],n);
  const shoe = joint('shoe'+side);
  m.box(0,-.006,0,.074,.014,.078,carbon);
  m.ball(0,.036,.036,.055,.048,.131,near ? pearl : ink,n,4);
  m.ball(0,.056,.098,.049,.05,.063,pearl,n,4);
  if(near){
    m.ball(0,.011,.036,.056,.015,.131,carbon,n,3);
    m.box(0,.075,.033,.097,.017,.021,ink);
    m.box(0,.054,.149,.055,.023,.014,t.jersey);
  }
  return { upper, lower, thigh, shin, shoe };
}

/** One draw call per rider. Bone-local coordinates keep the rig reusable
 * in flying and racing views without duplicating animated geometry. */
export function riderModel(parent: THREE.Object3D, index: number, near: boolean, material: THREE.Material) {
  const m = new RoadArt(true), t = teams[index], bones: THREE.Bone[] = [];
  function joint(name: string) {
    const bone = new THREE.Bone();
    bone.name = name;
    m.bone = bones.push(bone)-1;
    return bone;
  }
  joint('frame');
  frame(m, near, t);
  const wheels = [-1,1].map(() => { const w = joint('wheel'); wheel(m, near, t); return w; });
  const crank = joint('cranks');
  const legs = [-1,1];
  for (const s of legs) {
    m.tube([s*.105,0,0],[s*.105,CRANK*s,0],.016,alloy,.011);
  }
  const body = joint('jersey');
  torso(m, index, near, t);
  const helmet = joint('head');
  head(m, near, t, index);
  const collar = joint('neck');
  m.tube([0,0,0],[0,.204,0],.06,t.skin,.052,8);
  const bottle = joint('bidon');
  m.shape([[-.108,.003,.003,ink],[-.104,.038,.038,ink],[-.092,.038,.038,pearl],
    [.025,.038,.038,pearl],[.025,.038,.038,t.jersey],[.049,.037,.037,t.jersey],
    [.061,.031,.031,t.trim],[.078,.035,.035,t.jersey],[.088,.036,.036,ink],
    [.097,.014,.014,ink],[.111,.009,.009,ink],[.112,.001,.001,ink]],near ? 10 : 6);
  const limbsBySide = legs.map(s=>limbs(m,joint,s,near,t));
  const mesh = bindArt(parent,m,material,bones,'rider-kit',new THREE.Sphere(new THREE.Vector3(0,.79,0),1.25));
  return { mesh, wheels, crank, body, helmet, collar, bottle, limbs: limbsBySide };
}
