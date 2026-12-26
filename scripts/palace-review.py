"""Render deterministic challenge frames from the Vite server, including both endings."""
from pathlib import Path
import base64
import argparse
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('seconds', nargs='+', type=float, help='Use negative times for a below-goal ride')
parser.add_argument('--url', default='http://localhost:5194/')
parser.add_argument('--width',type=int,default=960)
parser.add_argument('--height',type=int,default=540)
parser.add_argument('--quality',default='high')
parser.add_argument('--scenery', choices=['tunnels','palace'], default='palace')
parser.add_argument('--mode',default='standard')
parser.add_argument('--sheet',default='palace')
parser.add_argument('--tile',type=int,default=480)
parser.add_argument('--profile',action='store_true',help='Measure a moving sample at each timestamp')
args = parser.parse_args()
out = Path('.local/palace')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
    page = browser.new_page()
    page.on('pageerror',lambda e: print(e))
    page.on('console',lambda msg: print(msg.text) if msg.type in ['error','warning'] else None)
    page.goto(args.url)
    page.evaluate("""async ([width,height,quality,mode,scenery])=>{
      const game = s=>import('/src/game/'+s+'.ts');
      const {createWorld}=await game('world'), {createGraphics}=await game('graphics');
      const {PaceChallenge}=await game('pace-challenge'), {palaceView}=await game('palace/camera');
      const {stepLotusRide,initialFlow}=await game('kaleidoscope');
      const {DEFAULT_CALIBRATION,initialFlight}=await game('flight');
      const T=await import('/node_modules/.vite/deps/three.js');
      const cam=new T.PerspectiveCamera(60,width/height,.3,1700);
      const g=await createGraphics(mode,quality,'kaleidoscope'),w=createWorld(quality,'kaleidoscope','enhanced',true,scenery);
      const look=new T.Vector3(),tmp=new T.Vector3();
      g.renderer.setSize(width,height);
      w.bike.position.set(0,45,110);
      w.updateTunnel(0,initialFlow(),false);
      await g.prepare(w.scene,cam,w.ready);
      const render=(f,flow,q)=>{
        w.bike.position.set(f.x,f.y,f.z);
        w.bike.rotation.set(f.pitch,-f.heading,-f.bank,'YXZ');
        w.updateTunnel(f.elapsed,flow,false);
        w.update(f.elapsed,1,1/60,80);
        palaceView(f,cam,cam.position,look,tmp,true,q.qualified,scenery);
        cam.lookAt(look);
        g.render(w.scene,cam,f.elapsed,false,1/60);
      };
      window.profile=async seconds=>{
        const q=new PaceChallenge(DEFAULT_CALIBRATION),f=initialFlight(),flow=initialFlow();
        const tick=()=>stepLotusRide(q,f,flow,seconds<0?.85:1);
        for(let i=0;i<Math.abs(seconds)*60;i++) tick();
        const times=[];
        for(let i=0;i<70;i++){
          await new Promise(requestAnimationFrame);
          const now=performance.now();
          if(i>=10) times.push(now);
          tick();
          render(f,flow,q);
        }
        const intervals=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
        return {fps:Math.round(59000/(times.at(-1)-times[0])),p95:Math.round(intervals[56])};
      };
      window.shot=seconds=>{
        const q=new PaceChallenge(DEFAULT_CALIBRATION),f=initialFlight(),flow=initialFlow();
        for(let i=0;i<Math.abs(seconds)*60;i++)stepLotusRide(q,f,flow,seconds<0?.85:1);
        w.updateTunnel(0,initialFlow(),false);
        if(f.elapsed>=30) w.updateTunnel(f.elapsed-.05,flow,true);
        render(f,flow,q);
        const info=g.renderer.info.render;
        return [g.label,info.drawCalls??info.calls,info.triangles,g.renderer.domElement.toDataURL('image/jpeg',.946)];
      }
    }""",[args.width,args.height,args.quality,args.mode,args.scenery])
    size=(args.tile,round(args.tile*args.height/args.width))
    sheet = Image.new('RGB',(size[0]*2,size[1]*((len(args.seconds)+1)//2)))
    for i,t in enumerate(args.seconds):
        label,calls,triangles,raw = page.evaluate('t=>shot(t)',t)
        perf=page.evaluate('t=>profile(t)',t) if args.profile else ''
        print(t,label,calls,triangles,perf,flush=True)
        data = base64.b64decode(raw.split(',')[1])
        (out/f'{t:g}.jpg').write_bytes(data)
        im = Image.open(BytesIO(data))
        sheet.paste(im.resize(size),(i%2*size[0],i//2*size[1]))
    sheet.save(out/(args.sheet+'.jpg'),quality=92)
    browser.close()
