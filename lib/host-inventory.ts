export type HostIdentity = { machineIdHash?: string; systemUuid?: string };
export type HostInterface = { name: string; mac: string; addresses: string[]; up: boolean };
export type HostInventory = {
  osName?: string; osVersion?: string; kernelVersion?: string;
  identity?: HostIdentity; interfaces?: HostInterface[];
};
const text = (value: unknown, max = 256) => typeof value === "string" ? value.slice(0, max) : "";
const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
export function normalizeHostInventory(input: unknown): HostInventory {
  const h = object(input), id = object(h.identity), identity: HostIdentity = {};
  if (typeof id.machineIdHash === "string" && /^[a-f0-9]{64}$/.test(id.machineIdHash)) identity.machineIdHash = id.machineIdHash;
  if (typeof id.systemUuid === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id.systemUuid) && !/^(0|-|f)+$/i.test(id.systemUuid)) identity.systemUuid = id.systemUuid.toLowerCase();
  const interfaces: HostInterface[] = [];
  for (const raw of Array.isArray(h.interfaces) ? h.interfaces.slice(0, 64) : []) {
    const row = object(raw), name = text(row.name, 80);
    if (!name) continue;
    const mac = text(row.mac, 32).toLowerCase();
    const addresses = [...new Set((Array.isArray(row.addresses) ? row.addresses : []).filter((v): v is string => typeof v === "string" && v.length <= 64 && /^[0-9a-f:.]+$/i.test(v)).slice(0, 32))];
    interfaces.push({ name, mac: /^(?:[a-f0-9]{2}:){5}[a-f0-9]{2}$/.test(mac) ? mac : "", addresses, up: row.up === true });
  }
  return { osName: text(h.osName), osVersion: text(h.osVersion), kernelVersion: text(h.kernelVersion), ...(Object.keys(identity).length ? { identity } : {}), ...(interfaces.length ? { interfaces } : {}) };
}
