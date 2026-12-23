// Removes from this phone the sales that were deleted by hand in Firestore. Checked every 12 hours.
import { dropSales, getMeta, setMeta, syncedSaleIds } from './db';
import { call, spacePath, spacesToPull } from './sync';

export async function prune(headers: Record<string, string>) {
  for (const space of spacesToPull()) {
    if (space === 'cat') continue;
    const key = `prunedAt:${space}`;
    if (Date.now() - Number(getMeta(key) ?? 0) < 12 * 3600000) continue;
    const local = syncedSaleIds(space); // read first: a sale sent while we are asking must not be dropped
    const { parent, cid } = spacePath(space);
    const r = await call(`${parent}:runQuery`, {
      method: 'POST', headers,
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: cid }], select: { fields: [{ fieldPath: '__name__' }] } } }),
    });
    const cloud = new Set((r as any[]).filter((x) => x.document).map((x) => x.document.name.split('/').pop()));
    if (!cloud.size) continue; // an empty answer is never a reason to delete
    dropSales(space, local.filter((id) => !cloud.has(`sales__${id}`)));
    setMeta(key, String(Date.now()));
  }
}
