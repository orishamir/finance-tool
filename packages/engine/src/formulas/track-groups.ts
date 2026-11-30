// How the track browser's groups are summed and ordered (D54): a company's assets in one product, a group's fee range and the
// median stock share that orders the kinds. Pure functions over the regulator's published figures; the page supplies them and shows each
// result as a computed value. Nothing here ranks a track or a company as better: the order is a way to read the list, not a verdict.

/**
 * F-99 A company's assets in one product. `assets` are the `TOTAL_ASSETS` of the company's tracks of that product at the period end
 * (NIS millions, null for a track that did not report them). The sum of the reported ones; a track without an amount adds nothing, so
 * for a company with such a track the sum is a floor. Null when no track reported an amount. Not a ranking key: it only orders the
 * company groups, largest first.
 */
export function companyAssets(assets: readonly (number | null)[]): number | null {
  let sum = 0;
  let any = false;
  for (const a of assets) {
    if (a === null || !Number.isFinite(a)) continue;
    sum += a;
    any = true;
  }
  return any ? sum : null;
}

/** F-100's first part: the lowest and the highest fee among a group's shown tracks, and how many of them reported one. */
export interface FeeRange {
  low: number;
  high: number;
  /** The tracks with a reported fee, of the group's shown tracks. */
  count: number;
}

/**
 * F-100 A group's fee range. `fees` are the reported average fees from savings of the group's shown tracks (percent; null for a track
 * that did not report one). Tracks without a reported fee are left out. Null when none of the tracks reported a fee. A negative fee,
 * kept as the regulator reported it, takes its place in the range.
 */
export function groupFeeRange(fees: readonly (number | null)[]): FeeRange | null {
  const reported = fees.filter((f): f is number => f !== null && Number.isFinite(f));
  if (reported.length === 0) return null;
  return { low: Math.min(...reported), high: Math.max(...reported), count: reported.length };
}

/**
 * F-100's second part: the median stock share (F-87, percent) over a kind's tracks, which orders the kinds from the highest to the
 * lowest. Tracks whose share could not be computed (null) are left out; the median of an even count is the mean of the two middle
 * shares, as in F-68. Null when no track has a share (the kind then goes last).
 */
export function kindStockMedian(shares: readonly (number | null)[]): number | null {
  const sorted = shares.filter((s): s is number => s !== null && Number.isFinite(s)).sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) return null;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** F-135: how far apart the stock shares of one name's tracks are, and which tracks hold the two ends. */
export interface NameSpread {
  /** The lowest and the highest stock share (F-87, percent). */
  low: number;
  high: number;
  /** The place in the input of the track with the lowest share and of the one with the highest; on a tie, the first. */
  lowAt: number;
  highAt: number;
  /** The tracks with a share. */
  count: number;
}

/**
 * F-135 The spread of one track name's stock share. `shares` are the stock shares (F-87, percent; null where none could be computed) of
 * the tracks of one product and one name in one report period. Tracks without a share are left out; null when none has one. Not clamped:
 * a share above 100% (exposure through derivatives, CAT-44) is a share like any other.
 */
export function nameStockSpread(shares: readonly (number | null)[]): NameSpread | null {
  let spread: NameSpread | null = null;
  for (let i = 0; i < shares.length; i++) {
    const s = shares[i];
    if (s === null || s === undefined || !Number.isFinite(s)) continue;
    if (!spread) spread = { low: s, high: s, lowAt: i, highAt: i, count: 1 };
    else {
      spread.count += 1;
      if (s < spread.low) {
        spread.low = s;
        spread.lowAt = i;
      }
      if (s > spread.high) {
        spread.high = s;
        spread.highAt = i;
      }
    }
  }
  return spread;
}

/**
 * F-135's name of a track: the regulator's kind (`SUBSPECIALIZATION`), except that a track of the kind "אשראי ואג"ח" whose own name says
 * "מניות" is "אשראי ואג"ח עם מניות", the site's short form of the list's "אשראי ואג"ח עם מניות (עד 25% מניות)" (CAT-57). The regulator's
 * field does not make the split: it is the site's reading of the track's name.
 */
export const WITH_STOCKS_NAME = 'אשראי ואג"ח עם מניות';
export function trackListName(kind: string, trackName: string): string {
  const k = kind.trim();
  return k === 'אשראי ואג"ח' && trackName.includes("מניות") ? WITH_STOCKS_NAME : k;
}
