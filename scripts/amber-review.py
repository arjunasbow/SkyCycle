"""Render the production scene builders on a local Vite server (port 5194).

python scripts/amber-review.py study --mode flight --times 0,68,93,113,178,262,320
Use --gpu to exercise the WebGPU path, --baseline for the original world.
Python Playwright, Edge and Pillow are required. No bike or saved profile is used.
"""
import argparse, base64, json, os, subprocess
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('label')
parser.add_argument('--mode',choices=['flight','road'],default='flight')
parser.add_argument('--times')
parser.add_argument('--size',default='960x540')
parser.add_argument('--quality',default='high',choices=['low','medium','high'])
parser.add_argument('--gpu',action='store_true')
parser.add_argument('--webp',action='store_true',help='Use compact WebP frames for the comparison gallery')
parser.add_argument('--scenic',action='store_true',help='Continue the unlimited route past five minutes')
parser.add_argument('--reduced',action='store_true')
parser.add_argument('--baseline',action='store_true')
parser.add_argument('--effort',type=float,default=1)
parser.add_argument('--profile',type=int,default=0)
parser.add_argument('--cost',action='store_true',help='Break down drawn triangles per pass and mesh in WebGL')
parser.add_argument('--film',help='time intervals like 44-56,88-96')
parser.add_argument('--fps',type=int,default=30)
parser.add_argument('--port',type=int,default=5194)
args=parser.parse_args()
out=Path('.local/amber')/args.label
out.mkdir(parents=True,exist_ok=True)
width,height=map(int,args.size.split('x'))
flight=[0,12,30,46,51,53,60,65,68,71,82,89,92,93,99,104,108,112,113,115,128,146,153,161,170,174,177,178,181,185,187,190,204,217,222,226,233,248,257,260,265,272,280,292,300,304,310,313,319,326]
road=[0,4,8,11,15,24,33,45,54,69,79,92,104,117,129,145,162,171,180,185,188,190,191,197,203,210,215,223,236,242,252,268,277,286,294,299,303,306,307,310]
times=[float(t) for t in args.times.split(',')] if args.times else (road if args.mode=='road' else flight)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge',args=['--disable-background-timer-throttling','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':width,'height':height})
    errors=[]
    page.route_web_socket('**/*',lambda s: None)
    page.route('**/favicon.ico',lambda r:r.fulfill(status=204))
    def report(s):
        if len(errors)<8: print(s[:1000],flush=True)
        errors.append(s)
    page.on('pageerror',lambda e: report(str(e)))
    page.on('console',lambda m: report(m.text) if m.type=='error' else None)
    page.goto(f'http://127.0.0.1:{args.port}/')
    info=page.evaluate("""async ({mode,effort,gpu,baseline,quality,reduced,cost,scenic,webp,film})=>{
      const road=mode==='road', env=road?'road':'valley';
      const G=await import('/src/game/graphics.ts');
      const A=await import('/src/game/amber/index.ts');
      const B=await import('/src/game/valley-companion.ts');
      const F=await import('/src/game/flight.ts'), R=await import('/src/game/race.ts');
      const W=await import('/src/game/world.ts'), C=await import('/src/game/road-camera.ts');
      const T=await import('/node_modules/.vite/deps/three.js');
      const graphics=await G.createGraphics(gpu?'cinematic':'standard',quality,env);
      if(gpu&&!graphics.label.startsWith('WebGPU'))throw new Error('No WebGPU adapter');
      const r=graphics.renderer;
      const t0=performance.now(),w=baseline?W.createWorld(quality,env,'enhanced',true):A.createAmber(quality,road,!scenic);
      const built=performance.now()-t0;
      const cam=new T.PerspectiveCamera(60,innerWidth/innerHeight,.3,1700);
      r.setSize(innerWidth,innerHeight);
      document.body.replaceChildren(r.domElement);
      const gl=gpu?null:r.getContext(), ext=gl?.getExtension('WEBGL_debug_renderer_info');
      let f,race,bird,tick=-1,last=0;
      const reset=()=>{
        f=F.initialFlight();race=R.initialRace(road&&!baseline&&!scenic?A.LAP_METRES:undefined);bird=B.initialValleyCompanion();tick=0;
        w.resetTargets();last=0;
      };
      reset();
      window.game={w,r,cam,graphics};
      const byName=new Map();
      if(!gpu&&cost){
        const submit=r.renderBufferDirect.bind(r);
        r.renderBufferDirect=(camera,scene,geometry,mat,obj,group)=>{
          const label=(camera.isOrthographicCamera?'shade':camera===cam?'main':'reflection')+' • '+(obj.name||obj.parent?.name||'other');
          const pre=r.info.render.triangles;
          submit(camera,scene,geometry,mat,obj,group);
          byName.set(label,(byName.get(label)??0)+r.info.render.triangles-pre);
        }
      }
      function set(t){
        if(t<last)reset();
        let coda=!road&&t>300&&t<330&&!baseline&&!scenic?t-300:0,goal=Math.round((t-coda)*60);
        let hit=-1;
        while(tick<goal){
          if(road){
            R.stepRace(race,effort,'moderate',1/60,baseline&&!scenic&&t<=330);
            if(baseline)R.racePose(race,f);else A.roadPose(f,race);
          }else{
            const prev={...f};
            if(baseline)F.stepFlight(f,{steer:F.assistedSteering(f,w.targets),pitch:0},effort,1/60,Math.max(4,W.terrainHeight(f.x,f.z)+4));
            else A.flyAmber(f,{steer:0,pitch:0},effort,1/60,true,w.targets,!scenic);
            F.collectTargets(prev,f,w.targets,h=>{if(goal-tick<8)hit=h.index});
            B.stepValleyCompanion(bird,prev,f,w.targets,1/60,true,effort>0);
            if(baseline?F.wrapCourse(f,w.targets):A.loopFlight(f))w.resetTargets();
          }
          tick++;
        }
        if(road&&race.winner)coda=Math.min(A.RACE_CODA,Math.max(0,t-race.elapsed));
        const dt=Math.max(.001,Math.min(.1,t-last));
        last=t;
        if(hit>=0)w.celebrate(hit);
        if(baseline){
          w.bike.position.set(f.x,f.y,f.z);w.bike.rotation.set(f.pitch,-f.heading,-f.bank,'YXZ');
          w.updateRace?.(race,true,dt);w.updateValley?.(t,bird,reduced);w.update(t,f.thrust,dt,80);
          if(road){
            const v=C.roadCameraPose(race,true);
            cam.position.set(v.x,v.y,v.z);cam.lookAt(v.lookX,v.lookY,v.lookZ);cam.fov=v.fov;cam.updateProjectionMatrix();cam.rotateZ(v.roll);
          }else{
            cam.position.set(f.x-Math.sin(f.heading)*18,f.y+8,f.z+Math.cos(f.heading)*18);
            cam.lookAt(f.x+Math.sin(f.heading)*28,f.y+3,f.z-Math.cos(f.heading)*28);
          }
          return 0;
        }
        return w.view({camera:cam,flight:f,race,companion:bird,reduced,dynamic:true,dt,cadence:80,postlude:coda,qualified:!road&&w.targets.every(t=>t.hit)});
      }
      window.draw=t=>{
        const veil=set(t);
        if(t>=0)w.bike.visible=true;
        if(t<0){
          const vantage=t===-5?[-327.7,13.8,323.3,-320,12.25,329.4]:t===-1?[-144,48,-986,155,33,-992]:t===-2?[-235,173,-2671,156,159,-3012]:
             t===-3?[-24,41,-1270,5,7,-1460]:[-57,141,-782,187,17,-1011];
          cam.position.set(...vantage.slice(0,3));cam.lookAt(...vantage.slice(3));cam.fov=47;cam.updateProjectionMatrix();
          w.bike.visible=t===-5;
          w.targetObjects.forEach(o=>o.visible=false);
        }
        byName.clear();
        graphics.render(w.scene,cam,t,reduced,1/60);
        const info=r.info.render;
        return {t,veil,calls:info.drawCalls??info.calls,triangles:info.triangles,...r.info.memory,
          ...(cost?{cost:Object.fromEntries([...byName.entries()].sort((a,b)=>b[1]-a[1]))}:{})};
      };
      window.shot=async t=>{
        const row=draw(t);
        if(gpu)await new Promise(requestAnimationFrame);
        return {...row,src:webp&&!film?r.domElement.toDataURL('image/webp',.84):r.domElement.toDataURL('image/jpeg',.952)};
      };
      window.sample=async ([t,n])=>{
        let f=[],last;
        for(let i=0;i<n+6;i++){
          let now=await new Promise(requestAnimationFrame);
          if(i>=6)f.push(now-last);
          last=now;draw(t+i/60);
        }
        f.sort((a,b)=>a-b);
        return {fps:+(n*1000/f.reduce((a,b)=>a+b)).toFixed(1),p95:+f[Math.floor(.95*n)].toFixed(1),slow:f.filter(d=>d>34).length}
      }
      window.release=()=>{w.dispose();graphics.dispose()};
      set(0);await graphics.prepare(w.scene,cam,w.ready);draw(0);
      return {device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):graphics.label,built,prepare:performance.now()-t0-built};
    }""",vars(args))
    print(info,flush=True)
    data=[]
    def capture(t):
        result=page.evaluate('shot',t)
        if errors: raise RuntimeError(errors[0][:1800])
        b=base64.b64decode(result.pop('src').split(',')[1])
        if result['veil']>0:
            im=Image.open(BytesIO(b)).convert('RGB')
            buf=BytesIO()
            Image.blend(im,Image.new('RGB',im.size,(253,245,226)),result['veil']).save(buf,'WEBP' if args.webp and not args.film else 'JPEG',quality=90)
            b=buf.getvalue()
        return result,b
    if args.film:
        cmd=[os.environ.get('FFMPEG','ffmpeg'),'-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',str(args.fps),'-i','-','-vf','format=yuv420p','-an','-vcodec','libx264','-preset','fast','-crf','19','-movflags','+faststart',str(out/(args.mode+'.mp4'))]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as encoder:
            for pair in args.film.split(','):
                a,b=map(float,pair.split('-'))
                print('motion',a,b,flush=True)
                for i in range(round((b-a)*args.fps)):
                    _,raw=capture(a+i/args.fps)
                    encoder.stdin.write(raw)
            encoder.stdin.close()
            assert encoder.wait()==0
    else:
        sw=420;sh=round(sw*height/width)
        sheet=Image.new('RGB',(3*sw,4*sh))
        for i,t in enumerate(times):
            result,b=capture(t)
            (out/f'{t:g}.{ "webp" if args.webp else "jpg" }').write_bytes(b)
            thumb=Image.open(BytesIO(b)).resize((sw,sh),Image.Resampling.LANCZOS)
            ImageDraw.Draw(thumb).text((7,6),f'{t:g}',fill='white',stroke_width=1,stroke_fill='black')
            sheet.paste(thumb,((i%3)*sw,((i%12)//3)*sh))
            if args.profile:result.update(page.evaluate('sample',[t,args.profile]))
            data.append(result)
            if i%12==11 or i==len(times)-1:
                sheet.crop((0,0,3*sw,(1+(i%12)//3)*sh)).save(out/f'sheet{i//12}.jpg',quality=93)
                sheet=Image.new('RGB',(3*sw,4*sh))
            print({k:v for k,v in result.items() if k!='cost'},flush=True)
        (out/'stats.json').write_text(json.dumps(dict(**info,settings=vars(args),frames=data),indent=2))
    page.evaluate('release()')
    browser.close()
    if errors:raise RuntimeError(errors[0][:1800])
