import {latestCheck,startCheck,finishCheck,requirePassing} from './static-checks';
import {db,project} from './store';
import {type Project,type Change,type SourceFile,validateFiles,publicProject,changeStatus,supportsStatic} from './engine';

export async function sourceHash(files:SourceFile[]){const canonical=[...files].sort((a,b)=>a.path.localeCompare(b.path));return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical))))].map(n=>n.toString(16).padStart(2,'0')).join('');}
async function proposal(owner:string,id:string){const row=await db().prepare('SELECT data FROM changes WHERE id=? AND owner=?').bind(id,owner).first<{data:string}>();if(!row)throw new Error('Proposal not found.');const c:Change=JSON.parse(row.data);const p=await project(owner,c.projectId);if(!supportsStatic(p))throw new Error('This preview supports plain HTML, CSS and JavaScript sites only.');if(!['pending','approved'].includes(changeStatus(p,c)))throw new Error('This proposal has already been applied, undone or rejected.');if(c.base!==p.revision)throw new Error('The website changed. Ask your AI for a fresh proposal.');const map=new Map(p.files.map(f=>[f.path,f]));for(const f of c.files)map.set(f.path,f);const files=validateFiles([...map.values()]);if(!supportsStatic({files}))throw new Error('This change needs a build runner.');return {p,c,files,changeData:row.data,hash:await sourceHash(files)};}
export async function staticAction(owner:string,b:any){
 if(b.action==='preview'){const v=await proposal(owner,String(b.id));return {project:publicProject(v.p),change:v.c,files:v.files,hash:v.hash,safety:await latestCheck(owner,v.c.id)};}
 if(b.action==='checks-start'){const v=await proposal(owner,String(b.id));const profile=v.p.files.some(f=>f.path==='demo.js'&&f.content.includes('sendDemoMessage'))&&v.p.files.some(f=>f.path==='personalities.js')?'mylo':'static';const run=await startCheck(owner,{projectId:v.p.id,changeId:v.c.id,base:v.p.revision,baseHash:await sourceHash(v.p.files),hash:v.hash,profile});return {run,before:v.p.files,after:v.files};}
 if(b.action==='checks-finish')return finishCheck(owner,String(b.id),b.reports);
 if(b.action==='current'){const p=await project(owner,String(b.projectId));if(!supportsStatic(p))throw new Error('Static preview unavailable for this website.');return publicProject(p);}
 if(b.action==='apply'){
  const {p,c,files,hash,changeData}=await proposal(owner,String(b.id));
  if(b.base!==p.revision||b.hash!==hash||b.reviewed!==true)throw new Error('Review the current preview before applying this version.');
  const receipt=requirePassing(await latestCheck(owner,c.id),b.checkId,p.revision,hash);
  const old=JSON.stringify(p);const revision=crypto.randomUUID();const created=new Date().toISOString();
  const next:Project={...p,files,revision,rollback:{revision:p.revision,files:p.files,changeId:c.id,title:c.title},events:[...(p.events||[]),{id:revision,kind:'apply',changeId:c.id,title:c.title,created}]};
  bound(next);
  // The project, rollback snapshot and receipt commit in one compare-and-swap.
  // The proposal condition makes a concurrent rejection prevent application.
  const r=await db().prepare('UPDATE projects SET data=? WHERE id=? AND owner=? AND data=? AND EXISTS (SELECT 1 FROM changes WHERE id=? AND owner=? AND data=?) AND EXISTS (SELECT 1 FROM static_checks WHERE id=? AND owner=? AND data=? AND rowid=(SELECT MAX(rowid) FROM static_checks WHERE owner=? AND change_id=?))').bind(JSON.stringify(next),p.id,owner,old,c.id,owner,changeData,receipt.id,owner,JSON.stringify(receipt),owner,c.id).run();
  if(!r.meta.changes)throw new Error('The website or proposal changed elsewhere. Reload and review again.');return publicProject(next);
 }
 if(b.action==='undo'){
  const p=await project(owner,String(b.projectId));if(!p.rollback?.files)throw new Error('There is no applied change to undo.');if(b.base!==p.revision)throw new Error('The website changed. Reload before undoing.');
  const old=JSON.stringify(p);const revision=crypto.randomUUID();const backup=p.rollback;
  const next:Project={...p,files:backup.files!,revision,events:[...(p.events||[]),{id:revision,kind:'undo',changeId:backup.changeId,title:'Undid: '+backup.title,created:new Date().toISOString()}]};delete next.rollback;bound(next);
  const r=await db().prepare('UPDATE projects SET data=? WHERE id=? AND owner=? AND data=?').bind(JSON.stringify(next),p.id,owner,old).run();if(!r.meta.changes)throw new Error('The website changed elsewhere. Reload before undoing.');return publicProject(next);
 }
 throw new Error('Unsupported static-site operation.');
}
function bound(p:Project){if((p.events?.length||0)>200)throw new Error('This test workspace has reached its 200-change history limit.');if(new TextEncoder().encode(JSON.stringify(p)).length>1800000)throw new Error('The source and undo snapshot exceed this test workspace’s storage limit.');}
