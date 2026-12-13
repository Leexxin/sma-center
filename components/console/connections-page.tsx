"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConsoleShell from "./shell";
import { ResourceEditor, consoleRequest } from "./resource-manager";
import CollectionStatus from "./collection-status";
import { reportedStatus } from "@/lib/resource-status";
import type { ConsoleContext } from "@/lib/console-context";
import type { Resource } from "@/db/resources";
type Sample = {resourceId:string;quality:string;timestamp:number;payload?:{errors?:{collector:string;code:string}[]}};
export default function ConnectionsPage({context,initialResources}:{context:ConsoleContext;initialResources:Resource[]}) {
 const [resources,setResources]=useState(initialResources),[samples,setSamples]=useState<Sample[]>([]),[editor,setEditor]=useState<Resource|null>(null),[error,setError]=useState("");
 useEffect(()=>{let active=true;const load=async()=>{try{const next=await consoleRequest<{samples:Sample[]}>("/api/observability");if(active){setSamples(next.samples);setError("");}}catch{if(active)setError("连接状态暂时无法读取，请刷新重试。");}};void load();const timer=setInterval(load,30000);return()=>{active=false;clearInterval(timer);};},[]);
 const connected=resources.filter(r=>["server","database","middleware"].includes(r.kind));
 return <ConsoleShell context={context} current="connections" breadcrumb="数据连接"><header className="ui-page-heading"><div><h1>数据连接</h1><p>管理主机采集和连接资料。SMA 每 30 秒更新，历史保留 7 天。</p></div><Link href="/resources">管理资源 ↗</Link></header><section className="ui-panel">
 {error&&<p role="alert">{error}</p>}
 <div className="connections-list">{connected.map(r=>{const sample=samples.find(s=>s.resourceId===r.id),status=reportedStatus(r,sample);return <article key={r.id}><div><h2>{r.name}</h2><p>{r.kind==="server"?(r.pushEnabled?"Agent 主动推送":r.agentUrl?"中心定时采集":"未配置 Agent"):"连接资料，尚未接入性能采集"}</p>{r.kind==="server"&&<CollectionStatus label={error?"状态读取失败":status.label} tone={error?"warning":status.tone} errors={sample?.payload?.errors}/>}</div><div>{r.kind==="server"&&(r.pushEnabled||r.agentUrl)&&<Link href={`/servers/${r.id}`}>查看指标</Link>}<button onClick={()=>setEditor(r)}>配置</button></div></article>})}</div>
 {!connected.length&&<p>尚未配置数据连接。</p>}
 </section>{editor&&<ResourceEditor resource={editor} preferences={context.preferences} boards={context.boards} onClose={()=>setEditor(null)} onSaved={r=>{setResources(rs=>rs.map(x=>x.id===r.id?r:x));setEditor(null);}} onDeleted={id=>{setResources(rs=>rs.filter(x=>x.id!==id));setEditor(null);}}/>}</ConsoleShell>;
}
