/** Public surface of the SplitMate money engine. */
export * from './types';
export { distributeByWeights } from './distribute';
export { computeAllocations } from './splits';
export { computeBalances, sumNetCents } from './balances';
export {
  computeOutstanding,
  suggestSettlements,
  suggestSettlementsFromBalances,
  type Outstanding,
} from './settlements';
export {
  formatCents,
  centsToInputString,
  parseDollarsToCents,
  type FormatOptions,
} from './format';
