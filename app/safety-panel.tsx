'use client';
import {useEffect,useRef,useState} from 'react';
import {type SourceFile} from '@/lib/engine';
import {type SafetyRun,summary,checkIds} from '@/lib/safety';
import {runBrowserChecks} from '@/lib/browser-checks';
const names={load:'Page loads',flow:'Matching and chat',layout:'Horizontal overflow'};
async function api(body:unknown){const r=await fetch('/api/static',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d:any=await r.json();if(!r.ok)throw new Error(d.error||'Checks could not complete.');return d;}
export default function SafetyPanel({changeId,run,onChange}:{changeId:string;run:SafetyRun|null;onChange:(run:SafetyRun|null)=>void}){
 const [busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[error,setError]=useState(''),[now,setNow]=useState(Date.now());const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[]);
 async function check(){setBusy(true);setError('');setProgress(0);onChange(null);controller.current?.abort();const ctrl=new AbortController();controller.current=ctrl;
  try{const data=await api({action:'checks-start',id:changeId}) as {run:SafetyRun;before:SourceFile[];after:SourceFile[]};if(ctrl.signal.aborted)return;onChange(data.run);const reports=await runBrowserChecks(data.before,data.after,data.run.profile,ctrl.signal,setProgress);if(ctrl.signal.aborted)return;const completed=await api({action:'checks-finish',id:data.run.id,reports});if(!ctrl.signal.aborted)onChange(completed);}catch(e){if(!ctrl.signal.aborted)setError((e as Error).message)}finally{if(!ctrl.signal.aborted)setBusy(false)}
 }
 const expired=run&&Date.parse(run.expiresAt)<=now;
 return <section className="safety-panel"><div className="section-top"><h3>Browser checks</h3><span className={'pill '+(run?.status==='blocked'?'amber':'')}>{busy?`${progress}/4`:expired?'Expired':run?.status==='passed'?'Passed':run?.status==='blocked'?'Blocked':'Required'}</span></div>
 <p className="small muted">Tests both versions at 1280px and 390px. Keep this tab active.</p>
 {run?.reports&&<><div className="safety-columns"><span>Check</span><span>Before</span><span>After</span></div>{checkIds.map(id=>{const s=summary(run.reports!,id,run.profile);return <div className="safety-result" key={id}><div><strong>{names[id]}</strong><small>{s.label}</small></div><span>{s.before==='not_run'?'—':s.before}</span><span className={s.after==='fail'?'amber-text':''}>{s.after==='not_run'?'—':s.after}</span></div>})}<details><summary>Check details</summary>{run.reports.map(r=><div className="safety-evidence" key={r.variant+r.width}><strong>{r.variant==='before'?'Current':'Proposed'} · {r.width}px</strong>{checkIds.filter(id=>id!=='flow'||run.profile==='mylo').map(id=><p key={id}>{names[id]}: {r.checks[id].detail}</p>)}</div>)}</details></>}
 {(run?.status==='blocked'||expired)&&<p role="status" className="small">{expired?'Run checks again before applying.':'Apply is blocked. Fix failing checks or retry incomplete checks.'}</p>}
 {error&&<p role="alert" className="small amber-text">{error}</p>}
 <button className="button" disabled={busy} onClick={()=>void check()}>{busy?'Checking…':run?'Run checks again':'Run required checks'}</button>
 <p className="small muted">Browser-reported smoke tests, not independent CI verification. {run?.profile==='static'?'No interaction test is configured for this website.':''}</p>
 </section>;
}
