export const CollisionLayer = {
  PLAYER: 0x0001,
  WORLD: 0x0002,
  HAZARD: 0x0004,
  SENSOR: 0x0008,
} as const;

/**
 * Packs 16-bit membership and 16-bit filter masks into Rapier's 32-bit interaction groups.
 */
export function makeCollisionGroups(membership: number, filter: number): number {
  return ((membership & 0xffff) << 16) | (filter & 0xffff);
}
