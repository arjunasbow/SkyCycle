"""Sample the actual flight course and both Starlight Reach endings via a local Vite server."""
import argparse
import base64
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('seconds', type=float, nargs='*', help='Negative times use a below-goal ride')
parser.add_argument('--url', default='http://127.0.0.1:5194/')
parser.add_argument('--quality', choices=['low', 'medium', 'high'], default='medium')
parser.add_argument('--width', type=int, default=960)
parser.add_argument('--height', type=int, default=540)
parser.add_argument('--sheet', default='voyage')
parser.add_argument('--scenic', action='store_true', help='Follow the unlimited loop beyond five minutes')
args = parser.parse_args()
out = Path('.local/orbit')
out.mkdir(parents=True, exist_ok=True)
times = args.seconds or [0, 12, 24, 34, 45, 62, 70, 75, 80, 85, 104, 119, 131, 138, 145, 150, 162, 181, 202, 211, 225, 230, 242, 269, 297, 302, 307, 316, 320, -310]
tile = (480, round(480 * args.height / args.width))
sheet = Image.new('RGB', (2 * tile[0], ((len(times)+1)//2)*tile[1]))
errors = []

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.goto(args.url)
    page.evaluate("""async ([width,height,quality,scenic])=>{
      const mod=name=>import('/src/game/'+name+'.ts');
      const {createWorld}=await mod('world'), {createGraphics}=await mod('graphics');
      const {initialFlight,DEFAULT_CALIBRATION}=await mod('flight');
      const {homecoming,spaceHold,BEACON_COUNT,stepOrbit,travelTime,orbitPose}=await mod('orbit/journey');
      const {PaceChallenge}=await mod('pace-challenge');
      const g=await createGraphics('cinematic',quality,'space'), w=createWorld(quality,'space','enhanced',true);
      const T=await import('/node_modules/.vite/deps/three.js');
      const cam=new T.PerspectiveCamera(60,width/height,.3,1700);
      g.renderer.setSize(width,height);
      await g.prepare(w.scene,cam,w.ready);

      window.shot=seconds=>{
        w.resetTargets();
        const f=initialFlight();
        const beacons=new PaceChallenge(DEFAULT_CALIBRATION,BEACON_COUNT);
        const effort=seconds<0 ? .9 : 1;
        const ticks=Math.round((scenic?Math.abs(seconds):Math.min(300,Math.abs(seconds)))*60);
        for(let i=0;i<ticks;i++){
          stepOrbit(f,{steer:0,pitch:0},effort,true);
          beacons.step(effort);
          f.elapsed=beacons.elapsed;
        }
        const cleared=beacons.cleared;
        const post=scenic?0:Math.min(spaceHold(cleared),Math.max(0,Math.abs(seconds)-300));
        const time=travelTime(f);
        orbitPose(cam,w.bike,f,time,post);
        w.update(f.elapsed,post ? .08 : f.thrust,1/60,80);
        w.spaceView(cam,w.bike,time,post,homecoming(cleared),false);
        g.render(w.scene,cam,f.elapsed,false,1/60);
        const info=g.renderer.info.render;
        return [g.renderer.domElement.toDataURL(),info.calls,info.triangles,cleared];
      }
    }""", [args.width, args.height, args.quality, args.scenic])
    for i, t in enumerate(times):
        data, calls, triangles, hits = page.evaluate('t=>shot(t)', t)
        frame = Image.open(BytesIO(base64.b64decode(data.split(',')[1])))
        frame.save(out / f'view{t:g}.png')
        print(f'{t:g}s   {hits} legs   {calls} calls   {triangles} triangles')
        thumb = frame.resize(tile)
        label = f'{int(abs(t)//60)}:{int(abs(t)%60):02}' + ('    alternate' if t < 0 else '')
        ImageDraw.Draw(thumb).text((9, 7), label, 'white', stroke_width=1, stroke_fill='black')
        sheet.paste(thumb, (i%2*tile[0], i//2*tile[1]))
    browser.close()

sheet.save(out / (args.sheet + '.jpg'), quality=94)
if errors:
    raise RuntimeError('\n'.join(errors))
