'use client';
import {useEffect,useState} from 'react';
import type {SourceFile} from '@/lib/engine';
import {previewDocument} from '@/lib/static-preview';
export default function StaticPreviewFrame({files,title,mobile=false,onReady}:{files:SourceFile[];title:string;mobile?:boolean;onReady?:()=>void}){
 const [doc,setDoc]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let live=true;setDoc('');setError('');previewDocument(files).then(s=>{if(live)setDoc(s)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[files]);
 return <div className={'static-frame-wrap '+(mobile?'mobile':'')}>
 {error?<p className="notice warning" role="alert">{error}</p>:doc?<iframe title={title} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={doc} onLoad={onReady}/>:<p className="muted">Preparing isolated preview…</p>}
 </div>;
}
