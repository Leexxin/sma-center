import {refreshProxmox} from '../lib/proxmox-inventory.mjs';
try {
 if(process.argv.length!==3)throw Error('CONFIG_PATH_REQUIRED');
 console.log(JSON.stringify(await refreshProxmox(process.argv[2])));
}catch(error){
 // Never print request headers, token contents, response bodies or configured URLs.
 const code=/^[A-Z0-9_]+$/.test(error?.message||'')?error.message:'INVENTORY_REFRESH_FAILED';
 console.error(JSON.stringify({status:'failed',code}));process.exitCode=1;
}
