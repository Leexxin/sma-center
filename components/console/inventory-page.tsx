"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConsoleShell from "./shell";
import { consoleRequest } from "./resource-manager";
import type { ConsoleContext } from "@/lib/console-context";
type Row={resourceId:string;name:string;agentUrl:string;binding?:null|{sourceId:string;assetId:string;basis:string;lastVerifiedAt:number};observation:null|{hostname:string;os:string;osName:string;osVersion:string;architecture:string;agentVersion:string|null;logicalCpuCount:number|null;memoryTotalBytes:number|null;observedAt:number;collectionMode:string};asset:null|{vmid:string;name:string;node:string;state:string;cpuAllocated:number|null;memoryAllocatedBytes:number|null};bindingBasis:string;issues:string[]};
type Data={run:null|{completedAt:number;scanned:number;plannedRepairs:number;authority:null|{sourceId:string;generatedAt:number};rows:Row[];unmanagedAssets:Array<{id:string;name:string;node:string}>};changes:Array<{kind:string;created_at:number}>};
const labels:Record<string,string>={binding_identity_mismatch:"已绑定资产的系统身份发生变化",agent_stale:"采样过期或未接通",duplicate_machine_identity:"多台主机共用系统身份",ambiguous_asset:"匹配到多个虚拟机",asset_missing_from_authority:"平台完整清单中已缺失",unbound_asset:"尚未绑定虚拟机",asset_claimed_by_multiple_resources:"多个资源匹配同一虚拟机",hostname_differs:"系统主机名与虚拟机名不同",cpu_allocation_differs:"vCPU 配置与实测不同",memory_allocation_differs:"分配内存与实测差异较大",authority_unavailable:"平台信息待刷新"};
const bytes=(v:number|null|undefined)=>v==null?"未知":`${(v/1073741824).toFixed(1)} GiB`;
export default function InventoryPage({context}:{context:ConsoleContext}){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState("");
 useEffect(()=>{let active=true;const load=async()=>{try{const value=await consoleRequest<Data>("/api/inventory");if(active){setData(value);setError("");}}catch{if(active)setError("对账信息读取失败，请稍后重试。");}};void load();const timer=setInterval(load,30000);return()=>{active=false;clearInterval(timer);};},[]);
 return <ConsoleShell context={context} current="inventory" breadcrumb="服务器同步"><header className="ui-page-heading"><div><h1>服务器信息同步</h1><p>每分钟核对资源记录、SMA 实测与虚拟机清单，自动修复记录错误并保留变更前值。</p></div></header>
 {error&&<p role="alert" className="ui-warning">{error}</p>}
 <section className="ui-panel"><h2>{data?.run?`${data.run.scanned} 台已纳管服务器`:"等待首轮对账"}</h2><p>{data?.run?`最近对账：${new Date(data.run.completedAt).toLocaleString("zh-CN")} · 本轮记录修复 ${data.run.plannedRepairs} 项`:"后台采样启动后自动生成；关闭页面不影响运行。"}</p>
 {!data?.run?.authority&&<p className="ui-warning">PVE 清单尚未接通或已过期。已保存的 VMID 关联仍保留，平台配置等待刷新。</p>}
 {data?.run?.authority&&<p>虚拟机来源：{data.run.authority.sourceId} · {new Date(data.run.authority.generatedAt).toLocaleString("zh-CN")}</p>}
 <div style={{overflowX:"auto"}}><table className="inventory-table"><thead><tr><th>服务器 / 实际主机名</th><th>系统 / SMA</th><th>虚拟机</th><th>vCPU 分配 / 实测</th><th>内存分配 / 实测</th><th>采样时间</th><th>核对结果</th></tr></thead><tbody>{data?.run?.rows.map(row=><tr key={row.resourceId}><td><Link href={`/servers/${encodeURIComponent(row.resourceId)}`}>{row.name}</Link><br/><small>{row.observation?.hostname||"未知"}</small></td><td>{row.observation?.osName||row.observation?.os||"未知"}<br/><small>{row.observation?.architecture||"未知"} · {row.observation?.agentVersion||"版本未知"} · {row.observation?.collectionMode==="push"?"主动上报":"拉取"}</small></td><td>{row.asset?`VMID ${row.asset.vmid} · ${row.asset.name}`:row.binding?`VMID ${row.binding.assetId.split(":").slice(1).join(":")} · 平台信息待刷新`:"已纳管，待关联 PVE"}{row.asset&&<><br/><small>{row.asset.node} · {row.asset.state}</small></>}</td><td>{row.asset?.cpuAllocated??"未知"} / {row.observation?.logicalCpuCount??"未知"}</td><td>{bytes(row.asset?.memoryAllocatedBytes)} / {bytes(row.observation?.memoryTotalBytes)}</td><td>{row.observation?new Date(row.observation.observedAt).toLocaleString("zh-CN"):"尚无采样"}</td><td>{row.issues.length?row.issues.map(i=>i==="duplicate_machine_identity"&&(row.asset||row.binding)?"克隆镜像标识相同，已按 VMID 区分":labels[i]||i).join("；"):"一致"}</td></tr>)}</tbody></table></div>
 {data?.run?.unmanagedAssets.length? <p className="ui-warning">平台有 {data.run.unmanagedAssets.length} 台尚未关联 SMA 的虚拟机：{data.run.unmanagedAssets.map(v=>`${v.name} (${v.id})`).join("、")}</p>:null}
 <p>PVE 虚拟机名称与系统主机名分别记录。分配容量与来宾可见容量按各自口径显示；待重启生效的设置不计为当前分配。</p></section>
 <section className="ui-panel"><h2>近期自动修复</h2>{data?.changes.length?<ul>{data.changes.map((c,i)=><li key={i}>{new Date(c.created_at).toLocaleString("zh-CN")} · {c.kind==="resource-repair"?"资源地址或采集状态已校正":c.kind}</li>)}</ul>:<p>暂无自动修复记录。</p>}</section>
 </ConsoleShell>;
}
