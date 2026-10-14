import {previewDocument} from './static-preview';
import {type SourceFile} from './engine';
import {type BrowserReport,type SafetyRun,widths} from './safety';

// Runs inside the same opaque-origin sandbox as preview source. These are
// browser-reported smoke tests, not tamper-proof CI or a security audit.
export function probe(config:{nonce:string;profile:string;variant:string;width:number}){
 const send=parent.postMessage.bind(parent),later=window.setTimeout.bind(window),now=Date.now.bind(Date);
 const errors:string[]=[];const failed=(detail:string)=>({status:'fail',detail:detail.slice(0,450)}),passed=(detail:string)=>({status:'pass',detail});
 addEventListener('error',e=>{errors.push((e instanceof ErrorEvent?e.message:'A script or resource failed to load.').slice(0,240))},true);
 addEventListener('unhandledrejection',(e:PromiseRejectionEvent)=>errors.push(String(e.reason?.message||e.reason||'Unhandled promise rejection').slice(0,240)));
 const pause=(ms:number)=>new Promise<void>(r=>later(r,ms));
 const shown=(el:Element|null)=>{if(!el)return false;const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)>0};
 const wait=async(fn:()=>unknown,detail:string,ms=3500)=>{const start=now();while(now()-start<ms){if(fn())return;await pause(100)}throw new Error(detail)};
 const click=(selector:string)=>{const e=Array.from(document.querySelectorAll<HTMLElement>(selector)).find(shown);if(!e)throw new Error('Missing or hidden control: '+selector);e.click()};
 const widthsFound:string[]=[];
 const layout=(stage:string)=>{const scrollers=[document.documentElement,document.body];const overflow=scrollers.some(el=>shown(el)&&el.scrollWidth>el.clientWidth+4);if(Math.abs(innerWidth-config.width)>3)widthsFound.push('Wrong test viewport');if(overflow)widthsFound.push(stage+' overflows horizontally')};
 const run=async()=>{
  // Off-screen frames can pause CSS animations at opacity:0. Test settled layouts.
  const motion=document.createElement('style');motion.textContent='*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}';document.head.appendChild(motion);
  let load=passed('Page rendered without uncaught JavaScript errors.');let flow:any={status:'not_run',detail:'No interaction test configured for this website.'};
  try{await wait(()=>document.body&&document.body.innerText.trim().length>20&&Array.from(document.querySelectorAll('main,#app,h1,h2,button,p')).some(shown),'The page stayed blank.');await pause(450);layout('Initial page');}catch(e){load=failed((e as Error).message)}
  if(config.profile==='mylo'){
   flow=failed('Could not test matching and chat because the page did not load.');
   if(load.status==='pass')try{
    await wait(()=>shown(document.querySelector('.profile-card:not(.back)')),'No discoverable profile appeared.');
    if(config.width>=900){click('[data-why-preview]');await wait(()=>shown(document.querySelector('.why-panel')),'Profile details did not open.');await pause(300);layout('Profile details');
    click('[data-go="discover"]');await wait(()=>shown(document.querySelector('[data-swipe="like"]')),'Could not return to discovery.');}
    click('[data-swipe="like"]');
    await wait(()=>shown(document.querySelector('.match-modal')),'Liking a reciprocal profile did not create a match.');await pause(300);layout('Match');click('.match-modal [data-open-chat]');
    await wait(()=>shown(document.querySelector('#chatText')),'The chat did not open.');
    const input=document.querySelector<HTMLInputElement>('#chatText')!;const before=document.querySelectorAll('.message.them').length;const text='Safety check: chai or coffee?';input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));click('#chatForm button[type="submit"]');
    await wait(()=>Array.from(document.querySelectorAll('.message.me')).some(e=>e.textContent===text),'Sending a message stopped working.');
    await wait(()=>document.querySelectorAll('.message.them').length>before,'A reply never appeared.',5500);await pause(350);layout('Chat');flow=passed((config.width>=900?'Opened profile details; ':'Profile details are desktop-only; ')+'matched, sent a message and received a reply.');
   }catch(e){flow=failed((e as Error).message)}
  }
  if(errors.length)load=failed(errors.slice(0,2).join(' · '));
  const sizing=widthsFound.length?failed([...new Set(widthsFound)].join(' · ')):load.status==='fail'?{status:'not_run',detail:'Page loading failed; layout cannot be trusted.'}:passed('No page-level horizontal overflow in the screens exercised at '+config.width+'px.');
  send({kind:'sitekeeper-browser-check',nonce:config.nonce,report:{variant:config.variant,width:config.width,checks:{load,flow,layout:sizing}}},'*');
 };
 addEventListener('load',()=>{void run().catch(e=>send({kind:'sitekeeper-browser-check',nonce:config.nonce,report:{variant:config.variant,width:config.width,checks:{load:failed(String(e)),flow:{status:'not_run',detail:'Check interrupted.'},layout:{status:'not_run',detail:'Check interrupted.'}}}},'*'))},{once:true});
}
function unavailable(variant:'before'|'after',width:number,detail:string):BrowserReport{return {variant,width,checks:{load:{status:'not_run',detail},flow:{status:'not_run',detail},layout:{status:'not_run',detail}}};}
export async function checkInFrame(files:SourceFile[],variant:'before'|'after',width:number,profile:string,signal?:AbortSignal):Promise<BrowserReport>{
 if(signal?.aborted)throw new DOMException('Checks cancelled','AbortError');
 const nonce=crypto.randomUUID();let doc:string;try{doc=await previewDocument(files,'('+probe.toString()+')('+JSON.stringify({nonce,profile,variant,width})+');');}catch(e){return unavailable(variant,width,(e as Error).message.slice(0,400));}
 if(signal?.aborted)throw new DOMException('Checks cancelled','AbortError');
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;frame.title='Isolated '+variant+' '+width+'px check';frame.referrerPolicy='no-referrer';
  Object.assign(frame.style,{position:'fixed',left:'-16000px',top:'0',width:width+'px',height:'900px',border:'0',pointerEvents:'none'});
  const cleanup=()=>{clearTimeout(timeout);window.removeEventListener('message',receive);signal?.removeEventListener('abort',cancel);frame.remove()};
  const finish=(r:BrowserReport)=>{cleanup();resolve(r)};
  const cancel=()=>{cleanup();reject(new DOMException('Checks cancelled','AbortError'))};
  const receive=(e:MessageEvent)=>{if(e.source!==frame.contentWindow||e.origin!=='null'||e.data?.kind!=='sitekeeper-browser-check'||e.data?.nonce!==nonce)return;const r=e.data.report;if(r?.variant!==variant||r?.width!==width)return;finish(r)};
  const timeout=setTimeout(()=>finish(unavailable(variant,width,'Browser check timed out. Keep this tab active and run again.')),20000);
  window.addEventListener('message',receive);signal?.addEventListener('abort',cancel,{once:true});frame.srcdoc=doc;document.body.appendChild(frame);
 });
}
export async function runBrowserChecks(before:SourceFile[],after:SourceFile[],profile:SafetyRun['profile'],signal?:AbortSignal,onProgress?:(n:number)=>void){const reports:BrowserReport[]=[];for(const variant of ['before','after'] as const){for(const width of widths){reports.push(await checkInFrame(variant==='before'?before:after,variant,width,profile,signal));onProgress?.(reports.length)}}return reports;}
