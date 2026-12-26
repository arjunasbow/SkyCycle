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
args = parser.parse_args()
out = Path('.local/orbit')
out.mkdir(parents=True, exist_ok=True)
times = args.seconds or [0, 12, 24, 49, 61, 69, 89, 109, 136, 148, 161, 185, 212, 248, 263, 295, 302, 307, 320, -310]
tile = (480, round(480 * args.height / args.width))
sheet = Image.new('RGB', (2 * tile[0], ((len(times)+1)//2)*tile[1]))
errors = []

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.goto(args.url)
    page.evaluate("""async ([width,height,quality])=>{
      const mod=name=>import('/src/game/'+name+'.ts');
      const {createWorld}=await mod('world'), {createGraphics}=await mod('graphics');
      const {initialFlight,stepFlight,collectTargets,wrapCourse,assistedSteering,courseEffortHint}=await mod('flight');
      const {homecoming,spaceHold}=await mod('orbit/journey');
      const {initialValleyCompanion,stepValleyCompanion}=await mod('valley-companion');
      const g=await createGraphics('cinematic',quality,'space'), w=createWorld(quality,'space','enhanced',true);
      const T=await import('/node_modules/.vite/deps/three.js');
      const cam=new T.PerspectiveCamera(60,width/height,.3,1700);
      g.renderer.setSize(width,height);
      await g.prepare(w.scene,cam,w.ready);

      window.shot=seconds=>{
        w.resetTargets();
        w.resetSpace();
        const f=initialFlight(), satellite=initialValleyCompanion();
        let cleared=0, effort=0;
        const look=new T.Vector3(0,53,82), v=new T.Vector3();
        cam.position.set(0,56,134);
        const ticks=Math.round(Math.min(300,Math.abs(seconds))*60);
        for(let i=0;i<ticks;i++){
          const prev={...f};
          if(i%30===0) {
            const next=w.targets.find(t=>!t.bonus&&!t.hit&&t.z<f.z);
            effort=seconds<0 ? .90 : Math.round(50*courseEffortHint(f,next))/50;
          }
          stepFlight(f,{steer:assistedSteering(f,w.targets),pitch:0},effort,1/60);
          collectTargets(prev,f,w.targets,()=>cleared++);
          stepValleyCompanion(satellite,prev,f,w.targets,1/60);
          const blend=wrapCourse(f,w.targets)?1:1-Math.exp(-4/60);
          cam.position.lerp(v.set(f.x-Math.sin(f.heading)*24,f.y+11,f.z+Math.cos(f.heading)*24),blend);
          look.lerp(v.set(f.x+Math.sin(f.heading)*28,f.y+8,f.z-Math.cos(f.heading)*28),blend);
        }
        cam.lookAt(look);
        w.bike.position.set(f.x,f.y,f.z);
        w.bike.rotation.set(f.pitch,-f.heading,-f.bank,'YXZ');
        const post=Math.min(spaceHold(cleared),Math.max(0,Math.abs(seconds)-300));
        w.updateSpace(f.elapsed,satellite,true);
        w.update(f.elapsed,post ? .08 : f.thrust,1/60,80);
        w.spaceView(cam,w.bike,f.elapsed,post,homecoming(cleared),false);
        g.render(w.scene,cam,f.elapsed,false,1/60);
        const info=g.renderer.info.render;
        return [g.renderer.domElement.toDataURL(),info.calls,info.triangles,cleared];
      }
    }""", [args.width, args.height, args.quality])
    for i, t in enumerate(times):
        data, calls, triangles, hits = page.evaluate('t=>shot(t)', t)
        frame = Image.open(BytesIO(base64.b64decode(data.split(',')[1])))
        frame.save(out / f'view{t:g}.png')
        print(f'{t:g}s   {hits} beacons   {calls} calls   {triangles} triangles')
        thumb = frame.resize(tile)
        label = f'{int(abs(t)//60)}:{int(abs(t)%60):02}' + ('    alternate' if t < 0 else '')
        ImageDraw.Draw(thumb).text((9, 7), label, 'white', stroke_width=1, stroke_fill='black')
        sheet.paste(thumb, (i%2*tile[0], i//2*tile[1]))
    browser.close()

sheet.save(out / (args.sheet + '.jpg'), quality=94)
if errors:
    raise RuntimeError('\n'.join(errors))
