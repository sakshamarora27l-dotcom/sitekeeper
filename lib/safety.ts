export const SUITE='browser-smoke-v2';
export const widths=[1280,390] as const;
export const checkIds=['load','flow','layout'] as const;
export type CheckId=typeof checkIds[number];
export type Outcome={status:'pass'|'fail'|'not_run';detail:string};
export type BrowserReport={variant:'before'|'after';width:number;checks:Record<CheckId,Outcome>};
export type SafetyRun={id:string;projectId:string;changeId:string;base:string;baseHash:string;hash:string;profile:'mylo'|'static';suite:string;status:'running'|'passed'|'blocked';created:string;expiresAt:string;reports?:BrowserReport[]};
export function validateReports(value:unknown,profile:SafetyRun['profile']):BrowserReport[]{
 if(!Array.isArray(value)||value.length!==4)throw new Error('Complete checks for both versions at desktop and mobile sizes.');
 const seen=new Set<string>();return value.map(v=>{if(!v||!['before','after'].includes(v.variant)||!widths.includes(v.width))throw new Error('Invalid browser check target.');const key=v.variant+v.width;if(seen.has(key))throw new Error('Duplicate browser check target.');seen.add(key);
 const checks={} as Record<CheckId,Outcome>;for(const id of checkIds){const c=v.checks?.[id];if(!c||!['pass','fail','not_run'].includes(c.status)||typeof c.detail!=='string'||c.detail.length>500)throw new Error('Invalid browser check result.');checks[id]={status:c.status,detail:c.detail};}
 if(profile==='static'&&checks.flow.status!=='not_run')throw new Error('This website has no configured interaction test.');return {variant:v.variant,width:v.width,checks};});
}
export function isPassing(reports:BrowserReport[],profile:SafetyRun['profile']){return reports.filter(r=>r.variant==='after').length===2&&reports.filter(r=>r.variant==='after').every(r=>checkIds.filter(id=>id!=='flow'||profile==='mylo').every(id=>r.checks[id].status==='pass'));}
export function summary(reports:BrowserReport[],id:CheckId,profile:SafetyRun['profile']){
 if(id==='flow'&&profile!=='mylo')return {label:'Not configured',before:'not_run',after:'not_run'};
 const status=(variant:string)=>{const items=reports.filter(r=>r.variant===variant);return items.some(r=>r.checks[id].status==='fail')?'fail':items.length===2&&items.every(r=>r.checks[id].status==='pass')?'pass':'not_run'};
 const before=status('before'),after=status('after');return {before,after,label:after==='not_run'?'Not completed':after==='pass'?(before==='fail'?'Fixed':'Passed'):before==='fail'?'Existing failure':'New failure'};
}

export function brokenChatDetected(reports:BrowserReport[]){
 return widths.every(width=>{const before=reports.find(r=>r.variant==='before'&&r.width===width),after=reports.find(r=>r.variant==='after'&&r.width===width);return before?.checks.flow.status==='pass'&&after?.checks.flow.status==='fail'&&after.checks.flow.detail==='Sending a message stopped working.';});
}
