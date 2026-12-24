"""Capture actual WebGL frames. Run Vite on port 5189. Requires Python Playwright, Edge and Pillow."""
import argparse, base64, json, os, subprocess
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('label')
parser.add_argument('--quality',default='high')
parser.add_argument('--size',default='960x540')
parser.add_argument('--times',default='0,15,37,56,72,83,98,114,124,141,159,176,186,202,220,236,246,260,271,280,286,290,291,293,297,301,305,309,313,317,320,323,326')
parser.add_argument('--ride',default='stars',choices=['stars','explore','sealed','chamber'])
parser.add_argument('--reduced',action='store_true')
parser.add_argument('--profile',type=int,default=0,help='RAF samples at each viewpoint')
parser.add_argument('--shimmer',action='store_true',help='Count one-frame brightness reversals over 60 steps at each viewpoint. Requires NumPy.')
parser.add_argument('--temple-check',action='store_true',help='Measure rapid luminance reversals on the avenue, beside the pools and on the hall floor from raw WebGL pixels.')
parser.add_argument('--film',choices=['preview','sweep','river','temple'],help='Encode the trailer, a 10 fps sweep or real-time river or temple excerpts. Set FFMPEG if needed.')
parser.add_argument('--port',type=int,default=5189)
args=parser.parse_args()
out=Path('.local/akhetaten')/args.label
out.mkdir(parents=True,exist_ok=True)
width,height=map(int,args.size.split('x'))
times=[float(t) for t in args.times.split(',')]
with sync_playwright() as p:
    browser=p.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
    page=browser.new_page(viewport={'width':width,'height':height})
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    page.route('**/favicon.ico',lambda route: route.fulfill(status=204))
    page.goto(f'http://127.0.0.1:{args.port}/')
    info=page.evaluate("""async ({width,height,quality,ride,reduced})=>{
      const E=await import('/src/game/egypt.ts');
      const {routeSeconds}=await import('/src/game/egypt-challenge.ts');
      const {createGraphics}=await import('/src/game/graphics.ts');
      const g=await createGraphics('standard',quality,'egypt'), r=g.renderer;
      const start=performance.now(), w=E.createEgypt(quality), build=performance.now()-start;
      const look=w.scene.position.clone();
      const {PerspectiveCamera}=await import('/node_modules/.vite/deps/three.js');
      const cam=new PerspectiveCamera(60,width/height,.3,1700);
      r.setSize(width,height);
      document.body.replaceChildren(r.domElement);
      await g.prepare(w.scene,cam,w.ready);
      const gl=r.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
      window.draw=t=>{
        const result=ride==='explore'?undefined:t<270?'riding':ride;
        let s=routeSeconds(t,result);
        w.updateEgypt(t,result,reduced,1);
        w.update(s,1,1/60,70);
        E.egyptView(s,cam.position,look,result,reduced);
        cam.lookAt(look);
        cam.fov=E.egyptFov?.(s,reduced)??60;
        cam.updateProjectionMatrix();
        r.render(w.scene,cam);
        return r.info.render;
      }
      // Test-only readback. The boxes include moving edges, petals and
      // reeds, so use identical times and dimensions for both revisions.
      window.templeCheck=t=>{
        const rgba=new Uint8Array(width*height*4);
        const prev=new Int16Array(width*height),diff=new Int16Array(width*height);
        let reversals25=0,reversals55=0,pixels=0;
        for(let f=0;f<=60;f++){
          draw(t+f/60);
          gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
          for(let y=0;y<height*.43;y++) for(let x=0;x<width;x++){
            const v=1-y/height, offset=Math.abs(x/width-.5);
            if(t<90 ? (v<.565||v>.81||offset<.2) :
               t<114 ? (v<.584||v>.80||offset<.19) : (offset>.15||v<.605))continue;
            const k=y*width+x,p=4*k;
            const brightness=(rgba[p]*54+rgba[p+1]*183+rgba[p+2]*19)>>8;
            const delta=brightness-prev[k];
            if(f>=2 && diff[k]*delta<0){
              const mag=Math.min(Math.abs(diff[k]),Math.abs(delta));
              if(mag>25)reversals25++;
              if(mag>55)reversals55++;
            }
            if(f===0)pixels++;
            diff[k]=delta;prev[k]=brightness;
          }
        }
        return {pixels, reversals25:+(reversals25/59).toFixed(2),reversals55:+(reversals55/59).toFixed(2)};
      }
      window.shot=t=>{
        const {calls,triangles}=draw(t);
        return {t,calls,triangles,...r.info.memory,src:r.domElement.toDataURL('image/jpeg',.955)};
      }
      window.sample=async ([t,n])=>{
        let f=[],last;
        for(let i=0;i<n+6;i++){
          let now=await new Promise(requestAnimationFrame);
          if(i>=6) f.push(now-last);
          last=now;draw(t+i/60);
        }
        f.sort((a,b)=>a-b);
        return {fps:+(n*1000/f.reduce((a,b)=>a+b)).toFixed(1),p95:f[Math.floor(.95*n)],slow:f.filter(d=>d>34).length}
      }
      window.dispose=()=>{w.dispose();g.dispose()};
      draw(0);
      return {device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',build,prepare:performance.now()-start-build};
    }""",{'width':width,'height':height,'quality':args.quality,'ride':args.ride,'reduced':args.reduced})
    print(info,flush=True)
    page.wait_for_load_state('networkidle')
    if args.film:
        sweep=args.film=='sweep'
        fps=10 if sweep else 30
        end_time=326 if args.ride in ("stars","chamber") else 300
        shots=[(0,end_time,1)] if sweep else [
            (0,6,1.2),(27,32,1.5),(61,69,1.6),(78,84,1.6),(97,102,1.5),
            (121,132,1.7),(157,163,1.5),(172,182,1.7),(191,201,1.25),(215,222,1.6),
            (241,248,1.5),(267,end_time,1)]
        if args.film=='river':
            shots=[(0,61,1),(190,198,1),(277,end_time,1)]
        if args.film=='temple':
            shots=[(62,68,1),(94,105,1),(122,132,1),(188,205,1),(220,229,1)]
        cmd=[os.environ.get('FFMPEG','ffmpeg'),'-hide_banner','-loglevel','error','-y',
             '-f','image2pipe','-vcodec','mjpeg','-framerate',str(fps),'-i','-',
             '-vf',f'fps={fps},format=yuv420p','-an','-vcodec','libx264','-preset','fast','-crf','20',
             '-movflags','+faststart',str(out/'Akhetaten.mp4')]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as encoder:
            for start,end,speed in shots:
                print('Rendering',start,end,flush=True)
                count=round(fps*(end-start)/speed)
                for i in range(count):
                    t=start+(end-start)*i/count
                    row=page.evaluate('shot',t)
                    encoder.stdin.write(base64.b64decode(row['src'].split(',')[1]))
            encoder.stdin.close()
            assert encoder.wait()==0
        if errors: raise RuntimeError('\\n'.join(errors)[:4000])
        page.evaluate('dispose()')
        browser.close()
        raise SystemExit
    data=[]
    sw,sh=480,round(480*height/width)
    sheet=Image.new('RGB',(sw*2,sh*((len(times)+1)//2)))
    for i,t in enumerate(times):
        row=page.evaluate('shot',t)
        if errors: raise RuntimeError('\n'.join(errors)[:4000])
        b=base64.b64decode(row.pop('src').split(',')[1])
        (out/f'{t:g}.jpg').write_bytes(b)
        small=Image.open(BytesIO(b)).resize((sw,sh),Image.Resampling.LANCZOS)
        ImageDraw.Draw(small).text((7,6),f'{t:g}',fill='white',stroke_width=1,stroke_fill='black')
        sheet.paste(small,((i%2)*sw,(i//2)*sh))
        if args.temple_check: row.update(page.evaluate('templeCheck',t))
        if args.shimmer:
            import numpy as np
            # Same JPEG readback, route times, viewport and quality for both builds.
            # Includes ordinary edge motion and compression noise. This is a relative
            # measure for comparing versions, not a count of defects or missed frames.
            prev=np.asarray(Image.open(BytesIO(b)).convert('L'),dtype=np.int16)
            last=None
            counts=[]
            for frame in range(1,61):
                shot=page.evaluate('shot',t+frame/60)
                raw=base64.b64decode(shot['src'].split(',')[1])
                this=np.asarray(Image.open(BytesIO(raw)).convert('L'),dtype=np.int16)
                diff=this-prev
                if last is not None:
                    flips=((last>80)&(diff<-80))|((last<-80)&(diff>80))
                    counts.append(int(flips.sum()))
                prev,last=this,diff
            row['reversals80']=round(sum(counts)/len(counts),1)
        if args.profile: row.update(page.evaluate('sample',[t,args.profile]))
        print(row,flush=True)
        data.append(row)
        if i%10==9 or i==len(times)-1:
            sheet.crop((0,i//10*5*sh,2*sw,(i//2+1)*sh)).save(out/f'sheet{i//10}.jpg',quality=94)
        (out/'stats.json').write_text(json.dumps(dict(**info,settings=vars(args),frames=data),indent=2))
    page.evaluate('dispose()')
    browser.close()
    if errors: raise RuntimeError('\n'.join(errors)[:4000])
