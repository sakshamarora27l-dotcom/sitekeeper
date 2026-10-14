import {identity} from '@/lib/store';
import {staticAction} from '@/lib/static-site';
export async function POST(req:Request){try{
 const owner=identity(req);if(req.headers.get('origin')!==new URL(req.url).origin)return Response.json({error:'Open Sitekeeper to review and apply this change.'},{status:403});
 const raw=await req.text();if(raw.length>16000)throw new Error('Request too large.');
 return Response.json(await staticAction(owner,JSON.parse(raw)),{headers:{'Cache-Control':'no-store'}});
}catch(e){return Response.json({error:(e as Error).message},{status:req.headers.has('oai-authenticated-user-id')?400:401})}}
