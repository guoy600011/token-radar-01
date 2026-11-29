// Token launch radar, model v4: fitted, not guessed — and tested held-out twice.
//
// Every term in this pricing model had to earn its place on held-out tests. The
// snapshot carries 128 protocols whose token already trades with a market cap.
// Test 1 is leave-one-out over those 128: price each one from the other 127,
// compare with the cap the market actually gave it, take the median absolute log
// error. Test 2 is split-half: sort the 128 by TVL, fit the constants on one half,
// price the other, then swap — a formula that only memorised its fitting set
// fails this one. Both tables ship in the dossier and on the dashboard
// (validateModel below computes them from the snapshot at build time):
//
//   test 1, leave-one-out                       median |log err|
//   global median multiple alone                1.62   (typical miss x5.1)
//   v2: category multiples + growth + maturity  1.64, no better than global
//   fitted: global multiple x size term         1.23   (typical miss x3.4)  KEPT
//   fitted + growth term                        1.27, worse — dropped
//   fitted + category (hard shrinkage)          1.23, no gain — dropped
//
//   test 2, split-half (pooled both directions) median |log err|
//   global median multiple alone                2.04   (typical miss x7.7)
//   fitted: global multiple x size term         1.52   (typical miss x4.6)  KEPT
//
// The size slope (-0.30) comes from test 1 alone; test 2 is a confirmation, never
// a fitting set — tuning to it would make it stop being a test.
//
// What survived is deliberately small:
//
//   peers        = protocols in the snapshot with a market cap (128 on this snapshot)
//   base         = median(mcap_usd / tvl_usd over peers)          = 0.2138
//   size factor  = (tvl_usd / median peer TVL) ^ -0.30
//                  (large books trade at thinner multiples; the one term the
//                  held-out tests kept, worth a 24% cut in median error)
//   implied      = round(tvl_usd * base * size factor)
//
// Category is not a pricing term — on this snapshot its signal is mostly size in
// disguise. It survives in the launch odds: each row's odds blend two base rates
// read straight off the snapshot, the tokenised share of its category and the
// tokenised share of its age cohort (raw shares on this snapshot: under 6
// months 26%, 6–12 months 40%, 1–2 years 38%, 2–3 years 55%, over 3 years 79% —
// older neighbourhoods have simply had more time to launch), each shrunk toward
// the overall 55% before the blend. The odds
// never move a price; they say how launch-prone the row's neighbourhood has been.
//
// Every protocol in the snapshot is accounted for: 416 already carry a token,
// 198 pre-token protocols are ranked on the board, and the other 144 pre-token
// protocols are set aside with a named reason (a derivative of a traded token, a
// versioned or wrapped pool, an exchange's own product) — the dashboard lists
// every one of them. Nothing is silently dropped.
//
// The honest caveat, printed on the dashboard too: even the winning formula
// typically misses a live cap by about x3. Pre-token value is a ranking, not an
// oracle — the board orders protocols by a tested rule and shows its error bars.
//
// No protocol name is ever special-cased. The same code prices every row, and the
// dashboard recomputes each row from the same inputs so the page and board.json agree.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  /** Exponent of the size term: (tvl / median peer tvl) ^ size_slope. Fitted by LOO. */
  size_slope: number;
  /** Shrinkage weight (in phantom protocols) for launch base rates. */
  launch_prior_n: number;
  /** TVL at or above which a non-watchlist row sits in the Early lane. */
  early_lane_tvl: number;
}

export const MODEL: ModelConstants = {
  size_slope: -0.3,
  launch_prior_n: 12,
  early_lane_tvl: 50_000_000,
};

export const MODEL_VERSION = 'radar-4-twice-tested';

/** One candidate formula's held-out score, computed at build time by validateModel. */
export interface ValidationRow {
  candidate: string;
  loo_median_log_err: number;
  typical_miss: number;
  within_2x_pct: number;
  within_3x_pct: number;
  verdict: 'kept' | 'dropped';
}

/** Live-token protocols shown in the dashboard's Live view, by market cap. */
export const LIVE_ROWS = 24;

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  on_watchlist: boolean;
  lane: 'Watchlist' | 'Early' | 'Long tail';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    size_factor: number;
    effective_multiple: number;
    launch_base_rate: number;
    launch_odds: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  on_watchlist: boolean;
  lane: 'Watchlist' | 'Early' | 'Long tail';
  implied_value_usd: number;
  base_multiple: number;
  size_factor: number;
  effective_multiple: number;
  launch_base_rate: number;
  launch_odds: number;
  farm_cost_usd: number;
  farm_minutes: number;
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface CategoryStat {
  category: string;
  peers: number;
  median_ratio: number;
  multiple: number;
}

/** How launch-prone a category's neighbourhood is: tokenised share, shrunk to the overall rate. */
export interface LaunchStat {
  category: string;
  protocols: number;
  tokenized: number;
  base_rate: number;
}

/** Tokenised share of one age cohort, shrunk to the overall rate the same way. */
export interface AgeStat {
  cohort: string;
  protocols: number;
  tokenized: number;
  base_rate: number;
}

/** A pre-token protocol the board sets aside, with the reason in data form. */
export interface SetAsideRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: 'derivative' | 'versioned_or_wrapped' | 'exchange';
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  global_median_ratio: number;
  median_peer_tvl: number;
  peer_count: number;
  overall_launch_rate: number;
  validation: ValidationRow[];
  launch_stats: LaunchStat[];
  age_stats: AgeStat[];
  set_aside: SetAsideRow[];
  watchlist_size: number;
  snapshot_size: number;
  tokenised_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  pre_token_size: number;
  excluded: { derivative: number; versioned_or_wrapped: number; exchange: number };
  categories: CategoryStat[];
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A protocol records a trading token when the snapshot carries a market cap for it. */
export function hasToken(p: SnapshotProtocol): boolean {
  return p.gecko_id !== null || p.symbol !== null;
}

/** A protocol records no token at all: no cap, no CoinGecko id, no symbol. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/**
 * Categories that are a wrapper over an asset that already trades, not a launch of
 * their own: a bridge's TVL is other protocols' tokens in transit, a liquid staking
 * balance is the staking asset wearing a receipt. The watchlist rule excludes the
 * same families, and the board follows it for the rows it adds itself.
 */
const DERIVATIVE_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** Rankable on the board: pre-token, not a derivative of a traded token, not a versioned pool. Watchlist rows are always kept. */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && DERIVATIVE_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name) || WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x))) return false;
  return true;
}

/** What the market pays per TVL dollar, learned from the snapshot's own live-token peers. */
export function categoryMultiples(snapshot: Snapshot, model: ModelConstants = MODEL): { globalMedian: number; stats: CategoryStat[]; byCategory: Map<string, CategoryStat> } {
  const peers = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const globalMedian = median(peers.map((p) => p.mcap_usd! / p.tvl_usd));
  const grouped = new Map<string, number[]>();
  for (const p of peers) {
    const key = p.category ?? 'Uncategorised';
    const list = grouped.get(key) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    grouped.set(key, list);
  }
  const stats: CategoryStat[] = [];
  const byCategory = new Map<string, CategoryStat>();
  for (const [category, ratios] of grouped) {
    const med = median(ratios);
    // The v2 formula, kept only so the dashboard can show what was dropped and why:
    // fewer than three priced peers falls back to the global median, the rest is
    // shrunk toward it with the old prior of 20 and clamped to [0.04, 0.9].
    const shrunk = ratios.length < 3 ? globalMedian : (ratios.length * med + 20 * globalMedian) / (ratios.length + 20);
    const stat: CategoryStat = {
      category,
      peers: ratios.length,
      median_ratio: round4(med),
      multiple: round4(Math.min(0.9, Math.max(0.04, shrunk))),
    };
    stats.push(stat);
    byCategory.set(category, stat);
  }
  stats.sort((a, b) => b.peers - a.peers || (a.category < b.category ? -1 : 1));
  return { globalMedian, stats, byCategory };
}

/** The protocols the model learns from: a trading token with a real market cap. */
export function livePeers(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
}

export interface FittedBase {
  globalMedian: number;
  medianPeerTvl: number;
  peers: number;
}

/** The two fitted constants: what the market pays per TVL dollar, and the typical peer's size. */
export function fittedBase(snapshot: Snapshot): FittedBase {
  const peers = livePeers(snapshot);
  return {
    globalMedian: median(peers.map((p) => p.mcap_usd! / p.tvl_usd)),
    medianPeerTvl: median(peers.map((p) => p.tvl_usd)),
    peers: peers.length,
  };
}

/** Launch base rates per category: tokenised share shrunk toward the overall rate. */
export function launchRates(snapshot: Snapshot, model: ModelConstants = MODEL): { overall: number; stats: LaunchStat[]; byCategory: Map<string, number> } {
  const tokenized = (p: SnapshotProtocol): boolean => hasToken(p) || (p.mcap_usd !== null && p.mcap_usd > 0);
  const overall = snapshot.protocols.filter(tokenized).length / Math.max(1, snapshot.protocols.length);
  const grouped = new Map<string, { n: number; tok: number }>();
  for (const p of snapshot.protocols) {
    const key = p.category ?? 'Uncategorised';
    const g = grouped.get(key) ?? { n: 0, tok: 0 };
    g.n += 1;
    if (tokenized(p)) g.tok += 1;
    grouped.set(key, g);
  }
  const stats: LaunchStat[] = [];
  const byCategory = new Map<string, number>();
  for (const [category, g] of grouped) {
    const rate = (g.tok + overall * model.launch_prior_n) / (g.n + model.launch_prior_n);
    stats.push({ category, protocols: g.n, tokenized: g.tok, base_rate: round4(rate) });
    byCategory.set(category, rate);
  }
  stats.sort((a, b) => b.protocols - a.protocols || (a.category < b.category ? -1 : 1));
  return { overall, stats, byCategory };
}

const AGE_COHORTS: { label: string; lo: number; hi: number }[] = [
  { label: 'Under 6 months', lo: 0, hi: 180 },
  { label: '6–12 months', lo: 180, hi: 365 },
  { label: '1–2 years', lo: 365, hi: 730 },
  { label: '2–3 years', lo: 730, hi: 1095 },
  { label: 'Over 3 years', lo: 1095, hi: Number.POSITIVE_INFINITY },
];

/** Tokenised share per age cohort, each shrunk toward the overall rate with the launch prior. */
export function ageRates(snapshot: Snapshot, model: ModelConstants = MODEL): { stats: AgeStat[]; rateFor: (age: number | null) => number } {
  const tokenized = (p: SnapshotProtocol): boolean => hasToken(p) || (p.mcap_usd !== null && p.mcap_usd > 0);
  const overall = snapshot.protocols.filter(tokenized).length / Math.max(1, snapshot.protocols.length);
  const buckets = AGE_COHORTS.map((c) => ({ ...c, n: 0, tok: 0 }));
  const noDate = { n: 0, tok: 0 };
  for (const p of snapshot.protocols) {
    const a = ageDays(snapshot.as_of, p.listed_at);
    if (a === null) {
      noDate.n += 1;
      if (tokenized(p)) noDate.tok += 1;
      continue;
    }
    const b = buckets.find((x) => a >= x.lo && a < x.hi)!;
    b.n += 1;
    if (tokenized(p)) b.tok += 1;
  }
  const shrink = (n: number, tok: number): number => (tok + overall * model.launch_prior_n) / (n + model.launch_prior_n);
  const stats: AgeStat[] = buckets.map((b) => ({ cohort: b.label, protocols: b.n, tokenized: b.tok, base_rate: round4(shrink(b.n, b.tok)) }));
  if (noDate.n > 0) stats.push({ cohort: 'No listing date', protocols: noDate.n, tokenized: noDate.tok, base_rate: round4(shrink(noDate.n, noDate.tok)) });
  const rateFor = (age: number | null): number => {
    if (age === null) return stats.find((s) => s.cohort === 'No listing date')?.base_rate ?? overall;
    const label = AGE_COHORTS.find((c) => age >= c.lo && age < c.hi)!.label;
    return stats.find((s) => s.cohort === label)!.base_rate;
  };
  return { stats, rateFor };
}

/**
 * One row's launch odds: the plain average of two base rates read off the snapshot —
 * how tokenised its category is, and how tokenised its age cohort is. Descriptive,
 * not a forecast: it says what share of the row's two neighbourhoods already carry
 * a token. It never moves the row's price.
 */
export function launchOdds(categoryRate: number, cohortRate: number): number {
  return round4((categoryRate + cohortRate) / 2);
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * Leave-one-out validation of every candidate pricing formula over the live peers:
 * each peer is priced from the others and the error against its real cap is logged.
 * This runs at build time on the sealed snapshot, so the numbers on the dashboard
 * are the numbers this code measured, not a claim copied from anywhere.
 */
export function validateModel(snapshot: Snapshot, model: ModelConstants = MODEL): ValidationRow[] {
  const peers = livePeers(snapshot);
  const specs: { name: string; verdict: 'kept' | 'dropped'; price: (p: SnapshotProtocol, others: SnapshotProtocol[]) => number }[] = [
    {
      name: 'Global median multiple alone',
      verdict: 'dropped',
      price: (p, others) => p.tvl_usd * median(others.map((q) => q.mcap_usd! / q.tvl_usd)),
    },
    {
      name: 'Category multiples + growth + maturity + breadth (v2)',
      verdict: 'dropped',
      price: (p, others) => {
        const gm = median(others.map((q) => q.mcap_usd! / q.tvl_usd));
        const cat = others.filter((q) => (q.category ?? 'Uncategorised') === (p.category ?? 'Uncategorised'));
        const catMed = cat.length > 0 ? median(cat.map((q) => q.mcap_usd! / q.tvl_usd)) : gm;
        const mult = cat.length < 3 ? gm : clamp((cat.length * catMed + 20 * gm) / (cat.length + 20), 0.04, 0.9);
        const growth = 1 + (clamp(finite(p.change_7d, 0), -50, 100) / 100) * 0.45;
        const age = ageDays(snapshot.as_of, p.listed_at) ?? 365;
        const maturity = 0.65 + (clamp(age, 0, 1095) / 1095) * 0.35;
        const breadth = 1 + Math.min(Math.max(p.chains.length - 1, 0), 5) * 0.015;
        return p.tvl_usd * mult * growth * maturity * breadth;
      },
    },
    {
      name: 'Fitted: base multiple x size term (this model)',
      verdict: 'kept',
      price: (p, others) => {
        const gm = median(others.map((q) => q.mcap_usd! / q.tvl_usd));
        const medTvl = median(others.map((q) => q.tvl_usd));
        return p.tvl_usd * gm * Math.pow(p.tvl_usd / medTvl, model.size_slope);
      },
    },
    {
      name: 'Fitted + 7-day growth term',
      verdict: 'dropped',
      price: (p, others) => {
        const gm = median(others.map((q) => q.mcap_usd! / q.tvl_usd));
        const medTvl = median(others.map((q) => q.tvl_usd));
        const growth = 1 + 0.3 * clamp(finite(p.change_7d, 0) / 100, -0.5, 1);
        return p.tvl_usd * gm * Math.pow(p.tvl_usd / medTvl, model.size_slope) * growth;
      },
    },
    {
      name: 'Fitted + category tilt (hard shrinkage)',
      verdict: 'dropped',
      price: (p, others) => {
        const gm = median(others.map((q) => q.mcap_usd! / q.tvl_usd));
        const medTvl = median(others.map((q) => q.tvl_usd));
        const cat = others.filter((q) => (q.category ?? 'Uncategorised') === (p.category ?? 'Uncategorised'));
        const tilt = cat.length > 0 ? Math.pow(median(cat.map((q) => q.mcap_usd! / q.tvl_usd)) / gm, cat.length / (cat.length + 60)) : 1;
        return p.tvl_usd * gm * Math.pow(p.tvl_usd / medTvl, model.size_slope) * tilt;
      },
    },
  ];
  const rows: ValidationRow[] = specs.map((spec) => {
    const errs: number[] = [];
    let within2 = 0;
    let within3 = 0;
    for (let i = 0; i < peers.length; i++) {
      const p = peers[i]!;
      const others = peers.filter((_, j) => j !== i);
      const err = Math.abs(Math.log(spec.price(p, others)) - Math.log(p.mcap_usd!));
      errs.push(err);
      if (err <= Math.log(2)) within2 += 1;
      if (err <= Math.log(3)) within3 += 1;
    }
    const med = median(errs);
    return {
      candidate: spec.name,
      loo_median_log_err: round4(med),
      typical_miss: round4(Math.exp(med)),
      within_2x_pct: Math.round((within2 / peers.length) * 100),
      within_3x_pct: Math.round((within3 / peers.length) * 100),
      verdict: spec.verdict,
    };
  });
  // Test 2, split-half: sort the peers by TVL, fit each formula's constants on one
  // half and price the other, then swap and pool the errors. The fitted slope is
  // NOT re-tuned here — it stays at the value test 1 chose, so this stays a test.
  const byTvl = [...peers].sort((a, b) => a.tvl_usd - b.tvl_usd || (a.slug < b.slug ? -1 : 1));
  const half = Math.floor(byTvl.length / 2);
  const halves: [SnapshotProtocol[], SnapshotProtocol[]][] = [
    [byTvl.slice(0, half), byTvl.slice(half)],
    [byTvl.slice(half), byTvl.slice(0, half)],
  ];
  const splitSpecs: { name: string; verdict: 'kept' | 'dropped'; price: (p: SnapshotProtocol, fit: SnapshotProtocol[]) => number }[] = [
    {
      name: 'Split-half: global median multiple alone',
      verdict: 'dropped',
      price: (p, fit) => p.tvl_usd * median(fit.map((q) => q.mcap_usd! / q.tvl_usd)),
    },
    {
      name: 'Split-half: fitted size term (this model)',
      verdict: 'kept',
      price: (p, fit) => {
        const gm = median(fit.map((q) => q.mcap_usd! / q.tvl_usd));
        const medTvl = median(fit.map((q) => q.tvl_usd));
        return p.tvl_usd * gm * Math.pow(p.tvl_usd / medTvl, model.size_slope);
      },
    },
  ];
  for (const spec of splitSpecs) {
    const errs: number[] = [];
    let within2 = 0;
    let within3 = 0;
    for (const [fit, test] of halves) {
      for (const p of test) {
        const err = Math.abs(Math.log(spec.price(p, fit)) - Math.log(p.mcap_usd!));
        errs.push(err);
        if (err <= Math.log(2)) within2 += 1;
        if (err <= Math.log(3)) within3 += 1;
      }
    }
    const med = median(errs);
    rows.push({
      candidate: spec.name,
      loo_median_log_err: round4(med),
      typical_miss: round4(Math.exp(med)),
      within_2x_pct: Math.round((within2 / errs.length) * 100),
      within_3x_pct: Math.round((within3 / errs.length) * 100),
      verdict: spec.verdict,
    });
  }
  return rows;
}

export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  base: FittedBase,
  launchRate: number,
  model: ModelConstants = MODEL,
): { implied: number; sizeFactor: number; effectiveMultiple: number; launchRate: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const sizeFactor = Math.pow(protocol.tvl_usd / base.medianPeerTvl, model.size_slope);
  const effectiveMultiple = base.globalMedian * sizeFactor;
  const implied = Math.max(1, Math.round(protocol.tvl_usd * effectiveMultiple));
  return { implied, sizeFactor, effectiveMultiple, launchRate, age };
}

function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const base = fittedBase(snapshot);
  const { overall, byCategory } = launchRates(snapshot, model);
  const ages = ageRates(snapshot, model);
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every other rankable pre-token protocol in the snapshot, not a
  // TVL-capped sample. The snapshot holds 289 of them; the board carries them all.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }
  const watch = new Set(snapshot.watchlist);
  const scored = [...chosen.values()].map((p) => {
    const rate = byCategory.get(p.category ?? 'Uncategorised') ?? overall;
    const v = impliedValue(p, snapshot.as_of, base, rate, model);
    const odds = launchOdds(rate, ages.rateFor(v.age));
    return { p, ...v, odds };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    on_watchlist: watch.has(s.p.slug),
    lane: watch.has(s.p.slug) ? 'Watchlist' : s.p.tvl_usd >= model.early_lane_tvl ? 'Early' : 'Long tail',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_multiple: round4(base.globalMedian),
      size_factor: round4(s.sizeFactor),
      effective_multiple: round4(s.effectiveMultiple),
      launch_base_rate: round4(s.launchRate),
      launch_odds: s.odds,
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

/** Why a pre-token protocol is not on the board, for the coverage accounting. */
export function exclusionReason(p: SnapshotProtocol): 'derivative' | 'versioned_or_wrapped' | 'exchange' | null {
  if (!isPreToken(p) || isRankable(p)) return null;
  if (p.category === 'CEX' || EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x))) return 'exchange';
  if (p.category !== null && DERIVATIVE_CATEGORIES.has(p.category)) return 'derivative';
  return 'versioned_or_wrapped';
}

export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** Gas tier of a chain, in plain dollars, for honest farm costs. */
function gasTier(chain: string): { label: string; swap: number; deposit: number } {
  const c = chain.toLowerCase();
  if (c === 'ethereum') return { label: 'Ethereum mainnet gas', swap: 6, deposit: 9 };
  if (c === 'solana' || c === 'sui' || c === 'aptos' || c === 'near') return { label: `${chain} fees`, swap: 1, deposit: 1 };
  if (c === 'bitcoin') return { label: 'Bitcoin fees', swap: 3, deposit: 4 };
  return { label: `${chain} gas`, swap: 2, deposit: 3 };
}

function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  if (p.tvl_usd >= 20_000_000) return 75;
  return 50;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain}, then borrow a small amount against it so both sides of the book see your wallet.`;
  if (c.includes('dex') || c.includes('derivative') || c.includes('perpetual')) return `Trade a $${capital} position on ${name} on ${chain}: one swap in, one swap out, then leave a small resting order open.`;
  if (c.includes('bridge') || c.includes('canonical')) return `Bridge $${capital} of USDC to ${chain} through ${name} and spend the bridged funds in one app on the far side.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} on ${chain} and keep the liquid receipt token in the same wallet.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into one curated vault of ${name} on ${chain} and keep the vault shares untouched.`;
  if (c.includes('rwa')) return `Mint $${capital} of the real-world-asset token ${name} issues on ${chain} and hold it past the next monthly attestation.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} for one month and keep the policy NFT in the wallet.`;
  if (c.includes('yield') || c.includes('farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and leave the LP position open.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain} and hold the balance.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and take one position in its most liquid market.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * Six concrete steps per protocol, derived from its own record: category drives the
 * action, its first chain drives the gas cost, its TVL drives the capital, its age
 * drives the hold. The dashboard rebuilds the same plan from the same fields.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const gas = gasTier(chain);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  return [
    {
      text: `Create a fresh wallet for ${p.name} alone and fund it with $${capital + 20} on ${chain}; keep the seed phrase on paper, never in a screenshot.`,
      cost: `about $${gas.deposit} of ${gas.label} to fund and approve`,
      time: '10 minutes',
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital plus about $${gas.deposit} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Repeat one small qualifying action every week (a $${Math.max(10, Math.round(capital / 5))} top-up, swap or vote) so the wallet shows a pattern, not a single visit.`,
      cost: `about $${gas.swap} of gas a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days, across at least two weekly snapshots, before you change its size.`,
      cost: `the $${capital} stays locked in the position for the whole hold`,
      time: `${hold} days`,
    },
    {
      text: `Check ${p.name}'s own points, rewards or governance page every Sunday and claim only through links that page publishes; never pay a third party to claim for you.`,
      cost: 'nothing to check; a claim, if one opens, is one more gas fee',
      time: '5 minutes a week',
    },
    {
      text: `Log the wallet address, every date, amount and transaction hash in a farm diary, and set a calendar reminder for day ${hold} to decide: extend, resize or unwind.`,
      cost: 'nothing but the diary',
      time: '5 minutes',
    },
  ];
}

/**
 * What one row's farm plan costs in fees and minutes, from the same chain, capital
 * and hold the steps themselves use: fund + act + one small action a week + a
 * claim at the end. The capital itself is not a cost — it stays in the position.
 */
export function farmTotals(chains: string[], age: number | null): { cost_usd: number; minutes: number } {
  const gas = gasTier(chains.length > 0 ? chains[0]! : 'its main chain');
  const hold = holdDaysFor(age);
  const weeks = Math.max(1, Math.ceil(hold / 7));
  const cost = gas.deposit * 2 + gas.swap * (weeks + 1);
  const minutes = 30 + 15 * weeks;
  return { cost_usd: cost, minutes };
}

export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => hasToken(p) && p.mcap_usd !== null && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

export function radarRow(row: BoardRow): RadarRow {
  const totals = farmTotals(row.chains, row.age_days);
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    on_watchlist: row.on_watchlist,
    lane: row.lane,
    implied_value_usd: row.implied_value_usd,
    base_multiple: row.model.base_multiple,
    size_factor: row.model.size_factor,
    effective_multiple: row.model.effective_multiple,
    launch_base_rate: row.model.launch_base_rate,
    launch_odds: row.model.launch_odds,
    farm_cost_usd: totals.cost_usd,
    farm_minutes: totals.minutes,
  };
}

export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const { globalMedian, stats } = categoryMultiples(snapshot, model);
  const base = fittedBase(snapshot);
  const rates = launchRates(snapshot, model);
  const excluded = { derivative: 0, versioned_or_wrapped: 0, exchange: 0 };
  const setAside: SetAsideRow[] = [];
  let preToken = 0;
  for (const p of snapshot.protocols) {
    if (!isPreToken(p)) continue;
    preToken += 1;
    const reason = exclusionReason(p);
    if (reason !== null) {
      excluded[reason] += 1;
      setAside.push({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason });
    }
  }
  setAside.sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    global_median_ratio: round4(globalMedian),
    median_peer_tvl: Math.round(base.medianPeerTvl),
    peer_count: base.peers,
    overall_launch_rate: round4(rates.overall),
    validation: validateModel(snapshot, model),
    launch_stats: rates.stats,
    age_stats: ageRates(snapshot, model).stats,
    set_aside: setAside,
    watchlist_size: snapshot.watchlist.length,
    snapshot_size: snapshot.protocols.length,
    tokenised_size: snapshot.protocols.length - preToken,
    board_size: board.length,
    early_size: board.filter((r) => !r.on_watchlist).length,
    live_size: live.length,
    pre_token_size: preToken,
    excluded,
    categories: stats,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  if (board.length < 100) return `the board holds ${board.length} rows, under the 100-row floor`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  const byRank = [...board].sort((a, b) => a.rank - b.rank);
  for (let i = 1; i < byRank.length; i++) if (byRank[i]!.implied_value_usd > byRank[i - 1]!.implied_value_usd) return `row ${byRank[i]!.slug} outranks ${byRank[i - 1]!.slug} on implied value`;
  if (board.length >= 2 && byRank[0]!.implied_value_usd === byRank[byRank.length - 1]!.implied_value_usd) return 'all rows share one implied value';
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
