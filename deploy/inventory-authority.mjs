import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { validateAuthority } from '../lib/inventory-loop.mjs';
// An owner-controlled manifest, never an arbitrary URL supplied in a web request.
export function loadAuthority(directory,now=Date.now()){
 const path=join(directory,'inventory-authority.json');
 try{
  const stat=statSync(path);
  if(!stat.isFile()||stat.size>2_000_000) return {inventory:null,status:'invalid_inventory'};
  return {inventory:validateAuthority(JSON.parse(readFileSync(path,'utf8')),now),status:'ready'};
 }catch(error){
  return {inventory:null,status:error?.code==='ENOENT'?'not_configured':error?.message==='STALE_INVENTORY'?'stale_inventory':'invalid_inventory'};
 }
}
