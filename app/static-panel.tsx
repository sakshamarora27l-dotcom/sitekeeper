'use client';
import {useEffect,useState} from 'react';
import {type Project,type Change,type SourceFile} from '@/lib/engine';
import SafetyPanel from './safety-panel';
import type {SafetyRun} from '@/lib/safety';
import StaticPreviewFrame from './static-preview-frame';
export async function staticApi<T=Project>(body:unknown):Promise<T>{const r=await fetch('/api/static',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json() as T & {error?:string};if(!r.ok)throw new Error(d.error||'Could not complete this action.');return d;}
type Preview={project:Project;change:Change;files:SourceFile[];hash:string;safety:SafetyRun|null};
export default function StaticPanel({change,onApplied,onReject}:{change:Change;onApplied:()=>Promise<void>;onReject?:()=>Promise<void>}){
 const [preview,setPreview]=useState<Preview|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[after,setAfter]=useState(true),[mobile,setMobile]=useState(false),[loaded,setLoaded]=useState(false),[reviewed,setReviewed]=useState(false),[safety,setSafety]=useState<SafetyRun|null>(null),[now,setNow]=useState(Date.now());
 useEffect(()=>{let live=true;setPreview(null);setReviewed(false);setLoaded(false);setError('');setSafety(null);if(['pending','approved'].includes(change.status))staticApi<Preview>({action:'preview',id:change.id}).then(p=>{if(live){setPreview(p);setSafety(p.safety)}}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[change.id,change.status]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[]);
 const checked=safety?.status==='passed'&&safety.base===preview?.project.revision&&safety.hash===preview?.hash&&Date.parse(safety.expiresAt)>now;
 async function apply(){if(!preview)return;setBusy(true);setError('');try{await staticApi({action:'apply',id:change.id,base:preview.project.revision,hash:preview.hash,reviewed,checkId:safety?.id});await onApplied();}catch(e){setError((e as Error).message);setReviewed(false)}finally{setBusy(false)}}
 return <section className="build-panel static-panel studio-review-panel"><div className="section-top"><h2>Preview this change</h2><span className="pill">Test site only</span></div>
 <details className="simple-details"><summary>Preview limitations</summary><p className="small muted">External fonts, network access and persistent chat storage are disabled. Smoke tests cover page loading, configured interactions and horizontal overflow. Accessibility and performance are not tested.</p></details>
 {error&&<p role="alert" className="notice warning">{error}</p>}
 {!['pending','approved'].includes(change.status)?<p>This proposal is {change.status}. Open the current test site from the workspace.</p>:preview?<div className="studio-review-grid"><div className="studio-review-canvas">
 <div className="preview-toolbar"><div className="inline-actions"><button className={'button '+(!after?'primary':'')} aria-pressed={!after} onClick={()=>{if(after){setAfter(false);setLoaded(false)}}}>Before</button><button className={'button '+(after?'primary':'')} aria-pressed={after} onClick={()=>{if(!after){setAfter(true);setLoaded(false)}}}>After</button></div><div className="inline-actions"><button className="button" aria-pressed={!mobile} onClick={()=>setMobile(false)}>Desktop</button><button className="button" aria-pressed={mobile} onClick={()=>setMobile(true)}>Mobile</button></div></div>
 <StaticPreviewFrame key={after?'after':'before'} files={after?preview.files:preview.project.files} title={after?'Proposed website':'Current website'} mobile={mobile} onReady={()=>{if(after)setLoaded(true)}}/>
 </div><aside className="studio-review-decision"><SafetyPanel changeId={change.id} run={safety} onChange={r=>{setSafety(r);setReviewed(false)}}/><span className="studio-small-label">YOUR DECISION</span><h3>Apply this version?</h3><p className="small muted">Review the website on the left. You can restore the previous version after applying.</p><label className="preview-approval"><input type="checkbox" checked={reviewed} disabled={!loaded||!after||busy||!checked} onChange={e=>setReviewed(e.target.checked)}/> I reviewed the proposed version and want it on my test site.</label>
 <button className="button primary" disabled={busy||!reviewed||!loaded||!after||!checked} onClick={()=>void apply()}>{busy?'Saving…':'Apply to test site'}</button>
 {onReject&&<button className="button" disabled={busy} onClick={async()=>{setBusy(true);try{await onReject()}finally{setBusy(false)}}}>Reject change</button>}
 <p className="small muted">Saves this exact source to Website Brain and keeps one previous version for undo. Your original hosting and repository are not connected.</p>
 </aside></div>:<p className="muted">Loading proposal…</p>}
 </section>;
}
