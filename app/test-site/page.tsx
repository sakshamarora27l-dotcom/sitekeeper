'use client';
import {useEffect,useState} from 'react';
import type {Project} from '@/lib/engine';
import StaticPreviewFrame from '../static-preview-frame';
import {staticApi} from '../static-panel';
export default function TestSite(){const [p,setP]=useState<Project|null>(null),[error,setError]=useState(''),[mobile,setMobile]=useState(false);
 useEffect(()=>{const id=new URLSearchParams(location.search).get('project');if(!id){setError('Choose a website from your Sitekeeper workspace.');return}staticApi({action:'current',projectId:id}).then(setP).catch(e=>setError(e.message))},[]);
 return <main className="test-site-page"><header className="preview-toolbar"><div><a className="text-link" href="/">Back to Sitekeeper</a><h1>{p?.name||'Your test site'}</h1><p className="small muted">Current saved version · {p?.revision.slice(0,8)} · isolated preview</p></div><button className="button" onClick={()=>setMobile(!mobile)}>{mobile?'Desktop view':'Mobile view'}</button></header>{error&&<p role="alert" className="notice warning">{error}</p>}{p&&<StaticPreviewFrame files={p.files} title={p.name+' saved test site'} mobile={mobile}/>}<p className="small muted">External fonts, network access and persistent chat storage are disabled. This test copy is separate from your original live website.</p></main>;
}
