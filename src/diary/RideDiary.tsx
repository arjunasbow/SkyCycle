import { useEffect,useRef,useState } from 'react';
import { calories,diaryTotals,rideStore,worlds,type Ride } from './rides';
import './diary.css';
const duration=(seconds:number)=>{const rounded=Math.round(seconds),minutes=Math.floor(rounded/60);return minutes>=60?`${Math.floor(minutes/60)}h ${minutes%60}m`:`${minutes}m ${rounded%60}s`;};
const average=(total:number,seconds:number)=>seconds>0?Math.round(total/seconds):'—';
function download(content:string,type:string,name:string){const url=URL.createObjectURL(new Blob([content],{type})),link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function RideDiary(){
  const [rides,setRides]=useState(()=>rideStore.records()),[open,setOpen]=useState(false),[message,setMessage]=useState(''),[warning,setWarning]=useState(rideStore.warning),[limit,setLimit]=useState(20),[simulated,setSimulated]=useState(false),[remove,setRemove]=useState<string|null>(null);
  const input=useRef<HTMLInputElement>(null);
  useEffect(()=>rideStore.subscribe(()=>{setRides(rideStore.records());setWarning(rideStore.warning);}),[]);
  const totals=diaryTotals(rides),shown=rides.filter(r=>simulated||!r.simulated);
  const backup=()=>download(rideStore.export(),'application/json',`skycycle-rides-${new Date().toISOString().slice(0,10)}.json`);
  const csv=()=>{
    const header=['Date','World','Mode','Simulated','Pedalling minutes','Ride minutes','Estimated kcal','Power coverage percent','Average W','Maximum W','Average RPM','Maximum RPM','Virtual road km','Score','Rings','Balloons','Tunnel minutes','Best tunnel streak seconds','Road position'];
    const rows=rides.map(r=>[new Date(r.startedAt).toISOString(),worlds[r.world],r.mode,r.simulated,(r.activeSeconds/60).toFixed(2),(r.seconds/60).toFixed(2),calories(r)?.toFixed(1)??'',r.activeSeconds?(r.powerSeconds/r.activeSeconds*100).toFixed(1):'',average(r.wattSeconds,r.powerSeconds),r.maxWatts,average(r.cadenceTotal,r.cadenceSeconds),r.maxCadence,r.world==='road'?(r.metres/1000).toFixed(3):'',r.score,r.rings,r.balloons,(r.tunnelSeconds/60).toFixed(2),r.bestStreak.toFixed(1),r.position||'']);
    download([header,...rows].map(row=>row.join(',')).join('\r\n'),'text/csv;charset=utf-8',`skycycle-rides-${new Date().toISOString().slice(0,10)}.csv`);
  };
  const importFile=async(file:File)=>{try{if(file.size>5_000_000)throw new Error('This backup is too large.');const count=rideStore.import(await file.text());setMessage(`Imported ${count} ride${count===1?'':'s'}. Matching rides are merged without duplicates.`);}catch(error){setMessage(error instanceof Error?error.message:'Could not import this backup.');}if(input.current)input.current.value='';};
  return <section className="panel ride-diary" aria-label="Personal riding diary">
    <div className="diary-heading"><div><span className="eyebrow">YOUR LITTLE RIDING NOTEBOOK</span><h2>My rides</h2><p>{totals.week.rides?`${duration(totals.week.seconds)} pedalling this week · ${totals.week.rides} ride${totals.week.rides===1?'':'s'}`:'Your next ride starts the story.'}</p></div><button className="secondary" aria-expanded={open} aria-controls="riding-diary-content" onClick={()=>setOpen(!open)}>{open?'Close diary':'Open diary'}</button></div>
    {warning&&<p className="diary-warning" role="alert">{warning}</p>}
    {open&&<div id="riding-diary-content">
      <div className="diary-totals">{[['This week',totals.week],['This month',totals.month],['All time',totals.all]].map(([label,total])=>{const t=total as typeof totals.week;return <div key={label as string}><span>{label as string}</span><strong>{duration(t.seconds)}</strong><small>{t.rides} rides · {t.powerSeconds?`≈${Math.round(t.kcal)} kcal recorded`:'No calorie data'}</small></div>;})}</div>
      <p className="diary-note">Totals count time actually pedalling. Pauses and time in background tabs do not count. Simulated rides are excluded from these totals.</p>
      <div className="diary-tools"><button className="secondary" onClick={backup}>↓ Export backup</button><button className="secondary" onClick={csv}>↓ Export CSV</button><button className="secondary" onClick={()=>input.current?.click()}>↑ Import backup</button><input ref={input} type="file" accept=".json,application/json" hidden aria-label="Import riding diary backup" onChange={e=>{const file=e.target.files?.[0];if(file)void importFile(file);}}/><label><input type="checkbox" checked={simulated} onChange={e=>setSimulated(e.target.checked)}/> Show simulated rides</label></div>
      {message&&<p role="status" className="diary-note">{message}</p>}
      {!shown.length?<p className="diary-empty">No rides recorded yet{rides.length?' outside simulation':''}. Take a ride, then come back here. Your diary saves automatically.</p>:<div className="diary-list">{shown.slice(0,limit).map(ride=><RideCard key={ride.id} ride={ride} removing={remove===ride.id} onRemove={()=>setRemove(ride.id)} onCancel={()=>setRemove(null)} onConfirm={()=>{rideStore.remove(ride.id);setRemove(null);}}/>)}</div>}
      {shown.length>limit&&<button className="text-button" onClick={()=>setLimit(limit+20)}>Show earlier rides</button>}
      <details className="diary-help"><summary>About calories and saved records</summary><p>Calories are a rough estimate from reported watts: mechanical work ÷ (4,184 × 0.22). The calculation assumes 22% cycling efficiency; individual efficiency and bike accuracy vary. It is not a measured calorie burn. Cadence-only and missing-power periods cannot add calories; a partial estimate is labelled when power coverage is incomplete. No weight or heart rate is required.</p><p>Weekly totals start on Monday. Rides are assigned to their starting date. Distance is virtual game distance, shown only for Road race. Power and cadence averages use fresh readings while pedalling; they are not inferred from game calibration.</p><p>Your records stay in this browser on this device. Clearing website data or using another browser can remove or hide them. Export a JSON backup occasionally; import restores and merges it. CSV is for spreadsheets. No account or server upload is used.</p></details>
    </div>}
  </section>;
}
function roadResult(r:Ride) {
  // Older timed races have no lap count or named winner.
  const legacyFinish = !r.raceLaps && r.status==='completed' && r.mode==='arcade' && r.seconds>=299.9;
  const place = r.raceWinner || legacyFinish ? 'Finished' : 'Last position';
  const winner = r.raceWinner ? ' · Winner · '+r.raceWinner : '';
  const finish = r.raceSeconds!==undefined && r.raceMetres!==undefined
    ? ` · At the line · ${Math.round(r.raceMetres)} m in ${duration(Math.floor(r.raceSeconds))}` : '';
  return `${(r.metres/1000).toFixed(2)} virtual km · ${place} ${r.position||'—'}/6${winner}${finish}`;
}

function RideCard({ride:r,removing,onRemove,onCancel,onConfirm}:{ride:Ride;removing:boolean;onRemove:()=>void;onCancel:()=>void;onConfirm:()=>void}){
  const kcal=calories(r),partial=r.powerSeconds<r.activeSeconds*.98;
  return <article className="diary-card"><div className="diary-card-heading"><div><strong>{worlds[r.world]}</strong><span>{new Date(r.startedAt).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})} · {r.world==='egypt'?r.egyptChallenge?'Star challenge':'Exploration':r.raceLaps?`${r.raceLaps} ${r.raceLaps===1?'lap':'laps'}`:r.mode==='arcade'?'Timed ride':'Unlimited ride'}</span></div><small>{r.simulated?'SIMULATED · ':''}{r.status==='completed'?'Finished':r.status==='autosaved'?'Autosaved':'Saved'}</small></div>
    <div className="diary-measures"><div><span>Pedalling</span><b>{duration(r.activeSeconds)}</b><small>{duration(r.seconds)} ride time</small></div><div><span>Estimated calories</span><b>{kcal===null?'—':`≈${Math.round(kcal)} kcal`}</b><small>{kcal===null?'No fresh power data':partial?`${Math.round(r.powerSeconds/Math.max(1,r.activeSeconds)*100)}% power coverage · partial`:'From reported watts'}</small></div><div><span>Average / max power</span><b>{average(r.wattSeconds,r.powerSeconds)} / {Math.round(r.maxWatts)} W</b></div><div><span>Average / max cadence</span><b>{average(r.cadenceTotal,r.cadenceSeconds)} / {Math.round(r.maxCadence)} rpm</b></div></div>
    <p className="diary-result">{r.world==='egypt'?`${r.metres ? Math.round(r.metres)+' m · ' : ''}${r.egyptChallenge ? Math.round(r.score)+' points' : 'Nile journey'}`:r.world==='road'?roadResult(r):r.world==='space'&&!r.rings&&!r.balloons?r.mode==='scenic'?'Scenic ride':`${Math.round(r.score)} points`:r.world==='kaleidoscope'?`${Math.round(r.score)} points · ${duration(r.tunnelSeconds)} in tunnel · ${Math.floor(r.bestStreak)}s best streak`:`${Math.round(r.score)} points · ${r.rings} rings · ${r.balloons} balloons`}</p>
    {removing?<div className="diary-delete">Delete this ride?<button className="text-button" onClick={onConfirm}>Delete ride</button><button className="text-button" onClick={onCancel}>Keep it</button></div>:<button className="text-button diary-remove" onClick={onRemove}>Delete</button>}
  </article>;
}
