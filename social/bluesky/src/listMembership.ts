export type WantedMember = { handle: string; did: string };
export type PresentMember = { did: string; rkey: string };

export function membersToAdd(
  wanted: readonly WantedMember[],
  present: readonly PresentMember[],
): WantedMember[] {
  const held = new Set(present.map((member) => member.did));
  return wanted.filter((member) => !held.has(member.did));
}

export function membersToRemove(
  wanted: readonly WantedMember[],
  present: readonly PresentMember[],
): PresentMember[] {
  const curated = new Set(wanted.map((member) => member.did));
  return present.filter((member) => !curated.has(member.did));
}
