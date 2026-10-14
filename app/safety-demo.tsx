'use client';
import {useEffect,useRef,useState} from 'react';
import {type Project} from '@/lib/engine';
import {runBrowserChecks} from '@/lib/browser-checks';
import {type BrowserReport,isPassing,brokenChatDetected} from '@/lib/safety';
export default function SafetyDemo({project}:{project:Project}){
 const [busy,setBusy]=useState(false),[step,setStep]=useState(''),[error,setError]=useState(''),[bad,setBad]=useState<BrowserReport[]|null>(null),[good,setGood]=useState<BrowserReport[]|null>(null);const ref=useRef<AbortController|null>(null);useEffect(()=>()=>ref.current?.abort(),[]);
 const supported=project.files.some(f=>f.path==='demo.js'&&f.content.includes('function sendDemoMessage(text){'));
 async function test(){setBusy(true);setError('');setBad(null);setGood(null);const ctrl=new AbortController();ref.current=ctrl;try{
  const broken=project.files.map(f=>f.path==='demo.js'?{...f,content:f.content.replace('function sendDemoMessage(text){','function sendDemoMessage(text){ return;')}:f);
  const badResult=await runBrowserChecks(project.files,broken,'mylo',ctrl.signal,n=>setStep('Broken-chat test '+n+'/4'));setBad(badResult);
  // A harmless JavaScript comment is a real source change with identical behavior.
  const valid=project.files.map(f=>f.path==='demo.js'?{...f,content:f.content+'\n// Sitekeeper acceptance test: behavior unchanged.\n'}:f);
  const goodResult=await runBrowserChecks(project.files,valid,'mylo',ctrl.signal,n=>setStep('Valid-change test '+n+'/4'));setGood(goodResult);
 }catch(e){if(!ctrl.signal.aborted)setError((e as Error).message)}finally{if(!ctrl.signal.aborted)setBusy(false)}}
 return <section className="safety-demo"><h3>Test the protection</h3><p className="small muted">Runs Mylo with a deliberately broken send-message handler, then a harmless change. Only disposable frames are changed; no proposal or website is saved.</p><button className="button" disabled={!supported||busy} onClick={()=>void test()}>{busy?step||'Starting…':'Run safety demo'}</button>{!supported&&<p className="small">Select the Mylo test website to run this demo.</p>}{error&&<p role="alert">{error}</p>}{bad&&<p>Broken chat: {brokenChatDetected(bad)?'detected — would block Apply.':'not conclusively detected; inspect the check results.'}</p>}{good&&<p>Harmless change: {isPassing(good,'mylo')?'passed.':'blocked — inspect results for a website or checker failure.'}</p>}{(bad||good)&&<details><summary>Demo evidence</summary><pre>{JSON.stringify({broken:bad,valid:good},null,2)}</pre></details>}</section>;
}
