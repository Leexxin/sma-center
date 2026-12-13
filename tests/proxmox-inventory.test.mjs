import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sourceConfig,vmRecord,collectProxmox,secureGetter,refreshProxmox} from '../lib/proxmox-inventory.mjs';
const config={provider:'proxmox',sourceId:'pve:test',baseUrl:'https://pve.example:8006',tokenFile:'/data/pve.token',confirmFullClusterScope:true};
const permissions={'/':{'VM.Audit':1,'Sys.Audit':1}};
const rows=[{type:'qemu',vmid:100,node:'pve',name:'app',status:'running',maxcpu:4,maxmem:4294967296},{type:'lxc',vmid:101,node:'pve',name:'ct',status:'stopped',maxcpu:2,maxmem:1073741824},{type:'qemu',vmid:999,node:'pve',name:'template',template:1}];
const details={100:{net0:'virtio=BC:24:11:00:00:01,bridge=vmbr0',ipconfig0:'ip=192.0.2.10/24',scsi0:'local:vm-100-disk-0,size=64G',ide2:'local:cloudinit,media=cdrom',smbios1:'uuid=12345678-1234-1234-1234-123456789abc'},101:{net0:'name=eth0,hwaddr=BC:24:11:00:00:02,ip=dhcp',rootfs:'local:vm-101-disk-0,size=8G'}};
const api=async path=>path.startsWith('/access/')?permissions:path.startsWith('/cluster/')?rows:details[Number(path.split('/').at(-2))];
test('source config requires HTTPS and explicit full-cluster scope',()=>{assert.equal(sourceConfig(config).baseUrl,'https://pve.example:8006');for(const patch of [{baseUrl:'http://pve.example'},{baseUrl:'https://user:pass@pve.example/'},{confirmFullClusterScope:false}])assert.throws(()=>sourceConfig({...config,...patch}));});
test('QEMU and LXC normalize MAC, capacity, static IP and UUID without adding guest measurements',async()=>{const out=await collectProxmox(config,api);assert.equal(out.vms.length,2);assert.equal(out.complete,true);assert.equal(out.vms[0].macAddresses[0],'bc:24:11:00:00:01');assert.equal(out.vms[0].disks.length,1);assert.equal(out.vms[0].disks[0].allocatedBytes,64*1073741824);assert.deepEqual(out.vms[0].ipAddresses,['192.0.2.10']);assert.equal(out.vms[1].state,'stopped');assert.equal(out.vms[1].disks[0].allocatedBytes,8*1073741824);assert.equal(out.vms[0].memoryTotalBytes,undefined);});
test('missing global audit permissions cannot publish a complete list',async()=>{await assert.rejects(collectProxmox(config,async path=>path.startsWith('/access/')?{'/':{'VM.Audit':1}}:api(path)),/FULL_SCOPE/);});
test('any failed VM config read or missing expected VM prevents publication',async()=>{await assert.rejects(collectProxmox(config,async path=>path.includes('/101/')?Promise.reject(Error('unavailable')):api(path)),/unavailable/);await assert.rejects(collectProxmox({...config,expectedVmIds:['qemu:500']},api),/EXPECTED_VM/);});
test('duplicate VM IDs and path injection are rejected',async()=>{await assert.rejects(collectProxmox(config,async path=>path.startsWith('/cluster/')?[rows[0],rows[0]]:api(path)),/DUPLICATE_VM/);await assert.rejects(collectProxmox(config,async path=>path.startsWith('/cluster/')?[{...rows[0],node:'../other'}]:api(path)),/INVALID_VM/);});
test('unknown disk sizes remain unknown rather than zero',()=>{const result=vmRecord(rows[0],{scsi0:'local:disk,size=not-a-size'});assert.equal(result.disks[0].allocatedBytes,null);});
test('private token files required and failed refresh leaves last good manifest intact',async()=>{const dir=mkdtempSync(join(tmpdir(),'pve-inventory-test-')),tokenFile=join(dir,'token');writeFileSync(tokenFile,'invalid',{mode:0o644});assert.throws(()=>secureGetter({...config,tokenFile}),/NOT_PRIVATE/);chmodSync(tokenFile,0o600);assert.throws(()=>secureGetter({...config,tokenFile}),/INVALID_PVE_TOKEN/);const path=join(dir,'inventory-source.json'),last=join(dir,'inventory-authority.json');writeFileSync(last,'last-good');writeFileSync(path,JSON.stringify({...config,tokenFile}));await assert.rejects(refreshProxmox(path));assert.equal(readFileSync(last,'utf8'),'last-good');});

test('QEMU reads current configuration and reports active allocation separately from pending settings',async()=>{
 const seen=[];
 const out=await collectProxmox(config,async path=>{seen.push(path);return api(path);});
 assert.ok(seen.includes('/nodes/pve/qemu/100/config?current=1'));
 assert.equal(out.vms[0].memoryAllocatedBytes,rows[0].maxmem);
});
