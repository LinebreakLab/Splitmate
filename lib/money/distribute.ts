/**
 * distributeByWeights — split an integer cent amount across weighted buckets so
 * that the parts sum EXACTLY to the amount, with no cent lost or invented.
 *
 * Method: largest remainder (a.k.a. Hamilton's method).
 *   1. Give each bucket floor(amount * weight / totalWeight).
 *   2. There are at most (n - 1) leftover cents; hand them out one at a time to
 *      the buckets with the largest fractional remainder.
 *   3. Ties in remainder are broken by input order (index ascending), which the
 *      caller sets to participant creation order. This makes the result fully
 *      deterministic: the same inputs always produce the same allocation.
 *
 * All arithmetic is done with BigInt, so there is no floating-point error even
 * for fractional weights (e.g. 0.5) or large amounts.
 *
 * Weights may have up to 4 decimal places (matching the DB column precision);
 * they are scaled by 10,000 to integers before the exact division.
 */
const WEIGHT_SCALE = 10_000;

export function distributeByWeights(amountCents: number, weights: number[]): number[] {
  if (!Number.isInteger(amountCents)) {
    throw new Error('distributeByWeights: amountCents must be an integer');
  }
  if (amountCents < 0) {
    throw new Error('distributeByWeights: amountCents must be >= 0');
  }
  const n = weights.length;
  if (n === 0) throw new Error('distributeByWeights: at least one weight required');

  const scaled = weights.map((w) => BigInt(Math.round(w * WEIGHT_SCALE)));
  if (scaled.some((w) => w < 0n)) {
    throw new Error('distributeByWeights: weights must be >= 0');
  }
  const total = scaled.reduce((a, b) => a + b, 0n);
  if (total === 0n) {
    throw new Error('distributeByWeights: total weight must be > 0');
  }

  const amount = BigInt(amountCents);
  const floors: bigint[] = new Array(n);
  const remainders: bigint[] = new Array(n);
  let allocated = 0n;

  for (let i = 0; i < n; i++) {
    const product = amount * scaled[i];
    floors[i] = product / total; // BigInt division truncates toward zero; operands are >= 0 so this is floor
    remainders[i] = product % total;
    allocated += floors[i];
  }

  // Leftover cents to distribute: guaranteed to be an integer in [0, n).
  const leftover = Number(amount - allocated);

  // Order indices by remainder descending, breaking ties by original index ascending.
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => {
    if (remainders[a] > remainders[b]) return -1;
    if (remainders[a] < remainders[b]) return 1;
    return a - b;
  });

  for (let k = 0; k < leftover; k++) {
    floors[order[k]] += 1n;
  }

  return floors.map((v) => Number(v));
}
