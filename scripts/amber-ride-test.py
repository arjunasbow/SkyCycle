"""Drive the actual SkyCycle UI and recorder with simulated telemetry.

Start Vite on loopback port 5194, then run python scripts/amber-ride-test.py.
Use --live with --case summit or --case race for a continuous wall-clock ride.
The default fast run steps the full 60 Hz simulation in isolated Edge sessions.
"""
import argparse
import base64
import json
import math
import re
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

parser=argparse.ArgumentParser()
parser.add_argument('--port',type=int,default=5194)
parser.add_argument('--case',choices=['summit','lake','race','win','five','group','scenic','switch','all'],default='all')
parser.add_argument('--live',action='store_true')
parser.add_argument('--webkit',action='store_true')
parser.add_argument('--webgl',action='store_true')
parser.add_argument('--size',default='1264x800')
parser.add_argument('--label',default='rides')
options=parser.parse_args()
out=Path('.local/amber')/options.label
out.mkdir(parents=True,exist_ok=True)
width,height=map(int,options.size.split('x'))
cases=['summit','lake','race','win','five','group','scenic','switch'] if options.case=='all' else [options.case]
if options.live: assert set(cases).issubset({'summit','lake','race'})

def stepped(route):
    response=route.fetch()
    body=response.text()
    for before,after in [('accumulator += dt;','accumulator += window.replay.shift() ?? 0;'),
                         ('Math.min(hold, postlude + dt)','Math.min(hold, postlude + (window.coda.shift() ?? 0))')]:
        assert body.count(before)==1, before
        body=body.replace(before,after)
    route.fulfill(response=response,body=body)

def progress(page,seconds,queue='replay'):
    n=math.ceil(seconds/(4 if queue=='replay' else .5))
    page.evaluate('([queue,steps])=>window[queue].push(...steps)',[queue,[seconds/n]*n])
    page.wait_for_function('q=>window[q].length===0',arg=queue)
    page.evaluate('()=>new Promise(requestAnimationFrame)')

def records(page):
    return page.evaluate("JSON.parse(localStorage.getItem('skycycle.rides.v1'))?.rides ?? []")

def trial(page,label):
    print('start',label,flush=True)
    name=out/label
    errors=[]
    def note(message):
        if len(errors)<4:print(message[:560],flush=True)
        errors.append(message[:550])
    page.on('pageerror',lambda e:note(str(e)))
    page.on('console',lambda m:note(m.text) if m.type=='error' else None)
    page.on('response',lambda r:note(f'{r.status} {r.url}') if r.status>=400 else None)
    page.set_default_timeout(18000)
    page.route_web_socket('**/*',lambda _:None)
    page.route('**/favicon.ico',lambda r:r.fulfill(status=204))
    if not options.live:
        page.route('**/src/game/Game.tsx*',stepped)
        page.add_init_script('window.replay=[];window.coda=[];')
    if options.webgl:page.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined})")
    page.goto(f'http://127.0.0.1:{options.port}/')
    def click(text):
        page.get_by_role('button',name=text,exact=True).click()
    def capture(suffix):
        page.screenshot(path=f'{name}-{suffix}.png',full_page=True)
        # Windows Playwright WebKit can lose the composited layer in screenshots
        # after a WebGL resize. Check and retain the actual frame separately.
        if options.webkit and (suffix=='coda' or suffix[0].isdigit()):
            data=page.locator('.scene-host canvas').evaluate("""c=>new Promise(resolve=>
                requestAnimationFrame(()=>resolve(c.toDataURL('image/jpeg',.9))))""")
            frame=base64.b64decode(data.split(',')[1])
            assert len(frame)>5000, f'Empty canvas at {suffix}'
            Path(f'{name}-{suffix}-canvas.jpg').write_bytes(frame)
    def launch(title='Play'):
        click(title)
        expect(canvas).to_have_count(1,timeout=50000)
        expect(hud).to_be_visible(timeout=14000)
        assert canvas.evaluate('e=>e.width>0&&e.height>0')
        return canvas.evaluate("e=>e.getContext('webgpu')?'WebGPU':'WebGL'")
    def select(world):
        page.get_by_label('World',exact=True).select_option(world)
    def settings():
        click('Settings')
        expect(page.get_by_role('region',name='Flight settings')).to_be_visible()
    road=label in ['race','win','five','group']
    laps=5 if label=='five' else 1
    unlimited=label in ['scenic','group']
    world='road' if road else 'valley'
    quiet=label in ('lake','group')
    quality='low' if label=='lake' else 'medium' if unlimited or width<1000 else 'high'
    # The slower clean run must win. Extra power cannot buy a missed target.
    watts=30 if label in ('win','five') else 36 if label=='lake' else 50 if label=='summit' else 45
    canvas=page.locator('.scene-host canvas')
    menu=page.locator('.ride-menu')
    hud=page.locator('.flight-hud')
    expect(page.get_by_label('Simulated watts')).to_have_value('45')
    click('Flight simulator')
    select(world)
    expect(menu).to_contain_text('Amber Valley')
    if unlimited:
        page.get_by_role('button',name=re.compile('^Group ride' if road else '^Scenic ride')).click()
    if road:page.get_by_label('Pack pace').select_option('gentle' if unlimited else 'challenging')
    if road and not unlimited:
        page.get_by_role('combobox',name='Laps').select_option(str(laps))
        expect(menu).to_contain_text(f'{5*laps:02}:00')
    settings()
    detail=page.get_by_label('Valley detail')
    detail.select_option(quality)
    page.get_by_label('Reduced effects').set_checked(quiet)
    page.get_by_label('Comfortable power',exact=True).fill(str(watts))
    if options.live:page.get_by_label('Frame stats').check()
    click('Close settings')
    capture('entry')
    backend=launch()
    if options.webgl:assert backend=='WebGL'
    print(label,backend,quality,flush=True)
    if options.live:
        now=time.monotonic()
        page.evaluate("""() => {
          window.stints=[];let last=0,start=0;
          function tick(t){
            if(document.querySelector('.ride-menu'))return;
            if(!last)start=t;
            if(last)stints.push([t-start,t-last]);
            last=t;requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        }""")
        (menu if road else page.locator('.amber-hold')).wait_for(timeout=430000)
        duration=time.monotonic()-now
        times=page.evaluate('stints')
        def summary(a):
            f=sorted(row[1] for row in a)
            return dict(fps=round(len(f)*1000/sum(f),1),p95=round(f[int(len(f)*.95)],2),
                        over34=sum(i>34 for i in f),over50=sum(i>50 for i in f),peak=round(max(f),2))
        perf=dict(backend=backend,duration=duration,size=options.size,quality=quality,
                  overall=summary(times),minutes=[summary([r for r in times if 60000*m<=r[0]<60000*(m+1)]) for m in range(5)])
        print(perf,flush=True)
        Path(f'{name}-live.json').write_text(json.dumps(perf,indent=2))
    else:
        expect(hud.locator('strong').last).to_have_text('00:00' if unlimited or road else '05:00')
        capture('start')
        if label=='switch':
            progress(page,41)
            settings()
            expect(detail).to_be_disabled()
            click('Reset ride')
            expect(canvas).to_have_count(0)
            assert records(page)[0]['status']=='saved'
            for i,env in enumerate(['road','space','kaleidoscope','egypt','valley']):
                select(env)
                launch()
                progress(page,10)
                click('Pause')
                capture(env)
                assert len(records(page))==i+2
                assert records(page)[0]['world']==env
                assert records(page)[0]['status']=='autosaved'
                if i<4:
                    select(['space','kaleidoscope','egypt','valley'][i])
                    expect(canvas).to_have_count(0)
            assert not errors,errors[:2]
            print('world switching OK',flush=True)
            return
        elapsed=0
        for t in ([7,76,112,121,188,216,237,241] if label=='win' else [7,76,112,121,188,216,237,281,289] if label=='race' else [7,76,121,188,216,237,281,298] if road else [4,52,65,91,121,177,221,267,298]):
            if t==121: t+=.4
            progress(page,t-elapsed)
            elapsed=t
            if t==121.4:
                click('Pause')
                expect(menu).to_contain_text('Ride paused')
                partial=records(page)[0]
                assert partial['status']=='autosaved' and abs(partial['seconds']-t)<.02
                capture('paused')
                assert page.evaluate("""async()=>{replay.push(1);for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);return replay.pop()}""")==1
                assert records(page)[0]==partial
                click('Resume')
            if t==298 and label in ('lake','summit'):
                expect(hud).to_contain_text('TARGETS')
                if label=='summit':
                    expect(hud).to_contain_text('27/27')
                    expect(hud).to_contain_text('Earned')
                else:
                    expect(hud).not_to_contain_text('Earned')
            if not unlimited:capture(f'{t:g}')
        if unlimited:
            progress(page,17 if road else 474)
            expect(hud).to_be_visible()
            assert not page.locator('.amber-hold').count()
            click('Pause')
            click('Finish & save')
            expect(menu).to_contain_text('Ride complete')
            entry=records(page)[0]
            assert entry['mode']=='scenic' and entry['status']=='completed'
            assert abs(entry['seconds']-(315 if road else 772))<.021
            capture('done')
            assert not errors,errors[:2]
            print('unlimited OK',label,flush=True)
            return
        if road:
            if laps==5:
                expect(hud).to_contain_text('2/5')
                progress(page,1200-elapsed)
                expect(hud).to_contain_text('5/5')
                capture('last-lap')
                elapsed=1200
            # At 45 W the two calibrated efforts finish at different times.
            shot=1222 if laps==5 else 246 if label=='win' else 296
            progress(page,shot-elapsed)
            expect(page.locator('.amber-hold')).to_have_count(1)
            expect(menu).to_have_count(0)
            capture('coda')
            progress(page,3)
            expect(hud).to_contain_text('COOL DOWN')
            expect(hud).not_to_contain_text('RACE LEFT')
            expect(page.locator('.race-pack,.race-sprint,.race-pass')).to_have_count(0)
            capture('cool')
            click('Pause')
            partial=records(page)[0]
            assert partial['raceWinner'] and partial['status']=='autosaved'
            click('Resume')
            progress(page,300*laps-shot-3+.1)
        else:
            progress(page,2.14)
    if not road:
        expect(page.locator('.amber-hold')).to_have_count(1)
        expect(menu).to_have_count(0)
    else:
        expect(menu).to_be_visible()
    saved=records(page)
    assert len(saved)==1
    entry=saved[0]
    assert entry['world']==world and entry['simulated'] and entry['mode']=='arcade'
    assert entry['status']=='completed' and abs(entry['activeSeconds']-entry['seconds'])<.02
    assert abs(entry['seconds']-300*laps)<.02
    assert abs(entry['wattSeconds']/entry['seconds']-45)<.01 and entry['maxCadence']==80
    if road:
        assert entry['raceLaps']==laps and entry['metres']>entry['raceMetres']
        if not options.live:
            for key in ['raceSeconds','raceMetres','raceWinner','position']:
                assert partial[key]==entry[key]
    if label in ('win','five'):
        assert entry['position']==1 and entry['raceWinner']=='You'
        assert 244*laps<entry['raceSeconds']<245*laps and abs(entry['raceMetres']-1943.09*laps)<.04
    elif road:
        assert entry['position']==6 and entry['raceWinner']=='Maya'
        assert 294<entry['raceSeconds']<295 and 1912<entry['raceMetres']<1913
    else:
        assert entry['score']>=100*entry['rings']+250*entry['balloons']
        if label=='summit':assert entry['rings']+entry['balloons']==27 and entry['balloons']>=1
    if not options.live and not road:
        hold=28 if label=='summit' else 14
        late=hold-1
        place=page.locator('.amber-place')
        sample=12.5
        progress(page,sample,'coda')
        if label=='summit':
            expect(place).to_have_text('The Way Home')
            page.wait_for_timeout(900)
            capture('home')
        else:
            expect(place).to_have_count(0)
        progress(page,late-sample,'coda')
        expect(place).to_have_count(0)
        expect(menu).to_have_count(0)
        capture('coda')
        progress(page,hold-late+.1,'coda')
    expect(menu).to_contain_text(f'{5*laps:02}:00',timeout=46000)
    expect(menu).to_contain_text('You win!' if label in ('win','five') else 'Maya wins' if road else 'Ride complete')
    expect(menu).to_contain_text(f"Place {entry['position']} of 6" if road else f"{entry['score']} points")
    assert saved==records(page)
    capture('result')
    print(label,menu.inner_text().replace('\n',' '),flush=True)
    if not options.live:
        launch('Ride again')
        expect(hud.locator('strong').last).to_have_text('00:00' if road else '05:00')
        if not road:expect(hud).to_contain_text('0/27')
        progress(page,7)
        click('Pause')
        click('Finish & save')
        assert len(records(page))==2 and records(page)[1]==entry
        expect(menu).to_contain_text('Ride complete')
        if road:
            click('Race setup')
            expect(page.get_by_role('combobox',name='Laps')).to_have_value(str(laps))
            page.get_by_role('combobox',name='Laps').select_option('3')
            expect(menu).to_contain_text('15:00')
    assert not errors,errors[:2]
    Path(f'{name}-diary.json').write_text(json.dumps(records(page),indent=2))
    print(label,'OK',flush=True)

with sync_playwright() as pw:
    browser=pw.webkit.launch() if options.webkit else pw.chromium.launch(channel='msedge',
        args=['--disable-background-timer-throttling','--enable-unsafe-swiftshader'])
    for case in cases:
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<1000)
        try:
            trial(page,case)
        except Exception:
            page.screenshot(path=str(out/f'{case}-error.png'),full_page=True)
            print(page.locator('body').inner_text()[-830:],flush=True)
            raise
        finally:
            page.context.close()
    browser.close()
