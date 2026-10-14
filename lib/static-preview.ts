import type {SourceFile} from './engine';

export const PREVIEW_CSP="default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
const portraits=['aditi','rohan','meera','arjun','tanya','karan','ishita','dev','kabir','ananya','sana','riya','simran','naina'];
const assetCache=new Map<string,Promise<string>>();
function base64(bytes:Uint8Array){let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(out);}
async function asset(id:string){if(!assetCache.has(id))assetCache.set(id,(async()=>{const r=await fetch('/mylo-test/profiles/'+id+'.jpg');if(!r.ok||!r.headers.get('content-type')?.includes('image/jpeg'))throw new Error('A Mylo portrait could not be loaded. Refresh and try again.');return 'data:image/jpeg;base64,'+base64(new Uint8Array(await r.arrayBuffer()));})().catch(e=>{assetCache.delete(id);throw e}));return assetCache.get(id)!;}

// Source remains in an inert template until serialized into an opaque-origin iframe.
// No user-supplied URL is fetched by the authenticated parent.
export async function previewDocument(files:SourceFile[],bootstrap?:string){
 const index=files.find(f=>f.path==='index.html');if(!index)throw new Error('The snapshot needs index.html.');
 const source=files.map(f=>f.content).join('\n');const assets=await Promise.all(portraits.filter(id=>source.includes('profiles/'+id+'.jpg')).map(async id=>[id,await asset(id)] as const));
 function images(s:string){for(const [id,data] of assets)s=s.replaceAll('profiles/'+id+'.jpg',data);return s;}
 const template=document.createElement('template');template.innerHTML=images(index.content);
 const root=template.content;
 root.querySelectorAll('base,iframe,object,embed,meta[http-equiv]').forEach(n=>n.remove());
 const getFile=(url:string)=>{if(/^[a-z][a-z\d+.-]*:|^\/\//i.test(url))throw new Error('External scripts and styles are disabled in this preview.');const path=url.replace(/^\.\//,'').replace(/^\//,'').split(/[?#]/)[0];const f=files.find(f=>f.path===path);if(!f)throw new Error('Missing preview dependency: '+path);return images(f.content);};
 for(const link of root.querySelectorAll('link')){
  const href=link.getAttribute('href')||'';
  if(link.getAttribute('rel')==='stylesheet'&&!/^(https?:)?\/\//i.test(href)){
   const style=document.createElement('style');style.textContent=getFile(href);link.replaceWith(style);
  }else link.remove();
 }
 for(const script of root.querySelectorAll('script')){
  if(script.type==='module')throw new Error('Module scripts need the build runner; this preview supports classic scripts.');
  const src=script.getAttribute('src');const code=src?getFile(src):script.textContent||'';
  const safe=document.createElement('script');safe.src='data:text/javascript;base64,'+base64(new TextEncoder().encode(code));script.replaceWith(safe);
 }
 const lang=index.content.match(/<html[^>]*\blang=["']([a-zA-Z-]+)["']/)?.[1]||'en';
 return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+PREVIEW_CSP+'"><meta name="viewport" content="width=device-width, initial-scale=1">'+(bootstrap?'<script src="data:text/javascript;base64,'+base64(new TextEncoder().encode(bootstrap))+'"></script>':'')+'</head><body>'+template.innerHTML+'</body></html>';
}
