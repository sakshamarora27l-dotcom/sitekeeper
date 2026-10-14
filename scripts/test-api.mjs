import {createRequire} from 'node:module';
import ts from 'typescript';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);const wr=createRequire(require.resolve('wrangler'));const {Miniflare}=wr('miniflare');
const modules=[];for(const [path,file] of [['engine.js','lib/engine.ts'],['static-site.js','lib/static-site.ts'],['static-checks.js','lib/static-checks.ts'],['safety.js','lib/safety.ts'],['static-api.js','app/api/static/route.ts'],['store.js','lib/store.ts'],['api.js','app/api/workspace/route.ts'],['mcp.js','app/mcp/route.ts'],['builds.js','lib/builds.ts'],['build-api.js','app/api/builds/route.ts'],['runner-api.js','app/api/runner/route.ts']]){let contents=ts.transpileModule(await fs.readFile(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replaceAll("'./engine'","'./engine.js'").replaceAll("'./static-checks'","'./static-checks.js'").replaceAll("'./safety'","'./safety.js'").replaceAll("'@/lib/static-site'","'./static-site.js'").replace("'@/lib/store'","'./store.js'").replace("'./store'","'./store.js'").replace("'@/lib/builds'","'./builds.js'");modules.push({type:'ESModule',path,contents});}
modules.unshift({type:'ESModule',path:'index.js',contents:`import * as staticApi from './static-api.js';import * as api from './api.js';import * as mcp from './mcp.js';import * as builds from './build-api.js';import * as runner from './runner-api.js';export default {fetch(req){const p=new URL(req.url).pathname;const route=p==='/api/static'?staticApi:p==='/mcp'?mcp:p==='/api/builds'?builds:p==='/api/runner'?runner:api;return route[req.method](req)}}`});
const mf=new Miniflare({modules,modulesRoot:process.cwd(),compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],bindings:{SITEKEEPER_RUNNER_KEY:'test-runner-key-only'}});
try{const db=await mf.getD1Database('DB');const sql=(await Promise.all((await fs.readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort().map(f=>fs.readFile('drizzle/'+f,'utf8')))).join('--> statement-breakpoint');for(const stmt of sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean))await db.prepare(stmt).run();
async function req(body,user='test-owner',path='/api/workspace'){return mf.dispatchFetch('https://sitekeeper.test'+path,{method:body?'POST':'GET',headers:{...(user?{'oai-authenticated-user-id':user}:{}),'content-type':'application/json',origin:'https://sitekeeper.test'},...(body?{body:JSON.stringify(body)}:{})})}
assert.equal((await req(null,'')).status,401);
const myloFiles=await Promise.all(['index.html','demo.js','personalities.js','README.md'].map(async path=>({path,content:await fs.readFile('public/mylo-test/'+path,'utf8')})));
const myloResponse=await req({action:'create',name:'Mylo test',files:myloFiles},'mylo-import-owner');assert.equal(myloResponse.status,200);const mylo=await myloResponse.json();
const savedMylo=await (await req(null,'mylo-import-owner')).json();assert.equal(savedMylo.projects[0].files.length,4);assert.ok(savedMylo.projects[0].files.find(f=>f.path==='index.html').content.includes('--canvas-purple:#7046B2'));
const myloBrain=await (await req({action:'brain',projectId:mylo.id},'mylo-import-owner')).json();assert.equal(myloBrain.framework,'HTML / CSS / JS');
assert.equal((await req({action:'file',projectId:mylo.id,path:'demo.js'},'another-user')).status,400);
// Real Mylo files, with the imported CSS split used by the current workspace.
const staticFiles=structuredClone(myloFiles);const html=staticFiles[0];const style=html.content.match(/<style>([\s\S]*?)<\/style>/);const boundary=style[1].indexOf('/* User-requested purple background:');
staticFiles.push({path:'styles.css',content:style[1].slice(0,boundary)},{path:'theme.css',content:style[1].slice(boundary)});html.content=html.content.replace(style[0],'<link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="theme.css">');
const test=await (await req({action:'create',name:'Static flow',files:staticFiles},'static-owner')).json();
const cream=':root{--cream:#FFF9F4} body,.app-shell,.main{background:var(--cream);color:var(--ink)}';
const change=await (await req({action:'propose',projectId:test.id,base:test.revision,title:'Cream theme',files:[{path:'theme.css',content:cream}]},'static-owner')).json();
const staticReq=(body,user='static-owner')=>req(body,user,'/api/static');
assert.equal((await staticReq({action:'preview',id:change.id},'another-owner')).status,400);
const prev=await (await staticReq({action:'preview',id:change.id})).json();assert.equal(prev.files.find(f=>f.path==='theme.css').content,cream);assert.equal(prev.project.revision,test.revision);
let apply={action:'apply',id:change.id,base:test.revision,hash:prev.hash,reviewed:true};
assert.equal((await staticReq({...apply,hash:'tampered'})).status,400);assert.equal((await staticReq({...apply,reviewed:false})).status,400);
assert.equal((await mf.dispatchFetch('https://sitekeeper.test/api/static',{method:'POST',headers:{'oai-authenticated-user-id':'static-owner'},body:JSON.stringify(apply)})).status,403);
// Browser evidence here is a fixture; these assertions verify enforcement,
// not that a real browser executed the suite.
const evidence=(fail=false)=>['before','after'].flatMap(variant=>[1280,390].map(width=>({variant,width,checks:{load:{status:'pass',detail:'Fixture page rendered'},flow:{status:fail&&variant==='after'?'fail':'pass',detail:fail?'Message send failed':'Fixture match and reply'},layout:{status:'pass',detail:'Fixture fits'}}})));
assert.equal((await staticReq(apply)).status,400); // reviewed preview alone is insufficient
const failedStart=await (await staticReq({action:'checks-start',id:change.id})).json();
assert.equal((await staticReq({action:'checks-finish',id:failedStart.run.id,reports:evidence()},'another-owner')).status,400);
assert.equal((await staticReq({action:'checks-finish',id:failedStart.run.id,reports:evidence().slice(0,3)})).status,400);
assert.equal((await (await staticReq({action:'checks-finish',id:failedStart.run.id,reports:evidence(true)})).json()).status,'blocked');
assert.equal((await staticReq({...apply,checkId:failedStart.run.id})).status,400);
let passed=await (await staticReq({action:'checks-start',id:change.id})).json();
await staticReq({action:'checks-finish',id:passed.run.id,reports:evidence()});
assert.equal((await staticReq({action:'checks-finish',id:passed.run.id,reports:evidence()})).status,400);
// A rerun invalidates a previously passing receipt immediately.
const previousId=passed.run.id;passed=await (await staticReq({action:'checks-start',id:change.id})).json();
assert.equal((await staticReq({...apply,checkId:previousId})).status,400);
await staticReq({action:'checks-finish',id:passed.run.id,reports:evidence()});
const passedRow=await db.prepare('SELECT data FROM static_checks WHERE id=?').bind(passed.run.id).first();
const expiredReceipt={...JSON.parse(passedRow.data),expiresAt:new Date(0).toISOString()};await db.prepare('UPDATE static_checks SET data=? WHERE id=?').bind(JSON.stringify(expiredReceipt),passed.run.id).run();
assert.equal((await staticReq({...apply,checkId:passed.run.id})).status,400);
passed=await (await staticReq({action:'checks-start',id:change.id})).json();await staticReq({action:'checks-finish',id:passed.run.id,reports:evidence()});
apply={...apply,checkId:passed.run.id};
console.log('Browser-check gate passed with fixtures: missing/failed/incomplete/expired checks blocked, owner isolation, rerun invalidation, immutable completion. Real browser execution is separate.');
const raced=await Promise.all([staticReq(apply),staticReq(apply)]);assert.deepEqual(raced.map(r=>r.status).sort(),[200,400]);
const applied=await raced.find(r=>r.status===200).json();assert.notEqual(applied.revision,test.revision);assert.equal(applied.rollback.files,undefined);assert.equal(applied.rollback.changeId,change.id);
assert.equal((await staticReq(apply)).status,400);
let staticState=await (await req(null,'static-owner')).json();assert.equal(staticState.changes[0].status,'applied');assert.equal(staticState.projects[0].rollback.files,undefined);
assert.equal((await req({action:'review',id:change.id,status:'rejected'},'static-owner')).status,400);
const newContext=await (await req({action:'context',projectId:test.id,task:'theme background'},'static-owner')).json();assert.equal(newContext.revision,applied.revision);assert.ok(newContext.source.some(f=>f.path==='theme.css'&&f.content===cream));assert.equal(newContext.recentChanges[0].kind,'apply');
const active=await (await staticReq({action:'current',projectId:test.id})).json();assert.deepEqual(active.files,prev.files);
await req({action:'decision',projectId:test.id,text:'Keep all profiles and chat behavior.'},'static-owner');
assert.equal((await staticReq({action:'undo',projectId:test.id,base:test.revision})).status,400);
assert.equal((await staticReq({action:'undo',projectId:test.id,base:applied.revision},'another-owner')).status,400);
const restored=await (await staticReq({action:'undo',projectId:test.id,base:applied.revision})).json();assert.deepEqual(restored.files,staticFiles);assert.notEqual(restored.revision,test.revision);assert.notEqual(restored.revision,applied.revision);assert.equal(restored.decisions.length,1);assert.equal(restored.rollback,undefined);
assert.equal((await staticReq({action:'undo',projectId:test.id,base:restored.revision})).status,400);
staticState=await (await req(null,'static-owner')).json();assert.equal(staticState.changes[0].status,'undone');
const rejected=await (await req({action:'propose',projectId:test.id,base:restored.revision,title:'Rejected',files:[{path:'theme.css',content:cream}]},'static-owner')).json();await req({action:'review',id:rejected.id,status:'rejected'},'static-owner');assert.equal((await staticReq({action:'preview',id:rejected.id})).status,400);
console.log('Static flow passed: actual Mylo source, exact-preview hash, same-origin gate, owner isolation, concurrent apply, source continuity, one-step undo, preserved decisions, stale revision and rejected proposal gates.');
console.log('Mylo import passed: real source accepted, persisted and retrieved, static framework recognized, owner isolation enforced.');

let demoCall=await req({jsonrpc:'2.0',id:20,method:'tools/call',params:{name:'create_test_website',arguments:{}}},'','/mcp');assert.equal(demoCall.status,401);
demoCall=await req({jsonrpc:'2.0',id:21,method:'tools/call',params:{name:'create_test_website',arguments:{}}},'mcp-tester','/mcp');const demoResult=await demoCall.json();const demoCreated=JSON.parse(demoResult.result.content[0].text);assert.equal(demoCreated.demo,true);assert.equal((await (await req(null,'mcp-tester')).json()).projects[0].id,demoCreated.id);

let r=await req({action:'example'});assert.equal(r.status,200);const p=await r.json();assert.ok(p.id);
await req({action:'decision',projectId:p.id,text:'Keep our forest green brand.'});let state=await (await req()).json();assert.equal(state.projects[0].decisions.length,3);
assert.equal((await (await req(null,'another-user')).json()).projects.length,0);assert.equal((await req({action:'context',projectId:p.id,task:'services'},'another-user')).status,400);
assert.equal((await req({action:'propose',projectId:p.id,base:'stale',title:'wrong',files:[{path:'app/page.tsx',content:'x'}]})).status,400);
r=await req({jsonrpc:'2.0',id:1,method:'tools/list'},'','/mcp');assert.equal((await r.json()).result.tools.length,8);
r=await req({jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'get_website_context',arguments:{projectId:p.id,task:'services'}}},'test-owner','/mcp');assert.ok((await r.json()).result.content[0].text.includes('forest green'));
r=await req({action:'propose',projectId:p.id,base:p.revision,title:'Add page',files:[{path:'app/new/page.tsx',content:'export default function Page(){return <h1>Hello</h1>}'}]});const c=await r.json();assert.equal(c.status,'pending');
assert.equal((await req({action:'review',id:c.id,status:'approved'})).status,200);assert.equal((await req({action:'review',id:c.id,status:'rejected'})).status,400);
state=await (await req()).json();assert.equal(state.changes[0].status,'approved');assert.equal(state.projects[0].revision,p.revision);assert.equal(state.projects[0].files.length,p.files.length);
assert.equal((await mf.dispatchFetch('https://sitekeeper.test/api/workspace',{method:'POST',headers:{'oai-authenticated-user-id':'test-owner',origin:'https://evil.example'},body:JSON.stringify({action:'example'})})).status,403);
// The runner transport is exercised with fixtures, not a live Vercel sandbox.
async function runner(body,key='test-runner-key-only'){return mf.dispatchFetch('https://sitekeeper.test/api/runner',{method:'POST',headers:{authorization:'Bearer '+key},body:JSON.stringify(body)})}
assert.equal((await runner({action:'claim'},'bad')).status,401);
r=await req({action:'queue',id:c.id},'test-owner','/api/builds');assert.equal(r.status,200);const run=await r.json();
assert.equal((await req({action:'queue',id:c.id},'another-user','/api/builds')).status,400);
assert.equal((await req({action:'approve',id:run.id},'test-owner','/api/builds')).status,400);
const duplicate=await (await req({action:'queue',id:c.id},'test-owner','/api/builds')).json();assert.equal(duplicate.id,run.id);
const claimed=await (await runner({action:'claim'})).json();assert.equal(claimed.job.id,run.id);assert.equal((await (await runner({action:'claim'})).json()).job,null);
const finish={action:'complete',id:run.id,lease:claimed.job.lease,sourceHash:run.sourceHash,status:'ready',previewUrl:'https://test-preview.vercel.run',expiresAt:new Date(Date.now()+300000).toISOString(),checks:[{name:'Production build',status:'pass',detail:'Test fixture'}]};
assert.equal((await runner({...finish,sourceHash:'wrong'})).status,400);
assert.equal((await runner({...finish,previewUrl:'https://evil.example'})).status,400);
assert.equal((await runner(finish)).status,200);
assert.equal((await runner(finish)).status,400);
assert.equal((await req({action:'approve',id:run.id},'test-owner','/api/builds')).status,200);
const saved=await db.prepare('SELECT data FROM build_runs WHERE id=?').bind(run.id).first();const expired=JSON.parse(saved.data);expired.expiresAt=new Date(0).toISOString();await db.prepare('UPDATE build_runs SET data=? WHERE id=?').bind(JSON.stringify(expired),run.id).run();
assert.equal((await req({action:'approve',id:run.id},'test-owner','/api/builds')).status,400);
const next=await (await req({action:'queue',id:c.id},'test-owner','/api/builds')).json();const lease2=await (await runner({action:'claim'})).json();assert.equal((await req({action:'cancel',id:next.id},'test-owner','/api/builds')).status,200);assert.equal((await runner({...finish,id:next.id,lease:lease2.job.lease})).status,400);
console.log('Build queue tests passed: authentication, owner isolation, idempotent queueing, exclusive claim, source hash, URL validation, one-time completion, expiry, exact-build approval, cancellation.');
console.log('API integration passed: D1 persistence, owner isolation, stale proposal rejection, MCP retrieval/discovery, one-time review, unchanged source after approval, CSRF origin rejection.');
}finally{await mf.dispose()}
