// Render the actual production command for a disposable Windows installation test.
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ReleaseSyncService,normalizeRelease} from '../../lib/release-sync.mjs';
if(process.argv.length!==3)throw Error('Output path required');
const response=await fetch('https://api.github.com/repos/Leexxin/server-monitor-agent/releases/tags/windows-v0.3.1-rc.1',{headers:{'User-Agent':'sma-command-ci'}});
if(!response.ok)throw Error('Published Windows metadata unavailable');
const release=normalizeRelease(await response.json());
const asset=release.assets.find(a=>a.name==='sma_0.3.1-rc.1_windows_amd64.msi');
if(asset?.digest!=='15f08cf92e1b222a310f2ae680955f6148043fcd23ea96813214235efce3e54d')throw Error('Published MSI changed');
const directory=mkdtempSync(join(tmpdir(),'sma-render-command-'));
try{
 const service=new ReleaseSyncService(directory,{secret:'isolated-command-fixture'});
 service.state.share='fixture';service.release=async()=>({...release,assets:[asset]});
 service.downloadUrl=()=>asset.url;service.request=async()=>({body:Buffer.from('')});
 const result=await service.commands(release.tag,'windows');
 const command=result.documents[0].groups[0].command;
 writeFileSync(process.argv[2],command+'\n');
 console.log('Rendered production command for immutable Windows 0.3.1 MSI.');
}finally{rmSync(directory,{recursive:true,force:true});}
