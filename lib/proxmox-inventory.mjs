import {randomUUID} from 'node:crypto';
import {request as httpsRequest} from 'node:https';
import {isIP} from 'node:net';
import {readFileSync,statSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {validateAuthority} from './inventory-loop.mjs';

export function sourceConfig(input){
 const url=new URL(input?.baseUrl);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('INVALID_PVE_ORIGIN');
 if(input.provider!=='proxmox'||input.confirmFullClusterScope!==true||typeof input.sourceId!=='string'||!/^[a-zA-Z0-9._:-]{1,100}$/.test(input.sourceId)||typeof input.tokenFile!=='string'||!input.tokenFile.startsWith('/'))throw Error('INVALID_SOURCE_CONFIG');
 return {...input,baseUrl:url.origin};
}
function bytes(value){
 const m=String(value).match(/^([0-9]+(?:\.[0-9]+)?)([KMGT]?)$/i);
 if(!m)return null;const n=Number(m[1])*1024**(m[2]?('KMGT'.indexOf(m[2].toUpperCase())+1):0);
 return Number.isSafeInteger(n)&&n>0?n:null;
}
export function vmRecord(row,config){
 if(!['qemu','lxc'].includes(row.type)||!Number.isSafeInteger(row.vmid)||!row.node||!row.name)throw Error('INVALID_VM_RECORD');
 const macs=[],ips=[],disks=[];
 for(const [key,value] of Object.entries(config)){
  if(/^net\d+$/.test(key)&&typeof value==='string'){
   for(const match of value.matchAll(/(?:^|,)(?:virtio|e1000e?|rtl8139|vmxnet3|ne2k_pci|i82551|i82557b|i82559er|pcnet|hwaddr)=([0-9a-f:]{17})(?=,|$)/gi))macs.push(match[1].toLowerCase());
  }
  if(/^(net|ipconfig)\d+$/.test(key)&&typeof value==='string'){
   for(const match of value.matchAll(/(?:^|,)ip6?=([^,]+)/g)){const ip=match[1].split('/')[0];if(isIP(ip))ips.push(ip);}
  }
  if(/^(scsi|sata|ide|virtio|mp)\d+$|^rootfs$/.test(key)&&typeof value==='string'&&!/(?:^|,)media=cdrom(?:,|$)|cloudinit/i.test(value)){
   const size=value.match(/(?:^|,)size=([^,]+)/)?.[1];disks.push({device:key,allocatedBytes:size?bytes(size):null});
  }
 }
 const uuid=typeof config.smbios1==='string'?config.smbios1.match(/(?:^|,)uuid=([a-f0-9-]{36})(?:,|$)/i)?.[1]:'';
 return {kind:row.type,vmid:row.vmid,name:row.name,node:row.node,state:row.status||'unknown',systemUuid:uuid||'',macAddresses:[...new Set(macs)],ipAddresses:[...new Set(ips)],cpuAllocated:row.maxcpu||null,memoryAllocatedBytes:row.maxmem||null,disks};
}
export async function collectProxmox(config,get,{now=Date.now}={}){
 config=sourceConfig(config);
 const permissions=await get('/access/permissions?path=%2F');
 const root=permissions?.['/'];
 if(!root||!root['VM.Audit']||!root['Sys.Audit'])throw Error('FULL_SCOPE_NOT_PROVEN');
 const resources=await get('/cluster/resources?type=vm');
 if(!Array.isArray(resources)||resources.length>2000)throw Error('INVALID_VM_LIST');
 const candidates=resources.filter(v=>['qemu','lxc'].includes(v.type)&&v.template!==1);
 const vms=[],seen=new Set();
 // Sequential GETs intentionally avoid stressing a small virtualization host.
 // One failed config read prevents publication of a misleading complete list.
 for(const row of candidates){
  if(!/^[a-zA-Z0-9_.-]+$/.test(row.node)||!Number.isSafeInteger(row.vmid))throw Error('INVALID_VM_RECORD');
  const key=row.type+':'+row.vmid;if(seen.has(key))throw Error('DUPLICATE_VM');seen.add(key);
  const detail=await get(`/nodes/${encodeURIComponent(row.node)}/${row.type}/${row.vmid}/config${row.type==='qemu'?'?current=1':''}`);
  if(!detail||typeof detail!=='object')throw Error('MISSING_VM_CONFIG');vms.push(vmRecord(row,detail));
 }
 if(Array.isArray(config.expectedVmIds)&&config.expectedVmIds.some(id=>!seen.has(String(id))))throw Error('EXPECTED_VM_MISSING');
 const result={schemaVersion:1,sourceId:config.sourceId,generatedAt:new Date(now()).toISOString(),complete:true,vms};
 validateAuthority(result,now());return result;
}
export function secureGetter(config){
 const file=statSync(config.tokenFile);if(!file.isFile()||file.size>4096||(file.mode&0o077)!==0)throw Error('TOKEN_FILE_NOT_PRIVATE');
 const token=readFileSync(config.tokenFile,'utf8').trim();
 if(!/^[^\s=]+@[^\s=!]+![^\s=]+=[A-Za-z0-9_-]+$/.test(token))throw Error('INVALID_PVE_TOKEN');
 const ca=config.caFile?readFileSync(config.caFile):undefined,deadline=Date.now()+45000;
 return path=>new Promise((resolve,reject)=>{
  const remaining=deadline-Date.now();if(remaining<=0){reject(Error('PVE_COLLECTION_DEADLINE'));return;}
  const req=httpsRequest(new URL('/api2/json'+path,config.baseUrl),{method:'GET',ca,rejectUnauthorized:true,headers:{Authorization:'PVEAPIToken='+token,Accept:'application/json'}},res=>{
   if(res.statusCode!==200){res.resume();reject(Error('PVE_HTTP_'+res.statusCode));return;}
   let size=0;const chunks=[];
   res.on('data',chunk=>{size+=chunk.length;if(size>2000000){res.destroy();reject(Error('PVE_RESPONSE_TOO_LARGE'));return;}chunks.push(chunk);});
   res.on('error',()=>reject(Error('PVE_RESPONSE_FAILED')));
   res.on('end',()=>{try{const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!Object.prototype.hasOwnProperty.call(body,'data'))throw Error();resolve(body.data);}catch{reject(Error('PVE_INVALID_JSON'));}});
  });
  const timer=setTimeout(()=>req.destroy(Error('PVE_COLLECTION_DEADLINE')),remaining);
  req.on('close',()=>clearTimeout(timer));
  req.setTimeout(Math.min(8000,remaining),()=>req.destroy(Error('PVE_TIMEOUT')));
  req.on('error',()=>reject(Error('PVE_CONNECTION_FAILED')));req.end();
 });
}
export async function refreshProxmox(configFile){
 const config=sourceConfig(JSON.parse(readFileSync(configFile,'utf8'))),result=await collectProxmox(config,secureGetter(config));
 const directory=dirname(configFile),temporary=join(directory,'inventory-authority.json.tmp-'+randomUUID()),target=join(directory,'inventory-authority.json');
 try{writeFileSync(temporary,JSON.stringify(result),{mode:0o600,flag:'wx'});renameSync(temporary,target);}
 finally{try{unlinkSync(temporary);}catch(error){if(error.code!=='ENOENT')throw error;}}
 return {sourceId:result.sourceId,generatedAt:result.generatedAt,vmCount:result.vms.length};
}
