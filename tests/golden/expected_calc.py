#!/usr/bin/env python3
"""Independent computation of the expected results for tests/golden/scenarios.md.

Written 2026-10-22 as an independent check. Formulas are derived from the
il-finance rule base (.claude/skills/il-finance/references/); docs/method.md is
used only for output definitions, the comparison basis (B1-B3) and the default
assumptions (A-nn). Where a formula here differs from docs/method.md, both are
computed where possible and the difference is listed in workings.md (D-nn).

Run from the repository root:
    python3 tests/golden/expected_calc.py            # writes tests/golden/workings_numbers.md
    python3 tests/golden/expected_calc.py --json     # prints all results as JSON
"""
import json
import math
import os
import re
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REF = os.path.join(ROOT, '.claude', 'skills', 'il-finance', 'references')

# --------------------------------------------------------------------------
# Rule links, read from the rule base so every step can cite its source.
# --------------------------------------------------------------------------

def _first_link(text):
    """First markdown link target in text, allowing <...> and balanced parens."""
    i = text.find('](')
    while i != -1:
        j = i + 2
        if j < len(text) and text[j] == '<':
            k = text.find('>', j)
            if k != -1:
                return text[j + 1:k]
        depth, k = 1, j
        while k < len(text) and depth:
            if text[k] == '(':
                depth += 1
            elif text[k] == ')':
                depth -= 1
            k += 1
        url = text[j:k - 1]
        if url.startswith('http'):
            return url
        i = text.find('](', k)
    return None


def load_rules():
    rules = {}
    for fn in sorted(os.listdir(REF)):
        if not fn.endswith('.md'):
            continue
        text = open(os.path.join(REF, fn), encoding='utf-8').read()
        for block in re.split(r'(?m)^(?=### )', text):
            m = re.match(r'### ([A-Z0-9]+-\d+) (.*)', block)
            if not m:
                continue
            src = re.search(r'(?m)^- Source: (.*)$', block)
            src = src.group(1) if src else ''
            chk = re.search(r'checked (\d{4}-\d{2}-\d{2})', src)
            # the strength word and its own bracketed note, never the pointers that may follow it ("primary. The ceiling: KGL-02")
            strength = re.search(r'checked \d{4}-\d{2}-\d{2} · ([a-z]+(?: \((?:[^()]|\([^()]*\))*\))?)', src)
            rules[m.group(1)] = {
                'title': m.group(2).strip(),
                'file': fn,
                'url': _first_link(src),
                'checked': chk.group(1) if chk else '',
                'strength': strength.group(1) if strength else '',
            }
    return rules


RULES = load_rules()
USED = set()


def load_parameter(pid):
    path = os.path.join(ROOT, 'data', 'parameters', pid + '.json')
    if not os.path.exists(path):
        return None
    return json.load(open(path, encoding='utf-8'))['value']['value']


THETA = load_parameter('tie-threshold')  # P-01, percent


# Site parameters live in data/parameters/ (signed off by the founder).
PARAMETER_DIRS = ['data/parameters']


def param_src(pid):
    for d in PARAMETER_DIRS:
        rel = f'{d}/{pid}.json'
        if os.path.exists(os.path.join(ROOT, rel)):
            return rel
    return None


def load_parameter_file(pid):
    rel = param_src(pid)
    return json.load(open(os.path.join(ROOT, rel), encoding='utf-8')) if rel else None


def tie_text(v1, v2):
    """F-80: options are a tie when |V1 - V2| / max(V1, V2) < theta (P-01)."""
    gap = abs(v1 - v2) / max(v1, v2)
    if THETA is None:
        return f'gap {gap:.2%}; tie not decided (P-01 not set)'
    return f'gap {gap:.2%} → {"tie" if gap < THETA / 100 else "not a tie"} (θ = {THETA}%)'


def L(*ids):
    out = []
    for rid in ids:
        USED.add(rid)
        r = RULES.get(rid)
        if r is None or not r['url']:
            out.append(f'{rid} (NOT IN RULE BASE)')
        else:
            out.append(f'[{rid}](<{r["url"]}>)')
    return ', '.join(out)


# --------------------------------------------------------------------------
# Number helpers
# --------------------------------------------------------------------------

def mrate(r):
    """Monthly rate from an effective annual rate."""
    return (1.0 + r) ** (1.0 / 12.0) - 1.0


def term_rate(r, months):
    """A bank deposit's interest over its term, per unit, from the annual nominal rate the bank publishes (BANK-50, the disclosure
    rules' Schedule A): a term under a year pays once, at maturity, r × days/365, a month counted as 365/12 days; a term of a year
    or more is calculated once a year, (1 + r)^(months/12) − 1."""
    return r * months / 12.0 if months < 12 else (1.0 + r) ** (months / 12.0) - 1.0


def f2(x):
    return f'{(x if abs(x) >= 0.005 else 0.0):,.2f}'


def f6(x):
    return f'{x:.6f}'


def pct(x, d=4):
    return f'{100 * x:.{d}f}%'


class Path:
    """CPI path I_m and exchange-rate path X_m on the monthly grid (scenario convention F-03/F-04)."""

    def __init__(self, pi, f=0.0):
        self.pi, self.f = pi, f

    def I(self, m):
        return (1.0 + self.pi) ** (m / 12.0)

    def X(self, m):
        return (1.0 + self.f) ** (m / 12.0)


def comm_of(v, spec):
    if not spec:
        return 0.0
    c = max(spec.get('min', 0.0), spec['pct'] * v)
    if spec.get('max') is not None:
        c = min(c, spec['max'])
    return c


def solve_buy(cash, spec):
    """Trade value V and commission c with V + c = cash; commission is a % of the trade value (BRK-16)."""
    if not spec or cash <= 0:
        return cash, 0.0
    v = cash / (1.0 + spec['pct'])
    c = spec['pct'] * v
    if c < spec.get('min', 0.0):
        c = spec['min']
        v = cash - c
    if spec.get('max') is not None and c > spec['max']:
        c = spec['max']
        v = cash - c
    return max(v, 0.0), c


def lot_real(cons, cost, j_buy, j_sale):
    """Real gain of one lot sold for `cons` (TXS-02; TXF-03 for an exchange rate; added 2026-10-26).
    Index rose: the inflationary amount cost × (J_sale/J_buy − 1) is exempt, so real = cons − cost × J_sale/J_buy.
    Index fell: the inflationary amount is 0, not negative, and the whole nominal gain is real (circular 10/2025,
    appendix, example 3). On a nominal loss, the part equal to the fall is not allowable: only the loss beyond
    cost × (1 − J_sale/J_buy) counts (example 4; Supreme Court, Moses, para 26)."""
    if j_sale >= j_buy:
        return cons - cost * j_sale / j_buy
    if cons >= cost:
        return cons - cost
    fall = cost * (1.0 - j_sale / j_buy)
    return -max(0.0, (cost - cons) - fall)


BRK60 = [(84120, .10), (120720, .14), (228000, .20), (301200, .31), (560280, .35), (math.inf, .47)]


# s.120ב amounts in a later tax year (TXG-09's formula, TXG-06): the brackets, the surtax threshold and the reliefs s.120א lists
# stay at their 2026 amounts through 2027, the freeze's last year (s.120ב(ה)(1)); on 1.1.2028 they grow by the CPI rise of 2027
# alone, and each year after by the rise of the year before (s.120ב(ה)(2), (א)). A year to come rises by π, the scenario's
# inflation. Not rounded (TXG OQ16). Grid year k (months 12(k−1)+1 to 12k, the scenarios' January grid) is calendar 2025 + k.
RUN_YEAR, FREEZE_END = 2026, 2027


def indexed(amount, k, pi):
    """An s.120ב amount read for 2026, in grid tax year k."""
    return amount * (1.0 + pi) ** max(0, RUN_YEAR + k - 1 - FREEZE_END)


def sched_in(k, pi, sched=BRK60):
    """A bracket schedule's bounds in grid tax year k."""
    return [(hi if hi == math.inf else indexed(hi, k, pi), r) for hi, r in sched]


def bracket_tax(x, sched=BRK60):
    tax, lo = 0.0, 0.0
    for hi, r in sched:
        if x > lo:
            tax += (min(x, hi) - lo) * r
        lo = hi
    return tax


def slice_tax_capped(y, add, cap, sched=BRK60):
    """Tax on `add` stacked on `y`, each slice at min(bracket rate, cap) (TXG-07 reading)."""
    tax, lo = 0.0, 0.0
    top = y + add
    for hi, r in sched:
        a, b = max(lo, y), min(hi, top)
        if b > a:
            tax += (b - a) * min(r, cap)
        lo = hi
    return tax


# Method G-23 (§13): the credit points every resident individual has, 2 and a quarter for travel (TXG-36), at 242 NIS a month
# each (TXG-05), a year's worth. The value of a point is an s.120ב amount: frozen to 2027, then grown as the brackets are (`indexed`).
POINTS = 2.25 * 12 * 242.0


def points_unused(k, pi, income=0.0):
    """G-23's tax side: what the points leave unused in grid year k beside the tax at the brackets on the other income (TXG-05)."""
    return max(0.0, indexed(POINTS, k, pi) - bracket_tax(income, sched_in(k, pi)))


def g23_bound(taxes, pi, income=0.0):
    """How much the unused points could take off a run's taxes, `taxes` as [(grid year, tax)]: each year's taxes together, at most
    what the points leave unused that year, summed at face, nominal."""
    by_year = defaultdict(float)
    for k, t in taxes:
        by_year[k] += t
    return sum(min(t, points_unused(k, pi, income)) for k, t in by_year.items())


def g23_why(income=0.0):
    """G-23's tax wording up to what the points could do: the income beside the run's tax and the points it leaves unused."""
    USED.update(('TXG-36', 'TXG-05'))
    if income:
        return (f'G-23 in its tax wording: the tax at the brackets on the other income of {income:,.0f} leaves part of the 2¼ credit points '
                '(TXG-36 at TXG-05\'s value) unused, and what it leaves')
    return 'G-23 in its tax wording: no other income is entered, so the other income is 0, and the 2¼ credit points (TXG-36 at TXG-05\'s value) it leaves unused'


def g23_tax(bound, left, income=0.0):
    """G-23 in its tax wording, where its bound reaches P-01's share of what the run leaves (method §13); None where it does not."""
    tie = THETA / 100 * left
    if bound < tie:
        return None
    return f'{g23_why(income)} could take up to {f2(bound)} off the run\'s tax, against θ × V of {f2(tie)}'


def g23_capped(taxes, g20_by_year, pi, income=0.0):
    """G-23's bound where G-20 bounds the same taxes: a year's tax is lowered once, so what G-20 takes off a year's tax comes off what
    the points can take off it (method §13)."""
    by_year = defaultdict(float)
    for k, t in taxes:
        by_year[k] += t
    for k, t in g20_by_year.items():
        if t > 0:
            by_year[k] -= t
    return sum(min(max(0.0, t), points_unused(k, pi, income)) for k, t in by_year.items())


def bounds_raised(bounds, left, tax):
    """Method §13, P-01: which of the bounds on one figure are raised: one at least P-01's share of what is left alone, and those below
    it together where their sum, never past the run's tax, reaches it; a bound below half an agora never."""
    tie = THETA / 100 * left
    below = sum(b for b in bounds.values() if 0.005 <= b < tie)
    together = min(below, max(0.0, tax)) >= tie
    return {k: b >= 0.005 and (b >= tie or together) for k, b in bounds.items()}


def sec_bounds(out, tax_of, pi, income=0.0, tax_total=None, left=None):
    """G-20 and G-23 on a securities run's exit `out` (`Sec.liquidate`), the exit year's tax `tax_of(base)`: G-20 the exit's tax less
    the same tax with every item counted, and each earlier year's part grown to the exit; G-23 on the run's taxes less G-20's part of
    each year. Returns the two bounds, nominal, and which are raised."""
    exit_lower = max(0.0, tax_of(max(0.0, out['base'])) - tax_of(max(0.0, out['base_all'])))
    g20 = exit_lower + out['lowers_grown']
    by_year = dict(out['lowers'])
    by_year[out['year']] = by_year.get(out['year'], 0.0) + exit_lower
    g23 = g23_capped(out['taxes'], by_year, pi, income)
    tax = tax_total if tax_total is not None else sum(t for _, t in out['taxes'])
    return g20, g23, bounds_raised({'g20': g20, 'g23': g23}, out['V'] if left is None else left, tax)


def g23_floor(fall, left):
    """G-23 on a credit, with TXP-OQ20, where the run at the floor of credit points leaves at least P-01's share of what this run
    leaves less (method §13): at the floor the credit's cap at the year's tax binds, so the floor run rests on TXP OQ20's reading."""
    USED.update(('TXG-36', 'TXG-05'))
    tie = THETA / 100 * left
    if fall < tie:
        return 'no G-23'
    return (f'G-23 (the same run with the credit valued at the 2¼-point floor, TXG-36 at TXG-05\'s value, leaves {f2(fall)} less, '
            f'against θ × V of {f2(tie)}) and TXP-OQ20 (at the floor the credit\'s cap at the year\'s tax binds, as the points grow with '
            'prices and the salary is held nominal)')


def marginal_rate(x, sched=BRK60):
    lo = 0.0
    for hi, r in sched:
        if x <= hi:
            return r
        lo = hi
    return sched[-1][1]


# --------------------------------------------------------------------------
# Who computes the tax on a sale decides what its gain counts beside the price (TXS-06,
# TXS open question 12, method G-20): (purchase commission in the cost, sale commission
# off the consideration, the exit year's custody and the account's periodic fee off
# the gain). A person who reports it in the return counts every item (form 1325,
# reg. 6(a)); a bank or TASE member that withholds counts what its own documents
# confirm, and the scenarios' banks confirm none.
# --------------------------------------------------------------------------

WITHHELD = (False, False, False, False)  # a bank or TASE member whose documents confirm no item
SELF = (True, True, True, True)          # the person, at a foreign broker that withholds no Israeli tax


# --------------------------------------------------------------------------
# Securities ledger (brokerage, IRA): units, FIFO lots, NAV price in NIS.
# Basis = price paid incl. the half-spread, plus the purchase commission where the
# gain counts it; commission is a % of the trade; fees paid from the holding take
# their units' basis and commission with them; consideration = gross sale value,
# less the sale commission where the gain counts it (TXS-06); FX fees are in
# neither; the exit year's custody and account fees deducted once where the gain counts
# them (TXS-06, G-20). D3 in workings.md.
# --------------------------------------------------------------------------

class Sec:
    def __init__(self, path, index='I', delta=0.0, spread=0.0, comm=None, custody=None,
                 fx=0.0, fixed_month=0.0, rate=0.25, mgr_fee=0.0, fixed_deductible=True, counts=WITHHELD):
        self.path, self.index, self.delta, self.spread = path, index, delta, spread
        self.counts = counts
        self.comm, self.custody, self.fx, self.fixed_month = comm, custody, fx, fixed_month
        self.rate, self.mgr_fee = rate, mgr_fee
        self.fixed_deductible = fixed_deductible
        self.P = 1.0
        self.lots = []  # [units, cost, J, purchase commission]
        self.fees = defaultdict(float)
        self.deductible = defaultdict(float)  # tax year -> TXS-06 expenses
        self.tax_during = 0.0
        self.foreign_tax = 0.0
        self.invested = 0.0  # cash put in by the person (nominal)
        self.notes = []
        # sales during the run to pay a fee or a charge: each a sale for tax at `rate`, its year's gains one base less the year's fees the
        # computation counts, the tax withheld at the sales (TXS-05, TXS-06); a year that ends in a loss leaves it unused (TXS-18 carries a
        # loss only through a return)
        self.yr = None
        self.yr_gains = 0.0
        self.yr_withheld = 0.0
        self.sales_gain = 0.0
        self.withheld_at_sales = 0.0
        self.sales_loss_unused = 0.0
        self.closed = {}  # tax year -> its sales' gains, for the years before the exit's
        self.closed_withheld = {}  # tax year -> the tax its sales paid
        # G-20 (method §13): the same sales with every item counted (the purchase commission in the cost, the year's custody and account
        # fee off its gains), each earlier year's lower tax grown to the exit by the fund's total return from the lowest it stood at in the year
        self.ret = 1.0
        self.yr_ret_low = float('inf')
        self.yr_gains_all = 0.0
        self.yr_fees_all = 0.0
        self.lowers = {}  # tax year -> (what counting every item lowers its tax by, the total return at its lowest in the year)

    def J(self, m):
        return self.path.I(m) if self.index == 'I' else self.path.X(m)

    def units(self):
        return sum(l[0] for l in self.lots)

    def value(self):
        return self.units() * self.P

    def buy(self, cash, m, outlay=True, fx_applies=True):
        if outlay:
            self.invested += cash
        fxfee = self.fx * cash if fx_applies else 0.0
        self.fees['fx'] += fxfee
        v, c = solve_buy(cash - fxfee, self.comm)
        units = v / (self.P * (1.0 + self.spread))
        self.fees['trade'] += c
        self.fees['spread'] += v - units * self.P
        self.lots.append([units, v, self.J(m), c])

    def grow(self, g_m):
        self.fees['fund'] += self.value() * self.delta / 12.0
        self.P *= (1.0 + g_m - self.delta / 12.0)
        self.ret *= (1.0 + g_m - self.delta / 12.0)

    def _year(self, m):
        """The tax year of month m on the January grid; a new year closes the one before (its loss, if any, left unused)."""
        y = (m - 1) // 12 + 1
        if y != self.yr:
            if self.yr is not None:
                loss = max(0.0, -self.yr_gains)
                self.sales_loss_unused += loss if loss >= 0.005 else 0.0
                self.closed[self.yr] = self.yr_gains
                self.closed_withheld[self.yr] = self.yr_withheld
                lower = self.rate * (max(0.0, self.yr_gains - self.deductible[self.yr]) - max(0.0, self.yr_gains_all - self.yr_fees_all))
                if lower > 0:
                    self.lowers[self.yr] = (lower, self.yr_ret_low if self.yr_ret_low < float('inf') else self.ret)
            self.yr, self.yr_gains, self.yr_withheld = y, 0.0, 0.0
            self.yr_gains_all, self.yr_fees_all, self.yr_ret_low = 0.0, 0.0, float('inf')
        return y

    def _gain_of_first(self, v, m, every=False):
        """The gain of selling value v at the bid, NAV less the half-spread, oldest units first: the real gain per lot (TXS-02, the fall's
        cap), and below 0 a loss measured in nominal terms only (circular 10/2025 s.2.1)."""
        bid = self.P * (1.0 - self.spread)
        need = v / bid
        real = nominal = 0.0
        for lot in self.lots:
            if need <= 1e-15:
                break
            u = min(lot[0], need)
            share = u / lot[0] if lot[0] > 0 else 0.0
            cons = u * bid
            cost = (lot[1] + lot[3] if every else self.cost(lot)) * share
            real += lot_real(cons, cost, lot[2], self.J(m))
            nominal += cons - cost
            need -= u
        return real if real >= 0 else min(0.0, max(real, nominal))

    def _remove(self, v):
        """Takes the units a sale of value v at the bid sells, oldest first; the half-spread they leave is a spread cost."""
        need = v / (self.P * (1.0 - self.spread))
        self.fees['spread'] += v * self.spread / (1.0 - self.spread)
        for lot in self.lots:
            if need <= 0:
                break
            u = min(lot[0], need)
            share = (u / lot[0]) if lot[0] > 0 else 0.0
            lot[1] -= lot[1] * share
            lot[3] -= lot[3] * share
            lot[0] -= u
            need -= u
        self.lots = [l for l in self.lots if l[0] > 1e-12]

    def sell(self, pay, m):
        """Sell units worth `pay` and the tax the sale's own gain adds to its year: v = pay + rate x max(0, year's gains + g(v) − year's
        counted fees) − withheld so far, found by bisection (v − that is increasing in v, since a shekel sold gains at most a shekel)."""
        if pay <= 0:
            return
        y = self._year(m)
        fees = self.deductible[y]
        cap = self.value() * (1.0 - self.spread)

        def rhs(v):
            owed = self.rate * max(0.0, self.yr_gains + self._gain_of_first(v, m) - fees) - self.yr_withheld
            return min(cap, max(0.0, pay + owed))
        lo, hi = 0.0, cap
        for _ in range(200):
            mid = (lo + hi) / 2
            if mid - rhs(mid) > 0:
                hi = mid
            else:
                lo = mid
        v = (lo + hi) / 2
        g = self._gain_of_first(v, m)
        self.yr_gains_all += self._gain_of_first(v, m, every=True)
        self.yr_ret_low = min(self.yr_ret_low, self.ret)
        tax = v - pay
        self._remove(v)
        self.yr_gains += g
        self.yr_withheld += tax
        self.sales_gain += g
        self.withheld_at_sales += tax
        self.tax_during += tax

    def take(self, amount, kind, m, deductible):
        """Remove `amount` of value from the holding to pay a fee: a sale of units, oldest first, with its tax (`sell`)."""
        if amount <= 0:
            return
        year = self._year(m)
        self.fees[kind] += amount
        if deductible:
            self.deductible[year] += amount
        self.sell(amount, m)

    def month_end(self, m, account=0.0):
        """The month's fees out of the holding, one sale: the IRA manager's, custody at a quarter's end on what the manager left, the fixed
        account fee, and a current account of `account` a month (F-102, never off the gain); the year's account fee and custody come off
        its gains where the computation counts them (TXS-06)."""
        year = self._year(m)
        held = self.value()
        parts = []
        if self.mgr_fee:
            parts.append((held * self.mgr_fee / 12.0, 'manager', False))
        if self.custody and m % 3 == 0 and self.units() > 0:
            left = held - sum(a for a, _, _ in parts)
            parts.append((max(self.custody.get('min', 0.0), self.custody['pct'] * left), 'custody', self.counts[2]))
        if self.fixed_month:
            parts.append((self.fixed_month, 'fixed', self.fixed_deductible and self.counts[3]))
        if account:
            left = held - sum(a for a, _, _ in parts)
            parts.append((min(account, max(0.0, left)), 'account', False))
        total = 0.0
        for amount, kind, deductible in parts:
            self.fees[kind] += amount
            if deductible:
                self.deductible[year] += amount
            if kind in ('custody', 'fixed'):
                self.yr_fees_all += amount
            total += amount
        self.sell(total, m)

    def distribute(self, m, y_q, w_foreign, il_rate=0.25):
        d = self.value() * y_q
        self.P *= (1.0 - y_q)
        foreign = w_foreign * d
        credit = min(foreign, il_rate * d)
        il = max(0.0, il_rate * d - credit)
        self.foreign_tax += foreign
        self.tax_during += il
        net = d - foreign - il
        self.buy(net, m, outlay=False, fx_applies=False)
        return d, foreign, il

    def cost(self, lot):
        """A lot's cost as the gain counts it: its price, and its purchase commission where counted (TXS-06)."""
        return lot[1] + (lot[3] if self.counts[0] else 0.0)

    def liquidate(self, m, rate=None, extra=None):
        """Sell everything at the end of month m. Returns dict with V and the tax computation."""
        rate = self.rate if rate is None else rate
        year = self._year(m)
        jt = self.J(m)
        ded = self.deductible[year]
        gross = self.units() * self.P * (1.0 - self.spread)
        spread_cost = self.units() * self.P * self.spread
        c = comm_of(gross, self.comm)
        fxfee = self.fx * (gross - c)
        cons = gross - (c if self.counts[1] else 0.0)  # TXS-06: less the sale's commission where counted
        share = cons / gross if gross > 0 else 0.0
        per_lot = [lot_real(l[0] * self.P * (1.0 - self.spread) * share, self.cost(l), l[2], jt) for l in self.lots]
        nominal_gain = cons - sum(self.cost(l) for l in self.lots) - ded
        real = sum(per_lot) - ded
        # what the sale adds to its year's base with the year's sales: its real gain, and below 0 a loss measured in nominal terms only
        # (TXS-02), before the year's fees, which come off after it
        before_fees = sum(per_lot)
        joined = (before_fees if before_fees >= 0 else min(0.0, max(before_fees, nominal_gain + ded))) - ded
        neg_lots = sum(1 for x in per_lot if x < 0)
        proceeds = gross - c - fxfee
        # the exit year's sales during the run are one base with the exit sale's; what they withheld comes off its tax, and where the
        # year's whole tax is below it, the rest comes back with the year's settling (TXS-05)
        base = joined + self.yr_gains
        tax_year = rate * max(0.0, base)
        # G-20: the same exit with every item counted, the year's sales measured so too
        cons_all = gross - c
        share_all = cons_all / gross if gross > 0 else 0.0
        before_all = sum(lot_real(l[0] * self.P * (1.0 - self.spread) * share_all, l[1] + l[3], l[2], jt) for l in self.lots)
        nominal_all = cons_all - sum(l[1] + l[3] for l in self.lots)
        joined_all = (before_all if before_all >= 0 else min(0.0, max(before_all, nominal_all))) - self.yr_fees_all
        settled = tax_year - self.yr_withheld
        given_back = max(0.0, -settled)
        self.tax_during -= given_back
        out = {
            'gross_or_B': gross, 'consideration': cons,
            'exit_commission': c, 'exit_spread': spread_cost, 'exit_fx': fxfee,
            'deductible_exit_year': ded, 'nominal_gain': nominal_gain, 'real_gain': real,
            'sales_gain_exit_year': self.yr_gains, 'withheld_exit_year': self.yr_withheld, 'base': base,
            'tax_year': tax_year, 'given_back': given_back,
            # the run's taxes on capital income by grid year, which unused credit points could lower (G-23): each earlier year's at its
            # sales, and the exit year's whole tax
            'taxes': [(y, w) for y, w in sorted(self.closed_withheld.items()) if w] + [(year, tax_year)],
            'tax': max(0.0, settled), 'V': proceeds - settled, 'neg_real_lots': neg_lots, 'I_T': self.path.I(m),
            'base_all': joined_all + self.yr_gains_all, 'year': year,
            # each earlier year's G-20 part, at face for that year's tax and grown to the exit for the bound
            'lowers': {y: lw for y, (lw, _) in self.lowers.items()},
            'lowers_grown': sum(lw * self.ret / low for lw, low in self.lowers.values()),
        }
        out['real_V'] = out['V'] / self.path.I(m)
        return out



def contrib_schedule(T, now, monthly, path, real=True, now_lot_index_zero=True, orders=1):
    """Returns dict month -> list of (cash, J_month) where the 'now' lot uses index month 0."""
    sched = defaultdict(list)
    if now:
        sched[1].append((now, 0))
    for m in range(1, T + 1):
        if monthly:
            c = monthly * (path.I(m) if real else 1.0)
            for _ in range(orders):
                sched[m].append((c / orders, m))
    return sched


def run_sec2(sec, T, sched, g_m, dist=None):
    snaps = []
    for m in range(1, T + 1):
        for cash, jm in sched.get(m, []):
            sec.buy(cash, jm)
        sec.grow(g_m)
        if dist and m % 3 == 0:
            sec.distribute(m, dist[0] / 4.0, dist[1])
        sec.month_end(m)
        if m % 12 == 0:
            snaps.append({'m': m, 'B': sec.value(), 'in': sec.invested,
                          'fees': sum(sec.fees.values()), 'tax_during': sec.tax_during,
                          'real_B': sec.value() / sec.path.I(m)})
    return snaps


# --------------------------------------------------------------------------
# Provident-family ledger (kupat gemel lehashkaa, hishtalmut, pension, child savings)
# --------------------------------------------------------------------------

def run_provident(T, sched, r, path, direct=0.0, balfee=lambda m: 0.0, depfee=0.0, ins=0.0):
    """sched: dict month -> list of (amount, J_month). Direct expenses are added to the balance
    fee as in method F-15 (D16 closed as immaterial: PF-10's inside-the-return reading differs
    by a few shekels). `balfee` is a rate for the month m of the charge; `depfee` is a rate, or a
    rate for the deposit's own month (J_month: 0 for the amount now), for a deposit fee that
    changes when its discount ends (F-16, A-19; S56)."""
    g = mrate(r)
    B = 0.0
    dep = []
    basis = []  # (amount credited after the deposit fee and insurance, J_month): the tax basis of method F-08 step 2
    fees = defaultdict(float)
    snaps = []
    for m in range(1, T + 1):
        for a, jm in sched.get(m, []):
            dr = depfee(jm) if callable(depfee) else depfee
            fees['deposit'] += dr * a
            fees['insurance'] += ins * a
            B += a * (1.0 - dr - ins)
            dep.append((a, jm, m))
            basis.append((a * (1.0 - dr - ins), jm))
        B *= (1.0 + g)
        fees['balance'] += balfee(m) / 12.0 * B
        fees['direct'] += direct / 12.0 * B
        B -= (balfee(m) + direct) / 12.0 * B
        if m % 12 == 0:
            snaps.append({'m': m, 'B': B, 'in': sum(d[0] for d in dep),
                          'fees': sum(fees.values()), 'real_B': B / path.I(m)})
    return {'B': B, 'deposits': dep, 'basis': basis, 'fees': dict(fees), 'snaps': snaps}


def kgl_exit(res, path, T):
    """F-44: 25% of the real gain. Gains withdrawn are interest; only gains equal to the linkage on the money are linkage
    income (TXK-05, TXK-07). When the CPI fell over a deposit's life there is no such gain, so that deposit counts at its
    amount and the base never exceeds the gains withdrawn (a reading, added 2026-10-26).
    The money indexed is what each deposit put into the account after its deposit fee (method F-08 step 2: the basis is
    A_m = D_m × (1 − φ_dep) where there is no trade), as the engine has it; the rule base has no text on whether a deposit
    fee is part of the principal that comes out untaxed (TXK-05, TXK-26), and method F-44 leaves it out, a choice that can
    make the tax high, never low (added 2026-11-07 with S56, the first scenario here with a deposit fee on this exit; no
    earlier one moves)."""
    dep_sum = sum(a for a, _, _ in res['deposits'])
    base = res.get('basis', [(a, j) for a, j, _ in res['deposits']])
    indexed = sum(a * path.I(T) / path.I(j) if path.I(T) >= path.I(j) else a for a, j in base)
    nominal_gain = res['B'] - dep_sum
    real_gain = res['B'] - indexed
    t25 = 0.25 * max(0.0, real_gain)
    return {'dep_sum': dep_sum, 'indexed': indexed, 'nominal_gain': nominal_gain,
            'real_gain': real_gain, 'tax25real': t25,
            'V25': res['B'] - t25,
            'realV25': (res['B'] - t25) / path.I(T)}


# --------------------------------------------------------------------------
# Output assembly
# --------------------------------------------------------------------------

RESULTS = {}
SECTIONS = []


def table(header, rows):
    out = ['| ' + ' | '.join(header) + ' |', '|' + '---|' * len(header)]
    for r in rows:
        out.append('| ' + ' | '.join(str(x) for x in r) + ' |')
    return '\n'.join(out)


def year_table(snaps, extra_cols=None):
    rows = []
    for s in snaps:
        rows.append([s['m'] // 12, f2(s['in']), f2(s['B']), f2(s['fees']), f2(s.get('tax_during', 0.0)),
                     f2(s['real_B'])])
    return table(['Year end', 'Paid in (nominal)', 'Balance (nominal)', 'Fees to date', 'Tax during to date',
                  'Balance / I_m (real)'], rows)


# A note the lead added after the independent check, printed after the section's expected line (kept here so a rerun keeps it).
AFTER = {
}


# The date each scenario's independent check was last recomputed; the rest stand from 2026-10-22.
CHECKED = {sid: '2026-11-14' for sid in ('S10', 'S25', 'S27', 'S29', 'S30', 'S34', 'S36', 'S53')}
# 2026-12-03: the commissions and fees the gain counts, by who computes the tax on the sale (TXS-06, TXS OQ12; method F-08, F-09, G-20)
CHECKED.update({sid: '2026-12-03' for sid in ('S07', 'S08', 'S09', 'S10', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S34', 'S35', 'S36', 'S38', 'S43', 'S44', 'S45', 'S47', 'S50', 'S52', 'S53', 'S55', 'S57')})
# 2026-12-03: G-23 in its tax wording, beside the tax a run charges, and on a credit at the floor of credit points (method G-23, §13)
CHECKED.update({sid: '2026-12-03' for sid in ('S03', 'S06', 'S20', 'S21', 'S22', 'S27', 'S29', 'S30', 'S51')})


def section(sid, title, status, body, expected):
    SECTIONS[:] = [x for x in SECTIONS if x[0] != sid]
    SECTIONS.append((sid, title, status, body))
    RESULTS[sid] = {'status': status, 'expected': expected}


# --------------------------------------------------------------------------
# Part A
# --------------------------------------------------------------------------

def deposit_ladder(T, now, monthly, path, real, g_month, tax=0.15):
    B = 0.0
    paid = interest = taxes = 0.0
    snaps = []
    for m in range(1, T + 1):
        c = monthly * (path.I(m) if real else 1.0)
        if m == 1:
            c += now
        paid += c
        B += c
        it = B * g_month
        tx = tax * it
        interest += it
        taxes += tx
        B += it - tx
        if m % 12 == 0:
            snaps.append({'m': m, 'B': B, 'in': paid, 'fees': 0.0, 'tax_during': taxes, 'real_B': B / path.I(m)})
    return {'V': B, 'paid': paid, 'interest': interest, 'tax': taxes, 'real_V': B / path.I(T), 'snaps': snaps}


def s01_s02_s04():
    path = Path(0.03)
    T = 36
    g = term_rate(0.035, 1)
    r1 = deposit_ladder(T, 50000, 1000, path, True, g)
    r2 = deposit_ladder(T, 50000, 1000, path, False, g)
    # S04: prime 4.75% - 1.4% = 3.35%
    r4e = deposit_ladder(T, 50000, 1000, path, True, term_rate(0.0335, 1))
    income = 12000 * 12
    txi20 = max(0.0, 10920 - max(0.0, income - 69840))
    common = (
        f'| 1 | A one-month deposit\'s interest from the bank\'s annual nominal rate, paid once at maturity: g = 3.5% × 1/12 (Schedule A, interest at maturity: i × n/365; the month counted as 365/12 days is the method\'s convention, not BANK-50: the scenario prints no days) | {L("BANK-50")} | g = {f6(g)} |\n'
        f'| 2 | CPI path I_m = 1.03^(m/12) | scenario convention (F-03); no rule | I_36 = {f6(path.I(36))} |\n'
        f'| 4 | Each month the one-month deposit matures: interest = balance × g; 15% withheld; principal plus net interest rolls into a new deposit with the new contribution | {L("TXI-03", "TXI-08", "TXI-07", "BANK-14")} | see table |\n'
        f'| 5 | Low-income deduction from deposit interest: income {f2(income)} exceeds 69,840 by more than 10,920, so the deduction is max(0, 10,920 − (income − 69,840)) | {L("TXI-20")} | {f2(txi20)} |\n'
        f'| 6 | No fees on the deposit (scenario); the last deposit matures on the exit day | {L("TXI-07")} | — |\n'
        f'| 7 | Real value = V_T / I_36 | output definition (method F-06) | see result |\n'
    )
    body1 = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n' + common.replace('| 4 |', '| 3 | Contributions: 50,000 at t = 0 (start of month 1) and C_m = 1,000 × I_m at the start of months 1..36 (constant real) | A-04 default; timing A-05 (Q1) | Σ paid = ' + f2(r1['paid']) + ' |\n| 4 |', 1)
        + '\n\n' + year_table(r1['snaps']) + '\n\n'
        f'Result: V_T = {f2(r1["V"])}; real V_T/I_T = {f2(r1["real_V"])}; fees 0; interest {f2(r1["interest"])}; tax during (15% at each maturity) {f2(r1["tax"])}; tax at exit 0 (the month-36 deposit is taxed at its own maturity on the exit day).'
    )
    section('S01', 'Unlinked bank deposit, one-month ladder', 'computed', body1,
            f'Real V_T/I_T = {f2(r1["real_V"])}; nominal V_T = {f2(r1["V"])}; paid in {f2(r1["paid"])}; fees 0; interest {f2(r1["interest"])}; tax during {f2(r1["tax"])} (15% at each monthly maturity); tax at exit 0; TXI-20 deduction 0. Subject to Q1.')
    body2 = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n' + common.replace('| 4 |', '| 3 | Contributions: 50,000 at t = 0 and C_m = 1,000 (constant nominal) at the start of months 1..36 | A-04 nominal branch | Σ paid = ' + f2(r2['paid']) + ' |\n| 4 |', 1)
        + '\n\n' + year_table(r2['snaps']) + '\n\n'
        f'Result: V_T = {f2(r2["V"])}; real {f2(r2["real_V"])}; interest {f2(r2["interest"])}; tax during {f2(r2["tax"])}.'
    )
    section('S02', 'Same deposit, contributions constant in nominal terms', 'computed', body2,
            f'Real V_T/I_T = {f2(r2["real_V"])}; nominal V_T = {f2(r2["V"])}; paid in {f2(r2["paid"])}; fees 0; tax during {f2(r2["tax"])}; tax at exit 0. Subject to Q1.')
    body4 = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Rate = prime − 1.4% = 4.75% − 1.40% = 3.35%, constant (scenario) | {L("BANK-25")} (prime as the anchor) | 3.35% |\n'
        f'| 2 | Read as the annual nominal rate, as in S01: g = 3.35% × 1/12 for a one-month deposit paid at maturity | {L("BANK-50")} | g = {f6(term_rate(0.0335, 1))} |\n'
        f'| 3 | Tax bucket: prime is neither CPI nor an exchange rate, so the deposit is "not linked": 15% of all interest. This is the rule file\'s own reading, not a published statement | {L("TXI-04", "TXI-03")} | 15% |\n'
        f'| 4 | Ledger as S01 (contributions constant real, monthly maturity, 15% withheld) | {L("TXI-08")} | see below |\n\n'
        f'Result: V_T = {f2(r4e["V"])}; real {f2(r4e["real_V"])}; tax during {f2(r4e["tax"])}.'
    )
    section('S04', 'Prime-linked monthly deposit', 'computed', body4,
            f'Real V_T/I_T = {f2(r4e["real_V"])}; nominal V_T = {f2(r4e["V"])}; fees 0; tax during {f2(r4e["tax"])}; tax at exit 0; label "tax bucket: Tax Authority reading, TXI-04" (strength: the rule file\'s own reading). Subject to Q1.')
    return r1


def s03():
    path = Path(0.03)
    P = 100000.0
    rows = []
    tax_total = 0.0
    taxes = []
    for k in range(1, 4):
        ratio = path.I(12 * k) / path.I(12 * (k - 1))
        value = P * ratio * 1.012
        linkage = P * (ratio - 1.0)
        real_int = value - P - linkage
        tax = 0.25 * real_int
        tax_total += tax
        taxes.append((k, tax))
        rows.append([k, f2(P), f6(ratio), f2(linkage), f2(real_int), f2(tax), f2(value - tax)])
        P = value - tax
    real = P / path.I(36)
    g23 = g23_tax(g23_bound(taxes, 0.03), P)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Principal and interest linked to CPI; quoted rate is the real rate (1.2%) | {L("BANK-26")} | — |\n'
        f'| 2 | At each 12-month maturity: value = principal × I_end/I_start × 1.012 | {L("BANK-26")}; grid index F-03 | see table |\n'
        f'| 3 | Linkage = principal × (I_end/I_start − 1) is exempt | {L("TXI-05")} | see table |\n'
        f'| 4 | Taxable = "profit above the rise in the index" = value − principal − linkage; rate up to 25% (under 60, passive income starts at 31%, so 25% applies) | {L("TXI-05", "TXI-02", "TXG-08")} | see table |\n'
        f'| 5 | Bank withholds 25% on linked interest at maturity; net rolls into the next one-year deposit | {L("TXI-08", "TXI-07")} | — |\n'
        f'| 6 | Low-income deduction not applied: the profile gives no income (Q3) | {L("TXI-20")} | — |\n\n'
        + table(['Year', 'Principal at start', 'I_end/I_start', 'Linkage (exempt)', 'Real interest', 'Tax 25%', 'Rolled to next year'], rows)
        + f'\n\nResult: V_T = {f2(P)}; real V_T/I_36 = {f2(real)}; fees 0; tax during {f2(tax_total)}; tax at exit 0 (third maturity is the exit day).'
    )
    section('S03', 'CPI-linked one-year deposit', 'computed', body,
            f'Real V_T/I_T = {f2(real)}; nominal V_T = {f2(P)}; fees 0; tax during {f2(tax_total)} (25% of real interest at each maturity, linkage exempt); tax at exit 0; {g23}. Subject to Q3 (income not given; TXI-20 assumed not to apply).')


def s05():
    path = Path(0.03)
    g = mrate(0.005)
    B = 30000.0
    it_sum = tx_sum = 0.0
    for m in range(1, 13):
        it = B * g
        tx = 0.15 * it
        it_sum += it
        tx_sum += tx
        B += it - tx
    real = B / path.I(12)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Monthly credit rate from 0.5% a year, converted as an effective annual rate (method F-07; D2 closed: reading the 447 rate as r/12 changes V_T by 0.29 NIS) | {L("BANK-04", "BANK-13")} | g = {f6(g)} |\n'
        f'| 2 | Bank withholds 15% of current-account credit interest at monthly crediting | {L("TXI-08", "TXI-03")} | — |\n'
        f'| 3 | TXI-20 deduction: whether current-account interest is "deposit" interest is open (TXI OQ11), and income is not given (Q3); not applied | {L("TXI-20")} | 0 |\n\n'
        f'Result: V_T = {f2(B)}; interest {f2(it_sum)}; tax during {f2(tx_sum)}; real V_T/I_12 = {f2(real)}.'
    )
    section('S05', 'Current-account credit balance', 'computed', body,
            f'Real V_T/I_T = {f2(real)}; nominal V_T = {f2(B)}; fees 0; tax during {f2(tx_sum)} (15% at monthly crediting); tax at exit 0. Subject to Q3.')


def makam_run(cash, y, path, sell_after_months=None, counts=WITHHELD):
    spec = {'pct': 0.001, 'min': 20.0}
    p = 100.0 / (1.0 + y)  # 365-day series, N/365 = 1 (GOV-06)
    steps = []
    fees = taxes = 0.0
    # series 1
    v1, c1 = solve_buy(cash, spec)
    face1 = v1 / p * 100.0
    disc1 = face1 - v1
    t1 = 0.15 * disc1
    cash1 = face1 - t1
    fees += c1
    taxes += t1
    steps.append(('Series 1 bought at issue', v1, c1, face1, disc1, t1, cash1))
    v2, c2 = solve_buy(cash1, spec)
    face2 = v2 / p * 100.0
    fees += c2
    if sell_after_months is None:
        disc2 = face2 - v2
        t2 = 0.15 * disc2
        final = face2 - t2
        taxes += t2
        steps.append(('Series 2 bought, redeemed', v2, c2, face2, disc2, t2, final))
        T = 24
        sale = None
    else:
        frac = sell_after_months / 12.0
        ps = 100.0 / (1.0 + y) ** (1.0 - frac)
        gross = face2 * ps / 100.0
        cs = comm_of(gross, spec)
        fees += cs
        # TXS-06: the commissions the gain counts, in the cost and off the consideration
        gain = gross - (cs if counts[1] else 0.0) - (v2 + (c2 if counts[0] else 0.0))
        t2 = 0.15 * max(0.0, gain)
        taxes += t2
        final = gross - cs - t2
        sale = (ps, gross, cs, gain, t2)
        steps.append(('Series 2 bought, sold after 6 months', v2, c2 + cs, face2, gain, t2, final))
        T = 12 + sell_after_months
    return {'V': final, 'real_V': final / path.I(T), 'fees': fees, 'tax': taxes, 'steps': steps,
            'sale': sale, 'T': T, 'p': p}


def s06_s07():
    path = Path(0.03)
    a = makam_run(100000.0, 0.039, path)
    b = makam_run(100000.0, 0.039, path, sell_after_months=6)
    # G-23: series 1's tax in year 1, series 2's (redeemed at month 24, or sold at month 18) in year 2
    g23_6 = g23_tax(g23_bound([(1, a['steps'][0][5]), (2, a['steps'][1][5])], 0.03), a['V'])
    g23_7 = g23_tax(g23_bound([(1, b['steps'][0][5]), (2, b['steps'][1][5])], 0.03), b['V'])
    # G-20: the same sale with both commissions counted, as where the person reports the gain (TXS-06); a bound below P-01 of what is
    # left is raised only beside another bound below it that pushes the same way (method §13), and G-23's is not below it
    b_all = makam_run(100000.0, 0.039, path, sell_after_months=6, counts=SELF)
    g20_7 = b_all['V'] - b['V']
    tie_7 = THETA / 100 * b['V']
    g20_7_text = (f'the G-20 bound, {f2(g20_7)}, is below P-01\'s {THETA}% of what is left, {f2(tie_7)}, alone, and a bound counts beside another '
                  f'only while it is itself below that, which G-23\'s is not, so no G-20' if g20_7 < tie_7 else
                  f'flag "it may leave more", G-20, by up to {f2(g20_7 / path.I(18))} in today\'s money')
    rows = [[s[0], f2(s[1]), f2(s[2]), f2(s[3]), f2(s[4]), f2(s[5]), f2(s[6])] for s in a['steps']]
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Price per 100 face = 100 / (1 + y)^(N/365), N = 365 days | {L("GOV-06")} | {f6(a["p"])} |\n'
        f'| 2 | Buy at issue: trade value V and commission c with V + c = cash, c = max(20, 0.1% × V) (commission is a % of the trade) | {L("BRK-16")}; tariff from the scenario | see table |\n'
        f'| 3 | No custody fee on makam at a bank | {L("BRK-17", "BANK-18")} | 0 |\n'
        f'| 4 | At redemption the discount (face − price paid) is interest, taxed and withheld at 15%. Purchase commission is not deducted (no rule says either way; G-39) | {L("TXI-01", "TXI-11", "TXI-09")} | see table |\n'
        f'| 5 | Net proceeds buy the next 365-day series; no sale commission at redemption (scenario) | {L("GOV-23")} | see table |\n'
        f'| 6 | 15% used; the 2025 guide\'s 20% line conflicts (flag) | {L("TXI-11")} (TXI OQ3) | flag |\n\n'
        + table(['Series', 'Trade value', 'Commission', 'Face', 'Discount', 'Tax 15%', 'Cash at redemption'], rows)
        + f'\n\nResult: V_T = {f2(a["V"])}; real V_T/I_24 = {f2(a["real_V"])}; fees (commissions) {f2(a["fees"])}; tax during {f2(a["tax"])} (the second series is taxed at redemption on the exit day); tax at exit 0 beyond that.'
    )
    section('S06', 'Makam rolled yearly', 'computed', body,
            f'Real V_T/I_T = {f2(a["real_V"])}; nominal V_T = {f2(a["V"])}; fees: trade {f2(a["fees"])}, custody 0; tax on the discount {f2(a["tax"])} (15% at each redemption; the month-24 one falls on the exit day); flag "makam rate conflict 15/20%, TXI OQ3"; {g23_6}.')
    ps, gross, cs, gain, t2 = b['sale']
    rows = [[s[0], f2(s[1]), f2(s[2]), f2(s[3]), f2(s[4]), f2(s[5]), f2(s[6])] for s in b['steps']]
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Series 1 as S06 | {L("GOV-06", "TXI-11")} | see table |\n'
        f'| 2 | Sale price of series 2 after 6 months at the unchanged 3.9% yield: N_remaining/365 taken as 0.5 (grid) | {L("GOV-06")}; Q22 | price {f6(ps)} |\n'
        f'| 3 | Gross sale value; sell commission max(20, 0.1%) | {L("BRK-16")} | gross {f2(gross)}, commission {f2(cs)} |\n'
        f'| 4 | Sale before redemption: capital gain at up to 15%, whole gain treated as real; the cost is series 2\'s price paid and the consideration the sale price: the bank withholds, and no document of the bank confirms that its withholding counts a commission (G-20) | {L("TXI-12", "TXS-03", "TXS-06")}, TXS OQ12; method G-20 (TXS OQ12) | gain {f2(gain)}, tax {f2(t2)} |\n'
        f'| 5 | Interest/capital split of the sale price is open but both are 15% | {L("TXI-12")} (TXI OQ3, OQ5) | no effect |\n\n'
        + table(['Series', 'Trade value', 'Commissions', 'Face', 'Discount / gain', 'Tax 15%', 'Cash'], rows)
        + f'\n\nResult: V_T = {f2(b["V"])}; real V_T/I_18 = {f2(b["real_V"])}; fees {f2(b["fees"])}; tax {f2(b["tax"])}.'
    )
    section('S07', 'Makam sold before redemption', 'computed', body,
            f'Real V_T/I_T = {f2(b["real_V"])}; nominal V_T = {f2(b["V"])}; fees: trade {f2(b["fees"])}, custody 0; tax during {f2(a["steps"][0][5])} (series 1 discount); tax at exit {f2(t2)} (15% of the sale gain, no commission counted in the bank\'s withholding, G-20); {g20_7_text}; {g23_7}. Subject to Q22 (days to redemption at the sale).')
    return a


def bond_run(T, cash, coupon, path, linked, coupon_tax, rate_exit=None, counts=WITHHELD, surtax_rate=0.0):
    """`surtax_rate`: the share of a year's coupons the surtax takes (F-43), paid at the year's close by removing units oldest first, as
    custody is, and at the horizon off the sale's cash. Each removal is a sale for tax (F-08 step 5): at par, or at the index for a linked
    series, it gains nothing, and where the gain counts the purchase commission it leaves a loss, set against that year's coupons through the
    return (TXI-17 (a)), the rest left unused; the exit year's join the exit sale's."""
    spec = {'pct': 0.002, 'min': 30.0}
    cust = {'pct': 0.001, 'min': 10.0}
    rate_exit = (0.25 if linked else 0.15) if rate_exit is None else rate_exit

    def price(m):
        return path.I(m) if linked else 1.0  # per 1 face, base index I_0

    lots = []  # [face, cost, J, purchase commission]
    fees = defaultdict(float)
    deductible = defaultdict(float)
    tax_during = 0.0
    coupons = []

    wait = {'cash': 0.0}

    def buy(c, m):
        """An order with `c` and the cash waiting; cash too little to pay its commission places none and waits for the next (F-12)."""
        total = c + wait['cash']
        v, cm = solve_buy(total, spec)
        if not v > 0:
            wait['cash'] = total
            return
        wait['cash'] = 0.0
        fees['trade'] += cm
        lots.append([v / price(m), v, path.I(m), cm])

    def cost(lot):
        return lot[1] + (lot[3] if counts[0] else 0.0)  # TXS-06: the purchase commission where counted

    yr = {'gains': 0.0}
    sales = {'gain': 0.0, 'loss_unused': 0.0, 'back': 0.0}

    def remove(amount, m):
        """A sale of `amount` of units at price(m), oldest first: its gain, nominal on an unlinked bond, real with the fall's cap on a
        linked one and a loss measured in nominal terms (TXS-02), joins its year's. Such a sale never gains, so it withholds nothing."""
        need = amount / price(m)
        real = nominal = 0.0
        for lot in lots:
            if need <= 1e-15:
                break
            u = min(lot[0], need)
            share = u / lot[0]
            cons, c = u * price(m), cost(lot) * share
            real += lot_real(cons, c, lot[2], path.I(m)) if linked else cons - c
            nominal += cons - c
            lot[1] -= lot[1] * share
            lot[3] -= lot[3] * share
            lot[0] -= u
            need -= u
        g = real if real >= 0 else min(0.0, max(real, nominal))
        assert g <= 1e-9
        yr['gains'] += g
        sales['gain'] += g

    def take(amount, m):
        year = (m - 1) // 12 + 1
        fees['custody'] += amount
        if counts[2]:  # TXS-06: the year's custody off its gain where the computation counts it
            deductible[year] += amount
        remove(amount, m)

    buy(cash, 0)
    last_coupon_net = 0.0
    surtax_paid = []
    surtax_at_exit = 0.0
    for m in range(1, T + 1):
        if m % 12 == 0:
            face = sum(l[0] for l in lots)
            cp = coupon * face * (path.I(m) if linked else 1.0)
            tx = coupon_tax * cp
            tax_during += tx
            coupons.append((m, cp, tx))
            if m < T:
                buy(cp - tx, m)
            else:
                last_coupon_net = cp - tx
        if m % 3 == 0:
            val = sum(l[0] for l in lots) * price(m)
            take(max(cust['min'], cust['pct'] * val), m)
        if m % 12 == 0 and surtax_rate > 0:
            # F-43: the year's surtax on its coupons, settled through the return at the year's close and paid out of the account
            st = surtax_rate * sum(cp for (mm, cp, tx) in coupons if mm == m)
            tax_during += st
            surtax_paid.append((m, st))
            if m < T:
                remove(st, m)
            else:
                surtax_at_exit = st
        if m % 12 == 0 and m < T:
            # TXI-17 (a): the year's loss on its sales against the same bond's coupons of that year, through the return; their tax on the
            # part it covers comes back at the year's close and is bought back; the rest is left unused
            loss_y = max(0.0, -yr['gains'])
            loss_y = 0.0 if loss_y < 0.005 else loss_y  # none under an agora, as the exit's
            cp_y = sum(cp for (mm, cp, tx) in coupons if mm == m)
            used = min(loss_y, cp_y)
            back_y = coupon_tax * used
            tax_during -= back_y
            sales['back'] += back_y
            sales['loss_unused'] += loss_y - used
            if back_y > 0:
                buy(back_y, m)
            yr['gains'] = 0.0
    year = (T - 1) // 12 + 1
    face = sum(l[0] for l in lots)
    gross = face * price(T)
    c = comm_of(gross, spec)
    fees['trade'] += c
    ded = deductible[year]
    cons = gross - (c if counts[1] else 0.0)  # TXS-06: less the sale's commission where counted
    nominal = cons - sum(cost(l) for l in lots)
    if linked:
        before = sum(lot_real(l[0] * price(T) * cons / gross, cost(l), l[2], path.I(T)) for l in lots)
    else:
        before = nominal
    # the exit year's sales during the run are one base with the exit sale's (F-08 step 5)
    base = (before if before >= 0 else min(0.0, max(before, nominal))) + yr['gains']
    # TXS-06: the year's fees come off the gain only up to it; fees past it as a loss are open (s.92(א)(5), TX2 OQ11)
    real = base - min(ded, max(0.0, base))
    tax_exit = rate_exit * max(0.0, real)
    # a capital loss is measured in nominal terms only, after the fall's cap (TXS-02; circular 10/2025 s.2.1), none under an agora
    own = before if before >= 0 else min(0.0, max(before, nominal))
    loss = max(0.0, -(own + yr['gains']))
    loss = 0.0 if loss < 0.005 else loss
    # TXI-17 (a): the loss is set against the same bond's coupons of the exit year through the return (A-14),
    # their tax on the part it covers coming back
    exit_coupon = sum(cp for (mm, cp, tx) in coupons if (mm - 1) // 12 + 1 == year)
    offset = min(loss, exit_coupon)
    back = coupon_tax * offset
    tax_during -= back
    V = gross - c - tax_exit + last_coupon_net + back - surtax_at_exit + wait['cash']
    return {'V': V, 'real_V': V / path.I(T), 'fees': dict(fees), 'tax_during': tax_during,
            'tax_exit': tax_exit, 'real_gain': real, 'coupons': coupons, 'gross': gross,
            'exit_comm': c, 'ded': ded, 'face': face, 'loss': loss, 'loss_offset': offset, 'surtax': surtax_paid,
            'sales_gain': sales['gain'], 'sales_back': sales['back'], 'sales_loss_unused': sales['loss_unused']}


def bond_taxes(r, T):
    """G-23: a bond run's taxes by grid year, each year's coupon tax, and in the exit year the tax on the gain less what the sale's loss
    takes back from that year's coupons (TXI-17 (a)). For a run with no surtax."""
    year = (T - 1) // 12 + 1
    return [((m - 1) // 12 + 1, tx) for m, cp, tx in r['coupons']] + [(year, r['tax_exit'] - r['loss_offset'] * (r['coupons'][-1][2] / r['coupons'][-1][1]))]


def s08_s09_s10():
    p3 = Path(0.03)
    r8 = bond_run(36, 100000.0, 0.0375, p3, False, 0.15)
    rows = [[m // 12, f2(cp), f2(tx)] for m, cp, tx in r8['coupons']]
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Buy at price 100: trade value V, commission max(30, 0.2% × V), V + c = 100,000 | {L("BRK-16")} | V = {f2(100000 / 1.002)} |\n'
        f'| 2 | Coupon 3.75% of face once a year (scenario input; the coupon frequency of fixed-rate bonds is not sourced, D4) | {L("GOV-13")} (GOV OQ4) | see table |\n'
        f'| 3 | Coupon on an unlinked bond: 15% of the nominal coupon, withheld | {L("TXI-15", "TXI-03", "TXI-09")} | see table |\n'
        f'| 4 | Net coupons at months 12 and 24 bought back at 100 (new lots, commission min 30); the month-36 coupon is paid out | method F-25 convention; {L("BRK-16")} | — |\n'
        f'| 5 | Custody 0.1% of market value per quarter, min 10, taken from the holding (units leave with their cost) | {L("BRK-16")}; convention C9 | Σ {f2(r8["fees"]["custody"])} |\n'
        f'| 6 | Exit: sold at 100 (A-27 = 0); gain on unlinked bond taxed at up to 15%, whole gain real; the bank\'s withholding counts no commission and no exit-year custody (TXS OQ12, method G-20) | {L("TXI-12", "TXS-03", "TXS-06")} | gain {f2(r8["real_gain"])} → tax {f2(r8["tax_exit"])} |\n\n'
        + table(['Year', 'Coupon', 'Tax 15%'], rows)
        + f'\n\nResult: V_T = {f2(r8["V"])}; real V_T/I_36 = {f2(r8["real_V"])}; fees: trade {f2(r8["fees"]["trade"])}, custody {f2(r8["fees"]["custody"])}; tax during {f2(r8["tax_during"])}; tax at exit {f2(r8["tax_exit"])}.'
    )
    section('S08', 'Unlinked fixed-rate government bond', 'computed', body,
            f'Real V_T/I_T = {f2(r8["real_V"])}; nominal V_T = {f2(r8["V"])}; fees: trade {f2(r8["fees"]["trade"])}, custody {f2(r8["fees"]["custody"])}; tax during {f2(r8["tax_during"])} (15% of coupons); tax at exit {f2(r8["tax_exit"])} (gain ≤ 0); {g23_tax(g23_bound(bond_taxes(r8, 36), 0.03), r8["V"])}. Subject to D4.')

    r9 = bond_run(36, 100000.0, 0.019, p3, True, 0.25)
    rows = [[m // 12, f2(cp), f2(tx)] for m, cp, tx in r9['coupons']]
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Principal and coupon linked to CPI up or down; coupon once a year | {L("GOV-11", "GOV-12")} | — |\n'
        f'| 2 | Price = 100 × I_m (base index at purchase I_0; A-27 = 0) | {L("GOV-11")}; F-03 grid | — |\n'
        f'| 3 | Coupon = 1.9% × face × I_m; taxed at 25% as real interest on a fully linked asset (linkage of principal exempt) | {L("TXI-14", "TXI-05", "TXI-02", "TXI-09")} | see table |\n'
        f'| 4 | Net coupons at months 12, 24 reinvested at 100 × I_m | {L("BRK-16")} | — |\n'
        f'| 5 | Custody as S08 on market value | {L("BRK-16")} | Σ {f2(r9["fees"]["custody"])} |\n'
        f'| 6 | Exit: real gain per lot = sale value − cost × I_36/I_buy; the bank\'s withholding counts no commission and no exit-year custody (TXS OQ12, method G-20); up to 25% | {L("TXI-14", "TXG-12", "TXS-06")} | real gain {f2(r9["real_gain"])} → tax {f2(r9["tax_exit"])} |\n\n'
        + table(['Year', 'Indexed coupon', 'Tax 25%'], rows)
        + f'\n\nResult: V_T = {f2(r9["V"])}; real {f2(r9["real_V"])}; fees: trade {f2(r9["fees"]["trade"])}, custody {f2(r9["fees"]["custody"])}; tax during {f2(r9["tax_during"])}; tax at exit {f2(r9["tax_exit"])}.  \n'
        'Reading used in step 3: the whole indexed coupon is "profit above the rise in the index" (TXI-05 guide wording); the rule base does not split linkage on the coupon itself.'
    )
    section('S09', 'CPI-linked government bond', 'computed', body,
            f'Real V_T/I_T = {f2(r9["real_V"])}; nominal V_T = {f2(r9["V"])}; fees: trade {f2(r9["fees"]["trade"])}, custody {f2(r9["fees"]["custody"])}; tax during {f2(r9["tax_during"])} (25% of indexed coupons); tax at exit {f2(r9["tax_exit"])}; {g23_tax(g23_bound(bond_taxes(r9, 36), 0.03), r9["V"])}.')

    pm = Path(-0.01)
    r10 = bond_run(36, 100000.0, 0.019, pm, True, 0.25)
    # G-20: the same run with every commission and the exit-year custody counted, as where the person reports the gain: the commissions
    # make a loss, which the exit year's coupons take through the return (TXI-17 (a)), so the tax could be lower by their tax on it
    r10all = bond_run(36, 100000.0, 0.019, pm, True, 0.25, counts=SELF)
    g20_10 = (r10['tax_exit'] + r10['tax_during']) - (r10all['tax_exit'] + r10all['tax_during'])
    # the run says it only where the bound is at least P-01 of what is left (method §13, as the site's runs hold it)
    shows_g20 = g20_10 >= THETA / 100 * r10['V']
    g20_text = (f'flag "it may leave more", G-20, by up to {f2(g20_10 / pm.I(36))} in today\'s money' if shows_g20 else
                f'the bound, {f2(g20_10 / pm.I(36))} in today\'s money, is below P-01\'s {THETA}% of what is left, so no G-20')
    rows = [[m // 12, f2(cp), f2(tx)] for m, cp, tx in r10['coupons']]
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | π = −1%: principal and coupon are reduced with the index, no floor | {L("GOV-12", "GOV-11")} | I_36 = {f6(pm.I(36))} |\n'
        f'| 2 | The reduced coupon is still taxed in full at 25%; interest and linkage are separate incomes (Supreme Court, applied here by analogy from an FX-linked deposit) | {L("TXI-25", "TXI-14")} | tax during {f2(r10["tax_during"])} |\n'
        f'| 3 | The negative linkage on the principal is not offset: a positive linkage would have been exempt | {L("TXI-25", "TXI-05")} | no loss carried |\n'
        f'| 4 | Exit at indexed par: the CPI fell, so each lot\'s inflationary amount is 0 and its nominal loss counts only beyond the fall, which here takes it all, and the bank\'s withholding counts no commission and no exit-year custody (TXS OQ12, method G-20) → no loss and no exit tax | {L("TXS-02", "TXI-12", "TXS-17")} | gain {f2(r10["real_gain"])}, tax at exit {f2(r10["tax_exit"])} |\n'
        f'| 5 | Counted, as where the person reports the gain, the commissions would leave losses in nominal terms after the fall\'s cap, at the sales of units that paid custody (method F-08 step 5) and at the exit, each year\'s set against its coupon through the return (TXI-17 (a)): {f2(r10all["sales_back"])} of the tax of years 1 and 2 back, and in year 3 a loss of {f2(r10all["loss"])}, the exit\'s and that year\'s custody sales\'; the tax could be lower by up to {f2(g20_10)}, {f2(g20_10 / pm.I(36))} in today\'s money, against P-01\'s {THETA}% of what is left, {f2(THETA / 100 * r10["V"])} | {L("TXI-17", "TXS-02")}; method G-20, §13 | {"flag G-20" if shows_g20 else "no flag"} |\n\n'
        + table(['Year', 'Indexed coupon', 'Tax 25%'], rows)
        + f'\n\nResult: V_T = {f2(r10["V"])}; real {f2(r10["real_V"])}; fees: trade {f2(r10["fees"]["trade"])}, custody {f2(r10["fees"]["custody"])}.'
    )
    section('S10', 'CPI-linked bond under deflation', 'computed', body,
            f'Real V_T/I_T = {f2(r10["real_V"])}; nominal V_T = {f2(r10["V"])}; fees: trade {f2(r10["fees"]["trade"])}, custody {f2(r10["fees"]["custody"])}; tax during {f2(r10["tax_during"])} (25% of the reduced coupons, TXI-25); tax at exit {f2(r10["tax_exit"])}; no loss is left, so no G-07; {g20_text}; {g23_tax(g23_bound(bond_taxes(r10, 36), -0.01), r10["V"])}. The run reads a year after 2027 at a falling CPI, and what a fall does to the s.120ב amounts is open (TXG OQ17, method F-119) between three readings (lowered, held, carried); the income in the scenario never reaches the amounts under any of them, so every reading gives these figures and the run carries the flag TXG-OQ17.')
    return r8


def mmf_daily(T, now, monthly, path, boi, delta, real=True):
    sec = Sec(path, delta=delta)
    sched = contrib_schedule(T, now, monthly, path, real)
    snaps = run_sec2(sec, T, sched, mrate(boi))
    out = sec.liquidate(T)
    return sec, snaps, out


def s11_s13_s37():
    path = Path(0.03)
    sec, snaps, out = mmf_daily(24, 50000.0, 1000.0, path, 0.0325, 0.0018)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Gross return of a daily money-market fund: the BoI rate, as the regulator describes these funds (proxy) | {L("MF-34")} | g = {f6(mrate(0.0325))} |\n'
        f'| 2 | Fund fees (management 0.16% + trustee 0.02%) are deducted inside the price: δ/12 a month | {L("MF-16", "MF-20")} | δ = 0.18% |\n'
        f'| 3 | No commission at a bank under a distribution agreement; no custody on money-market funds at a bank | {L("MF-26", "BRK-17")} | 0 |\n'
        f'| 4 | Exempt fund: nothing while holding | {L("TXS-12", "TXS-08")} | 0 |\n'
        f'| 5 | Exit: 25% of the real gain, lots FIFO, inflationary amount = cost × (I_T/I_buy − 1) | {L("TXS-12", "TXS-09", "TXS-06", "TXG-12")} | real gain {f2(out["real_gain"])} → tax {f2(out["tax"])} |\n\n'
        + year_table(snaps)
        + f'\n\nResult: V_T = {f2(out["V"])}; real {f2(out["real_V"])}; fund fees {f2(sec.fees["fund"])}; tax at exit {f2(out["tax"])}; lots with negative real gain: {out["neg_real_lots"]}.'
    )
    section('S11', 'Daily money-market fund at a bank', 'computed', body,
            f'Real V_T/I_T = {f2(out["real_V"])}; nominal V_T = {f2(out["V"])}; paid in {f2(sec.invested)}; fees: fund (δ) {f2(sec.fees["fund"])}, trade 0, custody 0; tax during 0; tax at exit {f2(out["tax"])} (25% of real gain {f2(out["real_gain"])}). Subject to Q1.')

    # S13 taxable money-market fund
    sec13 = Sec(path, delta=0.0018)
    sched = contrib_schedule(24, 50000.0, 1000.0, path, True)
    g = mrate(0.0325)
    fund_tax = 0.0
    snaps13 = []
    for m in range(1, 25):
        for cash, jm in sched.get(m, []):
            sec13.buy(cash, jm)
        fund_tax += sec13.value() * 0.15 * g
        sec13.fees['fund'] += sec13.value() * 0.0018 / 12
        sec13.P *= (1.0 + g - 0.0018 / 12 - 0.15 * g)
        if m % 12 == 0:
            snaps13.append({'m': m, 'B': sec13.value(), 'in': sec13.invested, 'fees': sec13.fees['fund'],
                            'tax_during': fund_tax, 'real_B': sec13.value() / path.I(m)})
    V13 = sec13.value()
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Taxable fund: the fund pays tax at individual rates on its income; the holder pays nothing on sale or distributions; a loss cannot be offset | {L("TXS-11", "TXS-24")} | — |\n'
        f'| 2 | Fund-level rate on unlinked shekel interest: 15% of nominal interest (derived in the rule file, not stated by the Tax Authority) | {L("TXS-11", "TXS-12")} | 15% × g each month |\n'
        f'| 3 | Monthly NAV growth = g − δ/12 − 0.15 × g (tax on gross interest; whether fees are deductible at fund level is not in the rule base, Q11) | as above | — |\n'
        f'| 4 | Holder exit tax 0 | {L("TXS-11")} | 0 |\n\n'
        + year_table(snaps13)
        + f'\n\nResult: V_T = {f2(V13)}; real {f2(V13 / path.I(24))}; fund-level tax borne {f2(fund_tax)}.'
    )
    section('S13', 'Taxable shekel money-market fund (derived)', 'computed', body,
            f'Real V_T/I_T = {f2(V13 / path.I(24))}; nominal V_T = {f2(V13)}; fees: fund (δ) {f2(sec13.fees["fund"])}; fund-level tax borne {f2(fund_tax)} (inside the price); holder tax during 0, at exit 0; label "derived, TXS-12(b)"; loss not offsettable (TXS-11). Subject to Q11.')

    # S37 negative real gain
    sec37, snaps37, out37 = mmf_daily(24, 100000.0, 0.0, path, 0.01, 0.0018)
    nominal = out37['V'] + out37['tax'] - 100000.0
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | As S11 with BoI 1%: g = 1.01^(1/12) − 1, δ = 0.18% | {L("MF-34", "MF-16")} | g = {f6(mrate(0.01))} |\n'
        f'| 2 | Real gain = gain − inflationary amount; tax 25% of real gain; a negative real gain gives no tax | {L("TXS-09", "TXS-02", "TXG-12")} | real {f2(out37["real_gain"])} |\n'
        f'| 3 | The nominal gain is positive, so the CPI rise above it is exempt and no capital loss arises: a capital loss is measured in nominal terms only | {L("TXG-12", "TXS-02")} | flag |\n'
    )
    section('S37', 'Negative real gain', 'computed', body,
            f'Real V_T/I_T = {f2(out37["real_V"])}; nominal V_T = {f2(out37["V"])}; nominal gain {f2(nominal)} (positive); real gain {f2(out37["real_gain"])} (negative); tax 0; fees: fund {f2(sec37.fees["fund"])}; flag "real loss not carried, G-07".')


def s12():
    path = Path(0.03)
    sec = Sec(path)
    sec.buy(100000.0, 0)
    g = mrate(0.0357)
    for m in range(1, 13):
        sec.grow(g)
    out = sec.liquidate(12)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Expected yield is net of fund fees, before tax: g = 1.0357^(1/12) − 1, δ = 0 | {L("MF-37")} | g = {f6(g)} |\n'
        f'| 2 | Liquidity only on fixed dates; 3-month dates → the last fixed date before month 14 is month 12 | {L("MF-35")} | exit month 12 |\n'
        f'| 3 | Exempt fund: 25% of real gain at exit | {L("TXS-12", "TXS-09")} | tax {f2(out["tax"])} |\n'
        f'| 4 | No bank commission | {L("MF-26")} | 0 |\n'
    )
    section('S12', 'Renewable money-market fund, quarterly dates', 'computed', body,
            f'Exit at month 12: nominal V = {f2(out["V"])}; real V/I_12 = {f2(out["real_V"])} (V/I_14 = {f2(out["V"] / path.I(14))} if the 2 idle months are counted, Q4); fees 0 (inside the yield); tax at exit {f2(out["tax"])}. Subject to Q4.')


def etf_sec(path, index='I', delta=0.011085, spread=0.0005,
            comm={'pct': 0.003, 'min': 25.0}, custody={'pct': 0.0015, 'min': 15.0}, fx=0.0,
            fixed_month=0.0, mgr_fee=0.0, rate=0.25):
    return Sec(path, index=index, delta=delta, spread=spread, comm=comm, custody=custody, fx=fx,
               fixed_month=fixed_month, mgr_fee=mgr_fee, rate=rate)


def run_etf(T, now, monthly, r, pi, real=True, f=0.0, orders=1, rate=0.25, **kw):
    path = Path(pi, f)
    sec = etf_sec(path, rate=rate, **kw)
    sched = contrib_schedule(T, now, monthly, path, real, orders=orders)
    snaps = run_sec2(sec, T, sched, mrate(r))
    out = sec.liquidate(T)
    return sec, snaps, out, path


def etf_steps(delta_txt, comm_txt, cust_txt, spread_txt, index_txt, extra=''):
    return (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Gross return of the exposure g = (1 + r_g)^(1/12) − 1 (A-01 entered) | method A-01 (input) | — |\n'
        f'| 2 | Fund costs inside the price, δ/12 a month: {delta_txt} | {L("ETF-13", "ETF-14", "MF-16")} | — |\n'
        f'| 3 | Each contribution is one order: trade value V and commission c with V + c = cash, c = {comm_txt} | {L("BRK-16")} | — |\n'
        f'| 4 | Bought at the ask: NAV × (1 + half-spread {spread_txt}); the price paid is the cost basis. The bank withholds the tax, and no document of the bank confirms that its withholding counts a commission, so the gain counts none (G-20) | {L("ETF-06", "ETF-07", "TXG-12", "TXS-06")}, TXS OQ12; method G-20 (TXS OQ12) | — |\n'
        f'| 5 | Custody {cust_txt} of market value at each quarter end, taken from the holding by a sale of units at the bid, NAV less the half-spread, oldest first and with no commission counted: a sale for tax, its real gain (the fall\'s cap; a loss measured in nominal terms) one base with the year\'s other such sales, 25% of it withheld that year, and the tax itself paid by selling more units (method F-08 step 5); a year that ends in a loss leaves it unused | {L("BRK-16", "TXS-02", "TXS-05", "TXS-18")}; convention C9 | — |\n'
        f'| 6 | Exit: sell at the bid, commission on the gross sale; consideration = gross sale value (no commission off it, as step 4) | {L("BRK-16", "TXG-12", "TXS-06")} | — |\n'
        f'| 7 | Real gain per lot = sale value − cost × J_T/J_buy, index J = {index_txt}; FIFO; the exit year\'s custody and account fees deducted once where the gain counts them, and the banks here withhold and confirm none (TXS OQ12, method G-20) | {L("TXS-06", "TXG-12", "TXS-02")} | — |\n'
        f'| 8 | Tax 25% of the exit year\'s real gain, the sale\'s and its custody sales\', withheld by the bank (under 60: 25% binds), less what those sales withheld | {L("TXS-13", "TXS-09", "TXS-05", "TXG-08")} | — |\n'
        + extra
    )


def fees_line(sec, out):
    f = sec.fees
    return (f'trade {f2(f["trade"] + out["exit_commission"])}, spread {f2(f["spread"] + out["exit_spread"])}, '
            f'custody {f2(f["custody"])}, fund (δ) {f2(f["fund"])}'
            + (f', FX {f2(f["fx"] + out["exit_fx"])}' if (f["fx"] or out["exit_fx"]) else '')
            + (f', account {f2(f["fixed"])}' if f["fixed"] else '')
            + (f', IRA manager {f2(f["manager"])}' if f["manager"] else ''))


def s14_s15_s16():
    sec, snaps, out, path = run_etf(60, 20000.0, 2000.0, 0.06, 0.025)
    body = (etf_steps('fixed 0.80% + variable 0.30% + trustee 0.0085% = 1.1085% (tracking difference 0)',
                      'max(25, 0.3% × V)', '0.15% (min 15)', '0.05%', 'CPI (shekel fund, not a foreign-investment fund, TXS-14)')
            + '\n' + year_table(snaps) + '\n\n'
            + f'Exit: gross sale {f2(out["gross_or_B"])}, commission {f2(out["exit_commission"])}, spread {f2(out["exit_spread"])}, '
              f'exit-year custody deducted {f2(out["deductible_exit_year"])}, real gain {f2(out["real_gain"])}, tax {f2(out["tax"])}.  \n'
            + f'Result: V_T = {f2(out["V"])}; real {f2(out["real_V"])}.')
    section('S14', 'Israeli accumulating ETF on a foreign index, bank brokerage', 'computed', body,
            f'Real V_T/I_T = {f2(out["real_V"])}; nominal V_T = {f2(out["V"])}; paid in {f2(sec.invested)}; fees: {fees_line(sec, out)}; tax during {f2(sec.tax_during)} (withheld at the sales of units that paid custody); tax at exit {f2(out["tax"])} (real gain {f2(out["real_gain"])}, the exit year\'s custody sales {f2(out["sales_gain_exit_year"])}); {g23_tax(g23_bound(out['taxes'], 0.025), out["V"])}. Subject to Q1, Q2.')

    s15, sn15, o15, _ = run_etf(60, 20000.0, 2000.0, 0.06, 0.025, delta=0.0002, spread=0.0,
                                comm={'pct': 0.001, 'min': 10.0})
    body = (etf_steps('trustee 0.02% (manager 0%)', 'max(10, 0.1% × V) (bank mutual-fund line; a distributor may charge only a transaction fee on tracking funds, MF-26)',
                      '0.15% (min 15)', '0 (no exchange trade)', 'CPI', extra=f'| 9 | No distribution fee on tracking funds; order through the distributor | {L("MF-25", "MF-11", "MF-26")} | — |\n')
            + '\n' + year_table(sn15) + '\n\n'
            + f'Result: V_T = {f2(o15["V"])}; real {f2(o15["real_V"])}; tax {f2(o15["tax"])}.')
    section('S15', 'Israeli open tracking fund, same index, no trading costs', 'computed', body,
            f'Real V_T/I_T = {f2(o15["real_V"])}; nominal V_T = {f2(o15["V"])}; fees: {fees_line(s15, o15)}; tax during {f2(s15.tax_during)} (withheld at the sales of units that paid custody); tax at exit {f2(o15["tax"])}; {g23_tax(g23_bound(o15['taxes'], 0.025), o15["V"])}. Subject to Q1, Q2.')

    # S16 TASE-registered foreign fund, FX index
    s16, sn16, o16, p16 = run_etf(60, 100000.0, 0.0, 0.06, 0.025, f=0.01, index='X', delta=0.0007 + 0.0023,
                                  spread=0.0, custody={'pct': 0.0015, 'min': 0.0})
    body = (etf_steps('fixed fee 0.07% + fund-level withholding drag 0.23% (A-11 = 1.5% × 15%, TXF-16)', 'max(25, 0.3% × V)',
                      '0.15% (no minimum given, Q21)', '0 (not given; A-08 default)', 'the exchange rate X_m = 1.01^(m/12): 90% test met (TXF-04)',
                      extra=f'| 9 | Fund-level foreign withholding is a cost inside the fund, not creditable | {L("TXF-16", "TXF-06")} | — |\n'
                            f'| 10 | Accumulating foreign fund: no Israeli rule taxes undistributed income of a non-controlling holder, so tax falls only at sale. No Tax Authority statement was found (Chrome search, 2026-10-22); one secondary source agreed (no longer cited since 2026-11-07); the law implies it → computes, labelled "reading" | {L("TXF-11")} (TXF OQ1) | reading |\n')
            + '\n' + year_table(sn16) + '\n\n'
            + f'Under the TXF-11 reading: real gain vs X {f2(o16["real_gain"])}, tax {f2(o16["tax"])}, V_T {f2(o16["V"])}, real {f2(o16["real_V"])}.')
    section('S16', 'TASE-registered foreign fund (קרן חוץ), FX index for tax', 'computed', body,
            f'Real V_T/I_T = {f2(o16["real_V"])}; nominal V_T = {f2(o16["V"])}; fees: {fees_line(s16, o16)}; tax during {f2(s16.tax_during)} (withheld at the sales of units that paid custody); tax at exit {f2(o16["tax"])} (25% of the real gain vs the exchange rate, {f2(o16["real_gain"])}, with the exit year\'s custody sales {f2(o16["sales_gain_exit_year"])}, less what they withheld); label "reading: tax only at sale, by implication from the law, not confirmed by the Tax Authority" (TXF-11; "secondary source" until 2026-11-07, when its secondary source stopped being cited); row "listed, not ranked"; {g23_tax(g23_bound(o16['taxes'], 0.025), o16["V"])}. Subject to Q21.')
    return out


# --------------------------------------------------------------------------
# Part B
# --------------------------------------------------------------------------

def kgl_schedule(T, now, monthly, path, real=True):
    s = defaultdict(list)
    if now:
        s[1].append((now, 0))
    for m in range(1, T + 1):
        if monthly:
            s[m].append((monthly * (path.I(m) if real else 1.0), m))
    return s


def ceiling_check(sched, T, cap=83641.0):
    years = defaultdict(float)
    for m, lst in sched.items():
        for a, _ in lst:
            years[(m - 1) // 12 + 1] += a
    return {y: (v, v <= cap) for y, v in sorted(years.items())}


def s20_s21_s22():
    path = Path(0.025)
    T = 60
    sched = kgl_schedule(T, 20000.0, 2000.0, path)
    res = run_provident(T, sched, 0.06, path, direct=0.0010, balfee=lambda m: 0.008)
    ex = kgl_exit(res, path, T)
    ceil = ceiling_check(sched, T)
    crows = [[y, f2(v), 'yes' if ok else 'NO'] for y, (v, ok) in ceil.items()]
    snaps = res['snaps']
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Deposits: 20,000 at t = 0 and 2,000 × I_m monthly; no deduction or credit | {L("TXK-01")} | Σ {f2(ex["dep_sum"])} |\n'
        f'| 2 | Annual ceiling 83,641 per person per calendar year, checked at deposit (figure is institution-strength) | {L("KGL-02", "KGL-03", "KGL-04", "TXK-02")} | all years within |\n'
        f'| 3 | Deposit fee 0% (cap 4%); balance fee 0.8%/12 of the month-end balance (cap 1.05%) | {L("PF-03", "KGL-15", "PF-02", "PF-09")} | — |\n'
        f'| 4 | Direct investment expenses 0.10% added to the balance fee, 0.10%/12 of the month-end balance (method F-15; D16 closed as immaterial) | {L("PF-10")} | — |\n'
        f'| 5 | No tax during | {L("TXK-03")} | 0 |\n'
        f'| 6 | Lump sum at exit: gains are interest income at up to 25%; managers withhold 25% of the real gain (deposits indexed from each deposit month); the real base is set by the law, primary, so no label | {L("TXK-05", "TXK-06", "TXK-07")} | real gain {f2(ex["real_gain"])} |\n'
        f'| 7 | No National Insurance or health contributions on the deemed interest, which is taxed under s.125C | {L("TXK-27")} | no flag |\n\n'
        + table(['Calendar year', 'Deposits', 'Within 83,641'], crows) + '\n\n'
        + year_table(snaps) + '\n\n'
        + f'Result: B_T = {f2(res["B"])}; 25% real: tax {f2(ex["tax25real"])}, V {f2(ex["V25"])}, real {f2(ex["realV25"])}.'
    )
    section('S20', 'Kupat gemel lehashkaa, list fees', 'computed', body,
            f'Real V_T/I_T = {f2(ex["realV25"])} with 25% of the real gain (no label); nominal V_T = {f2(ex["V25"])}; gross balance {f2(res["B"])}; fees: balance {f2(res["fees"]["balance"])}, direct expenses {f2(res["fees"]["direct"])}, deposit 0; tax during 0; tax at exit {f2(ex["tax25real"])}; ceiling not reached in any year; no National Insurance on the gains (TXK-27); {g23_tax(g23_bound([(5, ex["tax25real"])], 0.025), ex["V25"])}. Subject to D15, Q1.')

    # G-23 on the accepted part, run for its year at S20's market and fees
    res21 = run_provident(12, kgl_schedule(12, 83641.0, 0.0, path), 0.06, path, direct=0.0010, balfee=lambda m: 0.008)
    ex21 = kgl_exit(res21, path, 12)
    g23_21 = g23_tax(g23_bound([(1, ex21["tax25real"])], 0.025), ex21["V25"])
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | One ceiling per person per calendar year across all managers: 83,641 in 2026 (institution sources only) | {L("KGL-02", "KGL-03", "TXK-02")} | 83,641 |\n'
        f'| 2 | Checked at deposit, not at year end | {L("KGL-04")} | — |\n'
        f'| 3 | Accepted = min(90,000, 83,641); excess routed to the next goal (D12) | {L("KGL-02")}; product D12 | accepted 83,641, routed {f2(90000 - 83641)} |\n'
        '| 4 | The value of the accepted part over 1 year is not asked for, and no market inputs are given | — | — |\n'
        f'| 5 | For G-23 alone, the accepted part run for its year at S20\'s market and fees: the exit tax {f2(ex21["tax25real"])} on what is left, {f2(ex21["V25"])} | {L("TXG-36", "TXG-05")}; method G-23, §13 | {"flag G-23" if g23_21 else "no flag"} |\n'
    )
    section('S21', 'Kupat gemel lehashkaa, ceiling breached', 'computed', body,
            f'83,641 accepted; {f2(90000.0 - 83641.0)} routed to the next goal; message shown. The 83,641 figure is institution-strength only (KGL-03; D15). Run for its year at S20\'s market and fees, {g23_21}.')

    res24 = run_provident(T, sched, 0.06, path, direct=0.0010, balfee=lambda m: 0.005 if m <= 24 else 0.0105)
    res60 = run_provident(T, sched, 0.06, path, direct=0.0010, balfee=lambda m: 0.005)
    e24 = kgl_exit(res24, path, T)
    e60 = kgl_exit(res60, path, T)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | As S20 with a 0.5% balance-fee discount; the scenario has it revert to 1.05% after 24 months | {L("KGL-16", "PF-02")} | — |\n'
        f'| 2 | A discount must last at least 5 years; the CMA circular covers kupat gemel lehashkaa (its scope excludes only sector and guaranteed-return funds). The bylaws\' 2 years is the replaced 2012 rule (checked 2026-10-22) | {L("PF-13", "KGL-16")} | 5 years |\n'
        f'| 3 | So inside the 60-month horizon the fee stays 0.5%; no PF-14 trigger (withdrawal, transfer, deposits stopping) occurs | {L("PF-13", "PF-14")} | B_T {f2(res60["B"])} |\n'
        f'| 3\' | For reference, reverting at month 24 as the scenario states would give B_T {f2(res24["B"])}; the rule does not allow it | {L("PF-13")} | flag |\n'
        f'| 4 | Exit tax as S20 | {L("TXK-07")} | — |\n'
    )
    section('S22', 'Kupat gemel lehashkaa, fee discount expiring', 'computed', body,
            f'Real V_T/I_T = {f2(e60["realV25"])} (25% real), nominal {f2(e60["V25"])}; balance fees {f2(res60["fees"]["balance"])}; tax at exit {f2(e60["tax25real"])}; {g23_tax(g23_bound([(5, e60["tax25real"])], 0.025), e60["V25"])}. The discount cannot revert inside 5 years (PF-13 covers kupat gemel lehashkaa), so the fee stays 0.5% for the whole 60 months; the scenario\'s 24-month reversion is not allowed by the rule (it would give real {f2(e24["realV25"])}). Subject to D15.')
    return ex


def hish_run(T, monthly, path, bal=0.006, direct=0.0011, r=0.06):
    s = defaultdict(list)
    for m in range(1, T + 1):
        s[m].append((monthly, m))
    return run_provident(T, s, r, path, direct=direct, balfee=lambda m: bal)


def s23_s24_s25_s26():
    path = Path(0.025)
    own = hish_run(84, 300.0, path)
    emp = hish_run(84, 900.0, path)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Employee deposit 2.5% × 12,000 = 300 from net salary, no deduction or credit; benefited (≤ 2.5% of determining salary) | {L("TXH-04", "TXH-08", "KH-04")} | 300/month nominal |\n'
        f'| 2 | Employer 7.5% × 12,000 = 900 ≤ 7.5% × 15,712: not taxed at deposit | {L("TXH-01", "TXH-02")} | 900/month |\n'
        f'| 3 | Balance fee 0.6% (cap 2%), no deposit fee; direct expenses 0.11% inside the return | {L("KH-22", "PF-06", "PF-10")} | — |\n'
        f'| 4 | No tax during | {L("TXH-18")} | 0 |\n'
        f'| 5 | Exit at month 84 > 6 years from the first payment date (clock from month 0 per the scenario): all exempt | {L("TXH-09", "KH-11")} | tax 0 |\n\n'
        'Own money:\n\n' + year_table(own['snaps']) + '\n\nEmployer line:\n\n' + year_table(emp['snaps'])
    )
    section('S23', 'Keren hishtalmut, employee, horizon past 6 years', 'computed', body,
            f'Own money (ranked): real V_T/I_T = {f2(own["B"] / path.I(84))}; nominal V_T = {f2(own["B"])}; paid in {f2(own["deposits"] and sum(d[0] for d in own["deposits"]))}; fees: balance {f2(own["fees"]["balance"])}, direct {f2(own["fees"]["direct"])}; tax 0. Employer line "only available here" (900/month): real {f2(emp["B"] / path.I(84))}, nominal {f2(emp["B"])}; both exempt at exit. Subject to Q1.')

    # S24
    own48 = hish_run(48, 300.0, path)
    s_stop = defaultdict(list)
    for m in range(1, 49):
        s_stop[m].append((300.0, m))
    own72_stop = run_provident(72, s_stop, 0.06, path, direct=0.0011, balfee=lambda m: 0.006)
    emp48 = hish_run(48, 900.0, path)
    gains = own48['B'] - 300.0 * 48
    t31 = 0.31 * gains
    emp_gains = emp48['B'] - 900.0 * 48
    emp_dep_tax = bracket_tax(144000 + 43200, [(84120, .10), (120720, .14), (228000, .20), (301200, .31), (560280, .35), (math.inf, .47)]) - bracket_tax(144000, BRK60)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Horizon 48 < 72 months: locked; listed, not ranked, valued at its first lawful exit date (month 72) | method B3; {L("TXH-09", "KH-10")} | — |\n'
        f'| 2 | Value at month 72: contributions stop at the goal\'s horizon (month 48), the balance grows to month 72 (product D16) | {L("TXH-09")} | {f2(own72_stop["B"])} (real {f2(own72_stop["B"] / path.I(72))}) |\n'
        f'| 3 | Opt-in early withdrawal at month 48: own deposits are not taxed again; gains are taxed at ordinary s.121 rates (s.125C(d)(5)); the fund withholds 47% and the excess is refunded (A-14) | {L("TXH-13", "TXH-15", "TXI-06")} | gains {f2(gains)} |\n'
        f'| 4 | Which schedule: the gains are interest income, not personal-effort income, so the s.121 schedule for passive income starts at 31% (salary 144,000 + gains stays below 301,200) | {L("TXG-03", "TXH-11")} | 31% → {f2(t31)} |\n'
        f'| 5 | Withholding 47% at payment, refund through a return | {L("TXH-15", "TXG-25")} | withheld {f2(0.47 * gains)} |\n'
        f'| 6 | Employer line on early withdrawal: benefited employer deposits (43,200) are work income when received, stacked on salary 144,000 → 20% band; their gains at 31% | {L("TXH-13", "TXH-01", "TXG-02", "TXG-03")} | tax on deposits {f2(emp_dep_tax)}, on gains {f2(0.31 * emp_gains)} |\n'
    )
    section('S24', 'Keren hishtalmut, horizon 4 years (locked, listed not ranked)', 'computed', body,
            f'(a) Listed, not ranked, "locked until month 72": value at month 72 = {f2(own72_stop["B"])} nominal, {f2(own72_stop["B"] / path.I(72))} real (deposits stop at month 48, product D16). Exempt then. (b) Opt-in at month 48: balance {f2(own48["B"])}, gains {f2(gains)}; tax at 31% (income not from personal effort, TXG-03) = {f2(t31)} → V = {f2(own48["B"] - t31)}, real {f2((own48["B"] - t31) / path.I(48))}; 47% withheld ({f2(0.47 * gains)}), difference refunded (A-14). Employer line (b): balance {f2(emp48["B"])}, tax on deposits {f2(emp_dep_tax)} + on gains {f2(0.31 * emp_gains)} (31%). NI and health on early-withdrawal gains not modelled (G-27). Subject to Q1.')

    # S25
    cap_sal = 15712.0
    emp_benef = 0.075 * cap_sal
    emp_excess = 0.075 * 20000 - emp_benef
    own_benef = 0.025 * cap_sal
    own_excess = 0.025 * 20000 - own_benef
    own_b = hish_run(84, own_benef, path)
    own_x = hish_run(84, own_excess, path)
    ex_own = kgl_exit(own_x, path, 84)
    own_V = own_b['B'] + own_x['B'] - ex_own['tax25real']
    empb = hish_run(84, emp_benef, path)
    empx = hish_run(84, emp_excess, path)
    ex_emp = kgl_exit(empx, path, 84)
    # the excess is salary in the year it is paid, taxed at that year's brackets (grown by π from 2028, TXG-09): 31% to 2029, 20% after
    dep_tax = sum(bracket_tax(240000 + 12 * emp_excess, sched_in(k, 0.025)) - bracket_tax(240000, sched_in(k, 0.025)) for k in range(1, 8))
    ni_health = 0.1217 * emp_excess * 84
    emp_net = empb['B'] + empx['B'] - ex_emp['tax25real'] - dep_tax - ni_health
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Determining salary capped at 15,712 a month | {L("TXH-02")} | — |\n'
        f'| 2 | Own deposit 2.5% × 20,000 = 500: benefited part {f2(own_benef)} (2.5% of 15,712), excess {f2(own_excess)} | {L("TXH-08")} | — |\n'
        f'| 3 | Gains on the excess own deposits: 25% of the real gain at withdrawal (two managers state this; institution) | {L("TXH-11")} | tax {f2(ex_own["tax25real"])} |\n'
        f'| 4 | Employer 7.5% × 20,000 = 1,500: benefited {f2(emp_benef)}; excess {f2(emp_excess)} is salary when paid | {L("TXH-01", "TXH-03")} | — |\n'
        f'| 5 | Income tax on the excess at the brackets of the year it is paid: salary 240,000 + {f2(12 * emp_excess)} a year is in the 31% band through 2029; from 2030 the 20% band\'s top, 228,000 grown by 2.5% a year from 2028 (frozen to 2027), passes it | {L("TXG-02", "TXH-03", "TXG-09", "TXG-06")} | {f2(dep_tax)} over 84 months |\n'
        f'| 6 | Employee NI and health on the excess at the full salary rate 12.17% (salary is above 7,703 a month); National Insurance\'s circular 1473 puts the excess in the base, so no label since 2026-11-07 (that it falls in the month paid is the rule base\'s inference, which does not move this figure: salary plus excess stays inside the full-rate band) | {L("TXG-35", "TXH-26", "TXH-01")} | {f2(ni_health)} over 84 months |\n'
        f'| 7 | Gains on the employer excess: 25% of the real gain at withdrawal (institution) | {L("TXH-11")} | tax {f2(ex_emp["tax25real"])} |\n'
        f'| 8 | Benefited parts exempt after 6 years | {L("TXH-09")} | 0 |\n'
    )
    section('S25', 'Keren hishtalmut, salary above the determining-salary cap', 'computed', body,
            f'Own money (500/month): real V_T/I_T = {f2(own_V / path.I(84))}, nominal {f2(own_V)}; benefited {f2(own_benef)}/month exempt, excess {f2(own_excess)}/month taxed 25% of its real gain at exit ({f2(ex_own["tax25real"])}, institution source). Employer line: gross {f2(empb["B"] + empx["B"])}; less tax on the excess at deposit {f2(dep_tax)} (31% to 2029, 20% after) and NI and health {f2(ni_health)} (12.17%), and 25% real on the excess gains at exit {f2(ex_emp["tax25real"])}: net {f2(emp_net)} nominal (deposit-time taxes subtracted at face value, as F-52). Subject to Q1.')



def pension_run(T, path, r, C, credit_year, depfee, ins, bal, employer_month=0.0):
    """`credit_year`: the credit of grid year k, a function of k (the caps move from 2028, TXG-09), or one figure for every year."""
    s_own = defaultdict(list)
    s_emp = defaultdict(list)
    for m in range(1, T + 1):
        k = (m - 1) // 12 + 1
        cy = credit_year(k) if callable(credit_year) else credit_year
        s_own[m].append((C * path.I(m) + cy / 12.0, m))
        if employer_month:
            s_emp[m].append((employer_month, m))
    own = run_provident(T, s_own, r, path, balfee=lambda m: bal, depfee=depfee, ins=ins)
    emp = run_provident(T, s_emp, r, path, balfee=lambda m: bal, depfee=depfee, ins=ins) if employer_month else None
    return own, emp


def s27_s28_s30():
    path = Path(0.02)
    salary = 10000.0
    E = min(12 * salary, 116400.0)
    cap = 0.07 * E
    existing = 0.06 * 12 * salary
    headroom = max(0.0, cap - max(existing, 0.0))
    # the credit is worth at most the year's tax before it, the existing deposits' credit taking it first (TXP-01, TXP OQ20);
    # the tax is at the brackets with no credit points (G-23)
    tax27 = bracket_tax(12 * salary)
    credit = min(0.35 * cap, tax27) - min(0.35 * existing, tax27)  # new deposits per year exceed the headroom

    def credit_k(k):
        """Grid year k's credit: the eligible-income cap 116,400 and the floor 2,268 are s.120ב amounts (TXP-02), indexed from 2028 at π,
        as are the brackets of the tax that caps it."""
        cap_k = max(indexed(2268.0, k, 0.02), 0.07 * min(12 * salary, indexed(116400.0, k, 0.02)))
        t = bracket_tax(12 * salary, sched_in(k, 0.02))
        return max(0.0, min(0.35 * cap_k, t) - min(0.35 * existing, t))
    def credit_floor_k(k):
        """G-23: grid year k's credit with the tax that caps it less the 2¼ credit points every resident has (TXG-36, TXG-05), the
        points grown with prices from 2028 as the brackets are, the salary held nominal."""
        cap_k = max(indexed(2268.0, k, 0.02), 0.07 * min(12 * salary, indexed(116400.0, k, 0.02)))
        t = max(0.0, bracket_tax(12 * salary, sched_in(k, 0.02)) - indexed(POINTS, k, 0.02))
        return max(0.0, min(0.35 * cap_k, t) - min(0.35 * existing, t))
    credit_last = credit_k(30)
    # the first grid year in which the floor's cap binds, where its tax no longer covers both credits
    floor_binds = next(k for k in range(1, 31) if credit_floor_k(k) < credit_k(k) - 0.005)
    yr1_C = sum(300.0 * path.I(m) for m in range(1, 13))
    own, emp = pension_run(360, path, 0.05, 300.0, credit_k, 0.01, 0.015, 0.0022, employer_month=0.125 * salary)
    own_floor, _ = pension_run(360, path, 0.05, 300.0, credit_floor_k, 0.01, 0.015, 0.0022)
    fall27 = own['B'] - own_floor['B']
    own_noins, emp_noins = pension_run(360, path, 0.05, 300.0, credit_k, 0.01, 0.0, 0.0022, employer_month=0.125 * salary)
    tot_y1 = 0.185 * 12 * salary + yr1_C + credit
    tot_y5 = 0.185 * 12 * salary + sum(300.0 * path.I(m) for m in range(49, 61)) + credit
    tot_y4 = 0.185 * 12 * salary + sum(300.0 * path.I(m) for m in range(37, 49)) + credit_k(4)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Credit 35% on employee deposits up to 7% of eligible income, eligible income capped at 116,400 a year | {L("TXP-01", "TXP-02", "TXP-27")} | cap {f2(cap)} |\n'
        f'| 2 | Existing employee deposits 6% × 120,000 = {f2(existing)} use the cap first | {L("TXP-02")} | headroom {f2(headroom)} |\n'
        f'| 3 | New deposits a year (≥ {f2(yr1_C)}) exceed the headroom, so the credit cap binds: credit = 35% × {f2(headroom)} | {L("TXP-01", "TXP-02")} | {f2(credit)} a year |\n'
        f'| 3a | The credit is worth at most the year\'s tax before it (TXP OQ20): the tax at the brackets on 120,000, without credit points (G-23), is {f2(tax27)}, above 35% of the whole cap, {f2(0.35 * cap)}, so the cap on the credit does not bind | {L("TXP-01", "TXG-02")} | no change |\n'
        f'| 4 | Equal net outlay: gross deposit D_m = 300 × I_m + credit/12 (credit spread evenly; whether payroll gives it monthly is open, TXP OQ6) | method F-30 (B1); {L("TXP-02")} | D_1 = {f2(300 * path.I(1) + credit / 12)} |\n'
        f'| 4a | From 2028 the cap 116,400 grows by π each year (frozen to 2027, then the CPI rise of each year before); from 2029 it passes the salary, so the cap is 7% × 120,000 = 8,400 and the credit {f2(credit_last)} a year | {L("TXP-02", "TXG-09", "TXG-06")} | year 3 (2028): {f2(credit_k(3))}; from year 4 (2029): {f2(credit_last)} |\n'
        f'| 5 | Beneficiary-member test (16% of average wage = 26,436, employer money counted): year 1 total {f2(tot_y1)}; year 4 with its own credit, {f2(tot_y4)}, crosses it (year 5 with the year-1 credit: {f2(tot_y5)}) — no effect: all salary is insured income, so the s.45A(e) cap is the one of step 4a in each year (8,148 through 2027, {f2(0.07 * indexed(116400.0, 3, 0.02))} in 2028, 8,400 from 2029) and the s.47(b1) tiers are 0 | {L("TXP-03", "TXP-04", "TXP-06")} | no change |\n'
        f'| 6 | Selected fund fees 1% of deposits + 0.22% of balance (caps 6%, 0.5%); insurance 1.5% of deposits (entered, A-17) | {L("PEN-23", "PF-04", "PEN-15")} | — |\n'
        f'| 7 | Employer 6.5% + 6% severance = 1,250 a month, within the 7.5% and severance ceilings: not taxed at deposit | {L("PEN-03", "TXP-10", "TXP-11")} | — |\n'
        f'| 8 | No tax during; exit at 60 is an annuity whose value needs conversion factors: blocked | {L("TXP-13", "TXP-14")} (PEN OQ7) | blocked (G-03) |\n'
        f'| 9 | G-23: the same run with the tax that caps the credit less the 2¼ credit points every resident has; the points grow with prices from 2028 and the salary is held nominal, so from year {floor_binds} the tax left no longer covers both credits and the cap binds (TXP OQ20) | {L("TXG-36", "TXG-05", "TXP-01")}; method G-23, §13 | leaves {f2(fall27)} less, against θ × V of {f2(THETA / 100 * own["B"])} |\n'
    )
    section('S27', 'Pension deposit by an employee', 'computed', body,
            f'Gross deposit D_m = 300 × I_m + {f2(credit / 12)} in 2026 and 2027 (credit {f2(credit)} a year; the 7% cap binds — the scenario title says it does not, see Q18), + {f2(credit_k(3) / 12)} in 2028 (credit {f2(credit_k(3))}) and + {f2(credit_last / 12)} from 2029 (credit {f2(credit_last)}); month-1 gross deposit {f2(300 * path.I(1) + credit / 12)}. Gross balance at 60 (month 360): {f2(own["B"])} nominal, {f2(own["B"] / path.I(360))} real; fees: deposit {f2(own["fees"]["deposit"])}, insurance {f2(own["fees"]["insurance"])}, balance {f2(own["fees"]["balance"])}. Flags "exit: annuity rules, blocked (G-03)", {g23_floor(fall27, own["B"])}; listed, not ranked. Employer line (1,250/month, same fees and insurance): {f2(emp["B"])} nominal, {f2(emp["B"] / path.I(360))} real ({f2(emp_noins["B"])} if insurance is not charged on employer money, Q18). Subject to Q1, Q18.')

    own30, emp30 = pension_run(360, path, 0.05, 300.0, credit_k, 0.0, 0.0, 0.005, employer_month=0.125 * salary)
    own30_floor, _ = pension_run(360, path, 0.05, 300.0, credit_floor_k, 0.0, 0.0, 0.005)
    fall30 = own30['B'] - own30_floor['B']
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Same tax category as a pension fund: same deposit-side credit as S27, year by year | {L("TXP-24", "TXP-02")} | credit {f2(credit)} a year in 2026 and 2027, {f2(credit_k(3))} in 2028, {f2(credit_last)} from 2029 |\n'
        f'| 2 | Fees 0.5% of balance, 0% of deposits (caps 1.05% / 4%); no pooled insurance | {L("PEN-22", "PEN-35")} | — |\n'
        f'| 3 | Exit blocked as S27 | {L("TXP-14")} (PEN OQ7) | G-03 |\n'
        f'| 4 | G-23 as S27 step 9: the credit at the floor of credit points, its cap binding from year {floor_binds} (TXP OQ20) | {L("TXG-36", "TXG-05", "TXP-01")}; method G-23, §13 | leaves {f2(fall30)} less, against θ × V of {f2(THETA / 100 * own30["B"])} |\n'
    )
    section('S30', 'Provident fund for annuity vs pension, same money', 'computed', body,
            f'Gross deposit as S27 (300 × I_m + {f2(credit / 12)} in 2026 and 2027, + {f2(credit_k(3) / 12)} in 2028, + {f2(credit_last / 12)} from 2029). Gross balance at 60: {f2(own30["B"])} nominal, {f2(own30["B"] / path.I(360))} real; balance fees {f2(own30["fees"]["balance"])}; no deposit fee, no insurance. Employer line: {f2(emp30["B"])} nominal, {f2(emp30["B"] / path.I(360))} real. Exit blocked (G-03), listed; flags G-03, {g23_floor(fall30, own30["B"])}. Subject to Q1, Q18.')



def s31_s32():
    path = Path(0.02)
    res = {}
    for girl in (False, True):
        g13 = 144 if girl else 156
        grants = [(36, 291.0 * path.I(36)), (g13, 291.0 * path.I(g13)), (252, 582.0 * path.I(252))]
        g = mrate(0.06)
        B = 0.0
        principal = []  # (amount, index month): deposits, addition and grants are not income (TXK-19)
        b18 = None
        for m in range(1, 253):
            if m <= 216:
                k = (m - 1) // 12 + 1
                amt = 2 * 58.0 * path.I(12 * (k - 1))
                B += amt
                principal.append((amt, m))
            B *= (1.0 + g)
            for gm, ga in grants:
                if gm == m:
                    B += ga
                    principal.append((ga, gm))
            if m == 216:
                b18 = (B, list(principal))

        def exit_tax(bal, prin, T):
            real = bal - sum(a * path.I(T) / path.I(j) if path.I(T) >= path.I(j) else a for a, j in prin)
            return real, 0.25 * max(0.0, real)
        r18, t18 = exit_tax(b18[0], b18[1], 216)
        r21, t21 = exit_tax(B, principal, 252)
        res[girl] = {'b18': b18[0], 'paid18': sum(a for a, j in b18[1] if j <= 216), 'b21': B, 'grants': grants,
                     'r18': r18, 't18': t18, 'r21': r21, 't21': t21}
    bo, gi = res[False], res[True]
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | NII deposits 58 a month (2026), updated once a year on 1 January by the CPI rise: year k deposit = 58 × I_(12(k−1)) (D7 closed: the rule\'s annual step) | {L("CS-03")} | — |\n'
        f'| 2 | Parental addition of the same amount from birth (doubling) → 116 a month in 2026; deposits months 1..216 | {L("CS-04")} | — |\n'
        f'| 3 | Born 2026-01-01 (2017+ cohort): 291 at age 3, 291 at 13 (boy) or 12 (girl), 582 at 21 if nothing was withdrawn; each CPI-updated each 1 January | {L("CS-13")} | sex not given (Q10): both shown |\n'
        f'| 4 | Growth at r_g 6%; no management fees until 21 (NII pays); after 21 up to the legal cap of 1.05% of the balance (not reached here) | {L("CS-18")} | — |\n'
        f'| 5 | Deposits, addition and grants are not income: they are principal | {L("TXK-19")} | — |\n'
        f'| 6 | Tax at withdrawal, provident route: 25% of the real gain, withheld; the fund is a kupat gemel lehashkaa, so the Ordinance\'s lump-sum rule applies (s.125ג(ב); no label since 2026-11-07, when TXK-23\'s rate was re-sourced from a press guide to the law) | {L("TXK-20", "TXK-23", "TXK-07")} | see table |\n\n'
        + table(['Case', 'Paid in by 18', 'Balance at 18', 'Real gain at 18', 'Tax if withdrawn at 18', 'Balance at 21', 'Real gain at 21', 'Tax if withdrawn at 21'],
                [[lab, f2(r['paid18']), f2(r['b18']), f2(r['r18']), f2(r['t18']), f2(r['b21']), f2(r['r21']), f2(r['t21'])]
                 for lab, r in (('boy', bo), ('girl', gi))])
        + '\n\nGrants (nominal): ' + ', '.join(f'month {gm}: {f2(ga)}' for gm, ga in bo['grants'])
    )
    section('S31', 'Child savings, provident route, doubled', 'computed', body,
            f'Gross balance at 18 = {f2(bo["b18"])} (boy) / {f2(gi["b18"])} (girl), real {f2(bo["b18"] / path.I(216))} / {f2(gi["b18"] / path.I(216))}; at 21 = {f2(bo["b21"])} / {f2(gi["b21"])}, real {f2(bo["b21"] / path.I(252))} / {f2(gi["b21"] / path.I(252))}. Tax if withdrawn at 21: {f2(bo["t21"])} / {f2(gi["t21"])} (25% of the real gain, no label, TXK-23); at 18: {f2(bo["t18"])} / {f2(gi["t18"])}. Grants: {f2(bo["grants"][0][1])} at 3, {f2(291 * path.I(156))} at 13 (boy) or {f2(291 * path.I(144))} at 12 (girl), {f2(bo["grants"][2][1])} at 21. Fees 0 until 21, then up to 1.05% of the balance (CS-18; see S54). Subject to Q10 (sex).')



def s33():
    path = Path(0.025)
    sec = Sec(path, delta=0.011085, spread=0.0005, comm={'pct': 0.001, 'min': 15.0},
              custody={'pct': 0.0005, 'min': 0.0}, mgr_fee=0.003, rate=0.0)
    sec.buy(250000.0, 0)
    snaps = []
    g = mrate(0.06)
    for m in range(1, 61):
        sec.grow(g)
        sec.month_end(m)
        if m % 12 == 0:
            snaps.append({'m': m, 'B': sec.value(), 'in': sec.invested, 'fees': sum(sec.fees.values()),
                          'tax_during': 0.0, 'real_B': sec.value() / path.I(m)})
    out = sec.liquidate(60, rate=0.0)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | An IRA is a provident fund in personal management; an IRA hishtalmut follows hishtalmut tax rules | {L("TXK-16", "TXK-17")} | — |\n'
        f'| 2 | Two fee layers: manager balance fee 0.3% (cap 2%) plus the bank tariff inside the account | {L("IRA-17", "PF-06", "IRA-21")} | — |\n'
        f'| 3 | Holding the S14 ETF: δ = 1.1085%, half-spread 0.05%; buy and sell 0.1% min 15; custody 0.05% a quarter (no minimum given, Q21) | {L("ETF-13", "BRK-16")} | — |\n'
        f'| 4 | r_g 6%, π 2.5% taken from S14 (not restated in S33, Q19) | — | — |\n'
        f'| 5 | No tax inside; exit after the 6-year clock: exempt (balance assumed all benefited, Q19) | {L("TXK-17", "TXH-09")} | 0 |\n\n'
        + year_table(snaps)
    )
    section('S33', 'IRA hishtalmut with brokerage inside', 'computed', body,
            f'Real V_T/I_T = {f2(out["real_V"])}; nominal V_T = {f2(out["V"])}; fees: {fees_line(sec, out)}; tax 0 (exempt). Subject to Q19, Q21.')


# --------------------------------------------------------------------------
# Part C
# --------------------------------------------------------------------------

def s34_s35_s36_s38():
    path = Path(0.025)
    sec, snaps, out, _ = run_etf(60, 300000.0, 0.0, 0.06, 0.025)
    Y = 60000.0
    # the exit year's gain: the sale's and that year's custody sales' (F-08 step 5), at the brackets as one
    r = max(0.0, out['base'])
    # exit in grid year 5 (2030): the brackets grown by 2.5% for 2028, 2029 and 2030
    ts = slice_tax_capped(Y, r, 0.25, sched_in(5, 0.025))
    w = 0.25 * r
    V = out['V'] + out['tax_year'] - ts

    def tax34(b):
        return slice_tax_capped(Y, b, 0.25, sched_in(5, 0.025))
    taxes34 = out['taxes'][:-1] + [(5, ts)]
    g20_34, g23_34, raised34 = sec_bounds(dict(out, taxes=taxes34), tax34, 0.025, Y, left=V)
    tie34 = THETA / 100 * V
    assert not raised34['g20'] and not raised34['g23']
    USED.update(('TXG-36', 'TXG-05'))
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Ledger as S14 with 300,000 now, no monthly; the exit year\'s gain is the sale\'s real gain {f2(out["real_gain"])} and that year\'s custody sales\' {f2(out["sales_gain_exit_year"])}, which withheld {f2(out["withheld_exit_year"])} (method F-08 step 5) | as S14 | {f2(r)} |\n'
        f'| 2 | Person reaches 60 in the exit tax year: the 10/14/20/31% brackets apply to all taxable income | {L("TXG-04", "TXS-23")} | — |\n'
        f'| 3 | Real capital gain is taxed at a maximum rate of 25% as the top slice; lower brackets apply first | {L("TXG-07", "TXG-08", "TXS-01")} | — |\n'
        f'| 4 | Tax = Σ over the slice from Y = 60,000 to Y + real of min(bracket rate, 25%), the brackets of the exit year 2030: the 2026 bounds × 1.025³ (frozen to 2027, then the CPI rise of each year before; π = 2.5%) | {L("TXG-07", "TXG-09", "TXG-06")} | {f2(ts)} |\n'
        f'| 5 | Bank withholds 25% regardless; difference refunded through a return or form 0135 (A-14 on) | {L("TXS-23", "TXS-05", "TXG-25")} | withheld {f2(w)}, refund {f2(w - ts)} |\n'
        f'| 6 | Credit points come off the whole computed tax, special-rate income included; the person\'s points are not an input, so none are applied. What the tax on the other income of 60,000 leaves unused of the 2¼ points (TXG-36 at TXG-05\'s value) bounds how much lower the run\'s taxes could be (G-23), and so does counting every item the bank\'s withholding leaves out, the commissions and the custody, at the exit and at each earlier year\'s custody sales grown to the exit (G-20). A year\'s tax is lowered once, so G-20\'s part of each year comes off what the points can take off it | {L("TXG-05", "TXG-36", "TXS-06")}; method G-20, G-23, §13 | G-20 {f2(g20_34)}, G-23 {f2(g23_34)}; together {f2(g20_34 + g23_34)}, below P-01\'s {THETA}% of what is left, {f2(tie34)}: no flag |\n'
    )
    section('S34', 'Exit at age 60 with low other income', 'computed', body,
            f'Real gain {f2(out["real_gain"])}, with the exit year\'s custody sales {f2(r)}; tax at the brackets {f2(ts)} (capped at 25% slice by slice, method F-42), {f2(ts - out["withheld_exit_year"])} at the exit after the {f2(out["withheld_exit_year"])} those sales withheld; 25% withheld {f2(w)}; refund {f2(w - ts)}; V_T after refund {f2(V)}, real {f2(V / path.I(60))}; fees: {fees_line(sec, out)}; no G-20 and no G-23: their bounds, {f2(g20_34)} and {f2(g23_34)}, are below P-01\'s {THETA}% of what is left, {f2(tie34)}, alone and together. Subject to Q2 (exit year = year 5, age 60 reached in it).')

    r35 = bond_run(60, 300000.0, 0.0375, path, False, 0.15)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Ledger as S08 with 300,000 for 60 months, π 2.5% | as S08 | — |\n'
        f'| 2 | Coupons: 15% on unlinked interest is a fixed rate, not reduced at 60 (statute wording "of 15%"; the guide\'s maximum-rate list omits these fields) | {L("TXI-03", "TXG-07", "TXG-08", "TXI-19")} (TXI OQ9) | tax during {f2(r35["tax_during"])} |\n'
        f'| 3 | Capital gain at sale: at par, so 0: the bank\'s withholding counts no commission and no custody (TXS OQ12, method G-20); no tax. (The rate for unlinked bond gains is worded "not exceeding 15%" — whether 60+ brackets reduce it is open, TXG OQ10 — no effect here) | {L("TXI-12", "TXS-03")} | {f2(r35["real_gain"])} |\n'
    )
    section('S35', 'Exit at 60 holding an unlinked bond (fixed 15% unchanged)', 'computed', body,
            f'Real V_T/I_T = {f2(r35["real_V"])}; nominal V_T = {f2(r35["V"])}; fees: trade {f2(r35["fees"]["trade"])}, custody {f2(r35["fees"]["custody"])}; tax during {f2(r35["tax_during"])} (15% fixed on coupons, unchanged at 60); tax at exit 0 (gain {f2(r35["real_gain"])}); {g23_tax(g23_bound(bond_taxes(r35, 60), 0.025, 60000.0), r35["V"], 60000.0)}. Subject to D4, D12, Q2.')

    p36 = Path(0.02)
    s36, _, o36, _ = run_etf(36, 2000000.0, 0.0, 0.08, 0.02)

    # exit in grid year 3 (2028): the threshold grown by the 2027 rise, 2%
    thr = indexed(721560.0, 3, 0.02)

    def surtax(Y, real):
        a = 0.03 * max(0.0, Y + real - thr) - 0.03 * max(0.0, Y - thr)
        b = 0.02 * max(0.0, real - thr)
        return a, b
    # the exit year's income: the sale's real gain and that year's custody sales' (F-08 step 5); in the years before, 600,000 and their
    # custody sales' gains stay under the threshold, so no year's surtax is charged during the run
    for y, gains in s36.closed.items():
        assert 600000.0 + max(0.0, gains - s36.deductible[y]) <= indexed(721560.0, y, 0.02)
    a3, b2 = surtax(600000.0, max(0.0, o36['base']))
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Ledger as S14 with 2,000,000 now, r_g 8%, π 2%, 36 months | as S14 | real gain {f2(o36["real_gain"])} |\n'
        f'| 2 | Capital-gains tax 25% of the exit year\'s real gain, the sale\'s and that year\'s custody sales\' (under 60), less the {f2(o36["withheld_exit_year"])} those sales withheld | {L("TXS-13", "TXS-09", "TXS-05")} | {f2(o36["tax_year"])}, {f2(o36["tax"])} at the exit |\n'
        f'| 3 | Surtax 3% on taxable income above the exit year\'s threshold, 721,560 × 1.02 = {f2(thr)} in 2028 (frozen to 2027, then the 2027 CPI rise); taxable income excludes the inflationary amount: Z = 600,000 + real gain + the exit year\'s custody sales\' gain {f2(o36["sales_gain_exit_year"])} | {L("TXG-09", "TXG-06")} | {f2(a3)} |\n'
        f'| 4 | Extra 2% on capital-source income above the same threshold, tested on capital income alone (real gain {f2(o36["real_gain"])} < {f2(thr)}) | {L("TXG-10")} | {f2(b2)} |\n'
        f'| 5 | Settled through the annual return | {L("TXG-11")} | — |\n'
    )
    V36 = o36['V'] - a3 - b2
    section('S36', 'Surtax year', 'computed', body,
            f'Real gain {f2(o36["real_gain"])}, with the exit year\'s custody sales {f2(o36["base"])}; capital-gains tax {f2(o36["tax_year"])}, {f2(o36["tax"])} at the exit after the {f2(o36["withheld_exit_year"])} those sales withheld; surtax 3% {f2(a3)} on {f2(600000 + o36["base"] - thr)} above {f2(thr)}; 2% capital-source surtax {f2(b2)} (capital income below the threshold); V_T {f2(V36)}, real {f2(V36 / p36.I(36))}; fees: {fees_line(s36, o36)}.')

    # S38 switching
    def run_switch(switch):
        p = Path(0.025)
        sec = etf_sec(p)
        sec.buy(100000.0, 0)
        g = mrate(0.06)
        tax_switch = 0.0
        for m in range(1, 73):
            sec.grow(g)
            sec.month_end(m)
            if switch and m == 36:
                o = sec.liquidate(36)
                tax_switch = o['tax']
                sec = etf_sec(p)
                sec.buy(o['V'], 36, outlay=False)
        o = sec.liquidate(72)
        return o, tax_switch, sec
    o_ns, _, _ = run_switch(False)
    o_s, tsw, _ = run_switch(True)
    pk = Path(0.025)
    sk = kgl_schedule(72, 83641.0, 0.0, pk)
    rk = run_provident(72, sk, 0.06, pk, direct=0.0010, balfee=lambda m: 0.008)
    ek = kgl_exit(rk, pk, 72)
    cost_r = o_ns['real_V'] - o_s['real_V']
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | (a) Moving from fund A to fund B is a sale: tax on A\'s real gain at month 36 (the bank\'s withholding counts no year-3 custody, TXS OQ12, method G-20), commission and spread out, net proceeds buy B (same fees as S14) | {L("TXS-21", "TXS-09", "TXS-06", "BRK-16")} | tax at switch {f2(tsw)} |\n'
        f'| 2 | Cost of switching = V_T(no switch) − V_T(switch), real | method F-66 (output definition) | {f2(cost_r)} |\n'
        f'| 3 | (b) A track switch inside a kupat gemel lehashkaa is not a withdrawal and not taxed; no fee in the regulation; a fee rise is permitted but not automatic | {L("TXK-04", "PF-23", "PF-14")} | cost 0 |\n'
        f'| 4 | (b) 100,000 now exceeds the 83,641 annual ceiling: only 83,641 is accepted and 16,359 routed (D12) — the switching cost is 0 either way | {L("KGL-02", "KGL-03")} | note (Q23) |\n'
    )
    section('S38', 'Brokerage switch versus provident track switch', 'computed', body,
            f'(a) Brokerage: real V_T without switch {f2(o_ns["real_V"])}, with switch {f2(o_s["real_V"])}; cost of switching {f2(cost_r)} real (tax paid at the switch {f2(tsw)}). (b) Kupat gemel lehashkaa: cost of switching 0 (TXK-04); note the ceiling accepts only 83,641 of the 100,000 now (Q23); with 83,641 the real value (25% real) is {f2(ek["realV25"])} either way.')
    return out


# --------------------------------------------------------------------------
# Part D
# --------------------------------------------------------------------------

def s42():
    path = Path(0.025)
    T = 120

    def run(bal, direct):
        s = defaultdict(list)
        s[1].append((120000.0, 0))
        for m in range(1, T + 1):
            s[m].append((1200.0, m))
        r = run_provident(T, s, 0.06, path, direct=direct, balfee=bal if callable(bal) else (lambda m: bal))
        return r['B'] / path.I(T), r
    vF, rF = run(0.0074, 0.0011)
    v0, _ = run(0.0, 0.0)
    vNoBal, _ = run(0.0, 0.0011)
    vNoDir, _ = run(0.0074, 0.0)
    # D86 (2026-11-07): a reduction a company agrees to holds for PF-13's five years (60 months), then the line returns to its own 0.74%
    vRed, _ = run(lambda m: 0.0034 if m <= 60 else 0.0074, 0.0011)
    vRedAll, _ = run(0.0034, 0.0011)
    total = v0 - vF
    c_bal = vNoBal - vF
    c_dir = vNoDir - vF
    rem = total - c_bal - c_dir
    red = vRed - vF
    red_all = vRedAll - vF
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Holding: 120,000 existing + 300 own + 900 employer a month (constant nominal, as S23), r_g 6%, π 2.5%, 120 months; exempt at exit (past 6 years) | {L("TXH-09", "TXH-18")} | — |\n'
        f'| 2 | Balance fee 0.74% (cap 2%); direct expenses 0.11% inside the return | {L("KH-22", "PF-10")} | — |\n'
        f'| 3 | Real values with all fees, none, and each fee removed | method F-61 (output definition) | V(F) {f2(vF)}, V(∅) {f2(v0)} |\n'
        f'| 4 | Regulator reference: Gemel-Net study-fund track averages 0.34–0.74 (units not confirmed) | {L("KH-23")} | reference |\n'
        f'| 4a | Value of a reduction to 0.34%: held for PF-13\'s 60 months, then back to 0.74% (D86); for the whole horizon it would be {f2(red_all)} | {L("PF-13")}; method F-61 | {f2(red)} |\n'
    )
    section('S42', "Fee materiality on the founder's hishtalmut", 'computed', body,
            f'Real V_T/I_T with fees {f2(vF)}; total fee drag {f2(total)}; cost of balance fee 0.74% = {f2(c_bal)}; cost of direct expenses 0.11% = {f2(c_dir)}; interaction remainder {f2(rem)}; value of cutting the balance fee to 0.34% for the five years of PF-13, then back to 0.74% (D86) = {f2(red)} (all real NIS over 10 years; for all ten years it would be {f2(red_all)}). Subject to Q20.')


def s43():
    T = 60

    def run(trade=True, custody=True, spread=True, fund=True, fx=True):
        path = Path(0.025, 0.01)
        sec = Sec(path, index='X', delta=0.0003 if fund else 0.0, spread=0.0002 if spread else 0.0,
                  comm={'pct': 0.003, 'min': 25.0} if trade else None,
                  custody={'pct': 0.0015, 'min': 0.0} if custody else None, fx=0.0025 if fx else 0.0)
        sched = contrib_schedule(T, 100000.0, 2000.0, path, True)
        g_nis = (1.06 * 1.01) ** (1 / 12) - 1
        run_sec2(sec, T, sched, g_nis, dist=(0.013, 0.25))
        o = sec.liquidate(T)
        return o['real_V'], sec, o
    vF, sF, oF = run()
    v0, _, _ = run(False, False, False, False, False)
    costs = {}
    for k in ('trade', 'custody', 'spread', 'fund', 'fx'):
        kw = {k: False}
        v, _, _ = run(**kw)
        costs[k] = v - vF
    total = v0 - vF
    rem = total - sum(costs.values())
    ranked = sorted(costs.items(), key=lambda kv: -kv[1])
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | US-domiciled distributing ETF bought through an Israeli bank: USD return 6% with the shekel weakening 1% a year → NIS return (1.06 × 1.01) − 1 | method A-01, A-03 | — |\n'
        f'| 2 | Distributions 1.3% a year, paid quarterly (IVV pays quarterly); US 25% withheld with W-8BEN; Israel 25% with credit → nothing extra (final, A-14) | {L("ETF-30", "TXF-12", "TXF-08", "TXF-17", "TXF-18", "TXF-10")} (TXF OQ3 on what the bank withholds) | — |\n'
        f'| 3 | Fee lines: trade 0.3% min 25; custody 0.15% a quarter; FX 0.25% each way; fund 0.03%; half-spread 0.02% | {L("BRK-16", "BRK-23", "ETF-30")} | — |\n'
        f'| 4 | Exit: real gain against the exchange rate, 25% | {L("TXF-03", "TXF-02")} | tax {f2(oF["tax"])} |\n'
        f'| 5 | Cost of each fee = V(F without f) − V(F), real | method F-61 | see result |\n'
    )
    section('S43', 'Fee materiality on a brokerage plan', 'computed', body,
            'Ranked real fee costs over 5 years: ' + '; '.join(f'{k} {f2(v)}' for k, v in ranked) +
            f'; interaction remainder {f2(rem)}; total drag {f2(total)}; real V_T with all fees {f2(vF)}. Subject to Q15.')


def s44_s45():
    T = 60
    providers = {
        'A list': dict(comm={'pct': 0.003, 'min': 25.0}, custody={'pct': 0.0015, 'min': 15.0}, fixed=0.0),
        'A average': dict(comm={'pct': 0.0021, 'min': 0.0}, custody={'pct': 0.0015, 'min': 15.0}, fixed=0.0),
        'B list': dict(comm={'pct': 0.0025, 'min': 30.0}, custody={'pct': 0.0012, 'min': 20.0}, fixed=0.0),
        'B average': dict(comm={'pct': 0.0019, 'min': 0.0}, custody={'pct': 0.0012, 'min': 20.0}, fixed=0.0),
        'C list': dict(comm={'pct': 0.0008, 'min': 8.0}, custody=None, fixed=15.0),
        'C average': dict(comm={'pct': 0.0007, 'min': 0.0}, custody=None, fixed=15.0),
        'A entered (S45)': dict(comm={'pct': 0.001, 'min': 10.0}, custody={'pct': 0.0015, 'min': 15.0}, fixed=0.0),
    }

    def run(p, orders, horizon=T, drop=None):
        path = Path(0.025)
        comm = None if drop == 'trade' else p['comm']
        cust = None if drop == 'custody' else p['custody']
        fixed = 0.0 if drop == 'fixed' else p['fixed']
        sec = Sec(path, delta=0.011085, spread=0.0005, comm=comm, custody=cust, fixed_month=fixed)
        sched = defaultdict(list)
        sched[1].append((10000.0, 0))
        for m in range(1, horizon + 1):
            for _ in range(orders):
                sched[m].append((2000.0 * path.I(m) / orders, m))
        run_sec2(sec, horizon, sched, mrate(0.06))
        o = sec.liquidate(horizon)
        fees_y1 = None
        return o, sec

    out = {}
    for orders in (1, 10):
        empty_T, _ = run(dict(comm=None, custody=None, fixed=0.0), orders)
        empty_12, _ = run(dict(comm=None, custody=None, fixed=0.0), orders, horizon=12)
        rows = []
        for name, p in providers.items():
            oT, sT = run(p, orders)
            o12, s12 = run(p, orders, horizon=12)
            per_type = {}
            for k in ('trade', 'custody', 'fixed'):
                oo, _ = run(p, orders, drop=k)
                per_type[k] = oo['real_V'] - oT['real_V']
            rows.append((name, empty_T['real_V'] - oT['real_V'], empty_12['V'] - o12['V'],
                         s12.fees['trade'] + s12.fees['custody'] + s12.fees['fixed'] + o12['exit_commission'], per_type, oT))
        out[orders] = (rows, empty_T['real_V'])
    texts = []
    tables = []
    names = {'trade': 'trade commission', 'custody': 'custody', 'fixed': 'monthly account fee'}
    for orders, (rows, v0) in out.items():
        tables.append(f'\n\n{orders} order(s) a month:\n\n' + table(
            ['Provider and level', 'Horizon cost (real)', 'Year-1 cost (liquidation value at 12, nominal)', 'Year-1 fees paid incl. exit commission', 'trade / custody / account (real, horizon)'],
            [[r[0], f2(r[1]), f2(r[2]), f2(r[3]), ' / '.join(f2(r[4][k]) for k in ('trade', 'custody', 'fixed'))] for r in sorted(rows, key=lambda r: r[1])]))
        parts = []
        for level in ('list', 'average'):
            rk = sorted([r for r in rows if r[0].endswith(level)], key=lambda r: r[1])
            top, second = rk[0], rk[1]
            gaps = {k: second[4][k] - top[4][k] for k in ('trade', 'custody', 'fixed')}
            decider = max(gaps, key=lambda k: abs(gaps[k]))
            parts.append(f'{level} level: ' + ', '.join(f'{r[0].split()[0]} {f2(r[1])} (year 1: {f2(r[2])})' for r in rk)
                         + f'; deciding fee type between {top[0].split()[0]} and {second[0].split()[0]}: {names[decider]} '
                         f'(gap {f2(second[1] - top[1])} by type: ' + ', '.join(f'{names[k]} {gaps[k]:+,.2f}' for k in ('trade', 'custody', 'fixed')) + ')'
                         + f'; {tie_text(v0 - top[1], v0 - second[1])}')
        texts.append(f'{orders} order(s)/month — ' + '; '.join(parts))
    # G-23 on each row's run, its taxes the custody sales' and the exit's; G-20 on the same taxes, every commission and fee counted; a
    # year's tax is lowered once, so G-20's part of each year comes off what the points can take off it (method §13)
    def flags_row(r):
        g20, g23, raised = sec_bounds(r[5], lambda b: 0.25 * b, 0.025)
        return dict(name=r[0], g23=g23_bound(r[5]['taxes'], 0.025), g23_left=g23, g20=g20, tie=THETA / 100 * r[5]['V'], raised=raised)
    rows_f = {orders: [flags_row(r) for r in sorted(rows, key=lambda r: (('list', 'average', 'entered').index(r[0].split()[1]), r[1]))] for orders, (rows, _) in out.items()}
    for rs in rows_f.values():
        for f in rs:
            assert f['g23'] >= f['tie'] and (f['raised']['g23'] or f['raised']['g20'])

    def short(f):
        return f'{f["name"].split()[0]} {f["name"].split()[1]}' if not f['name'].endswith('(S45)') else 'A entered'

    def g23_flag_text(fs):
        off = [(o, f) for o, f in fs if not f['raised']['g23']]
        return ('raised on each of them' if not off else
                'raised on each of them but ' + ', '.join(f'{short(f)} at {o} order(s)/month' for o, f in off)
                + ', where G-20 takes the exit tax off first and leaves the points '
                + ('nothing to take off' if all(f['g23_left'] < 0.005 for _, f in off) else ', '.join(f2(f['g23_left']) for _, f in off)))
    rows44 = {o: [f for f in rs if not f['name'].endswith('(S45)')] for o, rs in rows_f.items()}
    g23_44 = (g23_why() + ' could take each row\'s whole exit tax off it, against θ × V: '
              + ' | '.join(f'{orders} order(s)/month — ' + ', '.join(f'{short(f)} {f2(f["g23"])} against {f2(f["tie"])}' for f in rs)
                           for orders, rs in rows44.items())
              + '; G-23 is ' + g23_flag_text([(o, f) for o, rs in rows44.items() for f in rs])
              + ' (a year\'s tax is lowered once, method §13). G-20, the commissions and the custody the banks\' withholding counts none of, '
              'counted at the exit and at each year\'s custody sales grown to the exit, is raised where its bound reaches θ × V: '
              + ' | '.join(f'{orders} order(s)/month — ' + ', '.join(f'{short(f)} {f2(f["g20"])}' for f in rs if f['raised']['g20'])
                           for orders, rs in rows44.items()))
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Instrument and market as S14 (r_g 6%, π 2.5%, δ 1.1085%, half-spread 0.05%); 10,000 now + 2,000 × I_m | as S14 | — |\n'
        f'| 2 | Three fee levels: list, regulator average, entered | product D4; {L("BRK-33", "BRK-26")} | averages used as % with no minimum (Q16) |\n'
        f'| 3 | Custody per tariff on market value; broker C monthly fee 15 (deductible as a management fee, Q16) | {L("BRK-16", "BRK-24", "TXS-06")} | — |\n'
        f'| 4 | Horizon cost = V_T(∅) − V_T(F_p), real; ∅ = no provider fees, fund costs and spread kept (Q16) | method F-63 | see tables |\n'
        '| 5 | Broker D: tariff missing → row "not comparable, data missing" | product 3.4 | — |\n'
        f'| 6 | Tie between the top two at each level: |V1 − V2| / max < θ, θ = {THETA}% (site parameter P-01) | method F-80; data/parameters/tie-threshold.json | see result |\n'
        + ''.join(tables)
    )
    section('S44', 'Provider workbench, 1 trade vs 10 trades a month', 'computed', body,
            'Horizon cost = real V_T(no provider fees) − real V_T(provider), cheapest first. ' + ' | '.join(texts) + f'. Broker D: "not comparable, data missing". {g23_44}. Subject to Q16.')
    a1 = [r for r in out[1][0] if r[0] == 'A entered (S45)'][0]
    a10 = [r for r in out[10][0] if r[0] == 'A entered (S45)'][0]
    f45 = [[f for f in rows_f[o] if f['name'].endswith('(S45)')][0] for o in (1, 10)]
    g23_45 = [f'{g23_why()} could take up to {f2(f["g23"])} off the run\'s tax, against θ × V of {f2(f["tie"])}'
              + ('' if f['raised']['g23'] else f'; G-20, the commissions counted, takes {f2(f["g20"])} off it first, so G-20 is raised and '
                 f'G-23 is not (a year\'s tax is lowered once, method §13)') for f in f45]
    section('S45', 'Provider with "entered by you" fee', 'computed', 'See S44 tables, row "A entered (S45)".',
            f'Bank A with entered 0.1% min 10: horizon real cost {f2(a1[1])} (1 order/month), {f2(a10[1])} (10 orders/month); year-1 liquidation-value cost {f2(a1[2])} / {f2(a10[2])}; label "entered by you"; 1 order/month: {g23_45[0]}; 10 orders/month: {g23_45[1]}. Subject to Q16.')


# --------------------------------------------------------------------------
# Filled-in examples. The founder approved on 2026-10-23 filling each missing
# test input from the neighbouring examples; every filled value is labelled.
# --------------------------------------------------------------------------

USD_ILS_0 = 3.107   # BoI representative rate, 2026-10-22 (EDGE EXR RER_USD_ILS)
USD_ILS_SRC = 'https://edge.boi.org.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS/EXR/1.0/RER_USD_ILS?format=csv&lastNObservations=3&labels=name'
IVV_NAV = 776.56    # USD, iShares IVV page, NAV as of 2026-10-21
IVV_SRC = 'https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf'


def filled(text):
    return f'**filled in:** {text}'


def foreign_broker_etf(w_foreign, delta, T=60):
    """US or Irish distributing ETF at a foreign broker: USD 2.5 a trade, FX 0.2% each way."""
    path = Path(0.025, 0.01)
    sec = Sec(path, index='X', delta=delta, spread=0.0, comm=None, custody=None, fx=0.002, counts=SELF)
    sched = contrib_schedule(T, 100000.0, 2000.0, path, True)
    g_nis = (1.06 * 1.01) ** (1 / 12) - 1
    estate_month = None
    max_shares = 0.0
    sec.dist_taxes = []  # G-23: the Israeli tax on each distribution, by grid year
    for m in range(1, T + 1):
        sec.comm = {'pct': 0.0, 'min': 2.5 * USD_ILS_0 * path.X(m)}
        for cash, jm in sched.get(m, []):
            sec.buy(cash, jm)
        sec.grow(g_nis)
        if m % 3 == 0:
            _, _, il = sec.distribute(m, 0.013 / 4, w_foreign)
            sec.dist_taxes.append(((m - 1) // 12 + 1, il))
        usd = sec.value() / (USD_ILS_0 * path.X(m))
        if estate_month is None and usd > 60000:
            estate_month = m
        max_shares = max(max_shares, sec.units() / (USD_ILS_0 * IVV_NAV))
    sec.comm = {'pct': 0.0, 'min': 2.5 * USD_ILS_0 * path.X(T)}
    out = sec.liquidate(T)
    return sec, out, path, estate_month, max_shares


def s17_s18_s19():
    rows = {}
    for sid, w, delta in (('S17', 0.25, 0.0003), ('S18', 0.30, 0.0003), ('S19', 0.0, 0.0007 + 0.0023)):
        rows[sid] = foreign_broker_etf(w, delta)
    fill = filled(f'start rate {USD_ILS_0} NIS per USD (Bank of Israel representative rate, 22 Oct 2026, [EDGE](<{USD_ILS_SRC}>)); '
                  f'share price USD {IVV_NAV} ([iShares IVV, NAV 21 Oct 2026](<{IVV_SRC}>)); distributions quarterly (ETF-30); no half-spread given (0)')
    common = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 0 | Filled-in inputs | — | {fill} |\n'
        f'| 1 | Return 6% in USD; shekel weakens 1% a year → NIS return (1.06 × 1.01) − 1 | method A-01, A-03 | — |\n'
        f'| 2 | Each contribution converted at 0.2% and bought with one order; commission USD 2.5 a trade while an order is under 250 shares (it always is here: at most {{shares}} shares) | {L("BRK-40", "BRK-23")} | — |\n'
        f'| 3 | Distributions 1.3% a year, quarterly; foreign withholding credited up to the Israeli 25%; at a foreign broker the Israeli part is paid by advance (timing ignored) | {L("TXF-08", "TXF-17", "TXF-18", "TXF-21")} | — |\n'
        f'| 4 | Exit: sell, commission USD 2.5, convert at 0.2%; 25% of the real gain against the exchange rate, by advance; the person reports the gain (form 1325), so each order\'s commission is in its lot\'s cost and the sale\'s comes off the consideration, the conversion fee in neither | {L("TXF-03", "TXF-02", "TXF-22", "TXS-06")} | — |\n')
    for sid, title, extra, wtext in (
            ('S17', 'US-domiciled distributing ETF at a foreign broker, with W-8BEN', f'| 5 | US withholding 25% with W-8BEN; Israel 25% fully credited → nothing more | {L("TXF-12", "TXF-13")} | — |\n', 'US 25% withheld, nothing more in Israel'),
            ('S18', 'Same ETF without a W-8BEN', f'| 5 | Without W-8BEN the US withholds 30%; credit capped at the Israeli 25%, so 5% is lost | {L("TXF-13", "TXF-18")} | — |\n', 'US 30% withheld; the extra 5% is lost'),
            ('S19', 'Irish distributing ETF at a foreign broker', f'| 5 | Irish fund: expense 0.07% + fund-level US withholding 0.23%; Irish withholding on its distributions open, 0 used; Israel 25% on distributions | {L("TXF-16")} | flag G-05 |\n', 'Irish withholding 0 (open, flagged); Israel 25% by advance')):
        sec, out, path, est, shares = rows[sid]
        body = common.replace('{shares}', f'{shares:.0f}') + extra + (
            f'\nResult: V_T = {f2(out["V"])}; real {f2(out["real_V"])}; foreign tax on distributions {f2(sec.foreign_tax)}, Israeli tax on distributions {f2(sec.tax_during)}; tax at exit {f2(out["tax"])} (real gain {f2(out["real_gain"])}).')
        flag = (f'flag "US estate tax exposure above USD 60,000 (TXF-27)" from month {est}' if sid != 'S19' and est else
                ('no US estate exposure: an Irish fund is not US-situs (TXF-27)' if sid == 'S19' else 'below USD 60,000 throughout'))
        section(sid, title, 'computed', body,
                f'Real V_T/I_T = {f2(out["real_V"])}; nominal V_T = {f2(out["V"])}; fees: {fees_line(sec, out)}; tax during: {wtext} (foreign {f2(sec.foreign_tax)}, Israeli {f2(sec.tax_during)}); tax at exit {f2(out["tax"])}; {flag}; {g23_tax(g23_bound(sec.dist_taxes + [(5, out["tax"])], 0.025), out["V"])}; timing note: advances by 30 April ignored. Filled in: start rate {USD_ILS_0} NIS/USD (BoI, 22 Oct 2026), share price USD {IVV_NAV} (iShares, 21 Oct 2026).')


def s26_fill():
    path = Path(0.025)
    tau26 = marginal_rate(200000 - 9000)
    ded = min(20566.0, 0.045 * min(200000.0, 293397.0))
    benefit = bracket_tax(200000) - bracket_tax(200000 - ded)
    res = {}
    for label, T, deposit_months in (('horizon (month 72)', 72, range(12, 73, 12)),
                                     ('first lawful exit (month 84), deposits stopped at month 72 (product D16)', 84, range(12, 73, 12))):
        s = defaultdict(list)
        for m in deposit_months:
            s[m].append((20566.0, m))
        r = run_provident(T, s, 0.06, path, direct=0.0011, balfee=lambda m: 0.006)
        res[label] = (r['B'], r['B'] / path.I(T))
    rows = [[k, f2(v[0]), f2(v[1])] for k, v in res.items()]
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 0 | Filled-in inputs | — | {filled("r_g 6%, π 2.5%, balance fee 0.6%, direct expenses 0.11% (as the employee study-fund example)")} |\n'
        f'| 1 | Deduction up to 4.5% of income (capped at 293,397): 9,000, worth its marginal tax (200,000 → 191,000, all in the 20% band) | {L("TXH-05", "TXG-02")} | {f2(benefit)} a year |\n'
        f'| 2 | All 20,566 is benefited; gains exempt after 6 years | {L("TXH-08", "TXH-09")} | — |\n'
        f'| 3 | First payment in December of year 1 → 6 years ends at month 84, after the 72-month horizon: locked at the horizon, listed with its value at month 84 | {L("TXH-09", "KH-11")} | — |\n\n'
        + table(['Point', 'Balance (nominal)', 'Real'], rows)
    )
    a, b_ = list(res.values())
    section('S26', 'Self-employed keren hishtalmut', 'computed', body,
            f'Deduction {f2(ded)} a year worth {f2(benefit)} at τ_m = {pct(tau26, 0)}; net outlay {f2(20566 - benefit)} a year for 20,566 deposited. Balance at the 72-month horizon {f2(a[0])} (real {f2(a[1])}), locked until month 84 (6 years from the first payment date); value at month 84, exempt, with deposits stopped at the horizon (product D16): {f2(b_[0])} (real {f2(b_[1])}); listed, not ranked. Filled in: r_g 6%, π 2.5%, fees as the employee study-fund example.')


def s28_s29_fill():
    path = Path(0.02)
    s_own = defaultdict(list)
    s_emp = defaultdict(list)
    for m in range(1, 121):
        s_own[m].append((1000.0 * path.I(m), m))
        s_emp[m].append((0.125 * 15000.0, m))
    own = run_provident(120, s_own, 0.05, path, balfee=lambda m: 0.0022, depfee=0.01, ins=0.015)
    emp = run_provident(120, s_emp, 0.05, path, balfee=lambda m: 0.0022, depfee=0.01, ins=0.015)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 0 | Filled-in inputs | — | {filled("age 30, r_g 5%, π 2%, selected fund 1% of deposits + 0.22% of balance, insurance 1.5% of deposits, employer 6.5% + 6% severance (as the 300 NIS pension example)")} |\n'
        f'| 1 | Existing 6% × 180,000 = 10,800 already exceeds the 8,148 cap → no credit on new money; gross = net = 1,000 × I_m | {L("TXP-02")} | — |\n'
        f'| 2 | Fees and insurance as the pension example | {L("PEN-23", "PEN-15")} | — |\n'
        f'| 3 | Locked until 60 and the annuity exit is blocked: listed with its gross balance at the horizon | {L("TXP-14")} (PEN OQ7) | G-03 |\n'
    )
    section('S28', 'Pension deposit, credit cap binding', 'computed', body,
            f'No part of the extra deposit earns the credit (existing 10,800 > cap 8,148; the text "10,800/year already credited" should read 8,148); gross = net = 1,000 × I_m. Gross balance at the 10-year horizon: {f2(own["B"])} nominal, {f2(own["B"] / path.I(120))} real; fees: deposit {f2(own["fees"]["deposit"])}, insurance {f2(own["fees"]["insurance"])}, balance {f2(own["fees"]["balance"])}; flag "exit: annuity rules, blocked"; listed, locked until 60. Employer line (1,875/month): {f2(emp["B"])} nominal, {f2(emp["B"] / path.I(120))} real. Filled in: age 30, r_g 5%, π 2%, fees, insurance and employer rates as the 300 NIS pension example.')

    inc, dep, thr, cap = 240000.0, 40000.0, 26436.0, 116400.0
    tier1 = min(dep, 0.11 * min(inc, cap))
    base = dep - thr
    ai = min(min(inc, cap), min(inc, 2.5 * cap) - cap)
    tier2 = min(base, 0.07 * ai) + min(0.04 * ai, max(0.0, base - 0.12 * ai))
    ded29 = tier1 + tier2
    rest = dep - ded29
    credited = max(min(rest, 2268.0), min(rest, 0.05 * min(inc, 2 * cap)))
    # the credit is worth at most the tax left after the deduction, at the brackets with no credit points (TXP-01, TXP OQ20, G-23)
    tax_left29 = bracket_tax(inc - ded29)
    credit29 = min(0.35 * credited, tax_left29)
    ded_value = bracket_tax(inc) - bracket_tax(inc - ded29)
    net29 = dep - ded_value - credit29

    def relief29(G, k, floor=False):
        """Grid year k's relief on a gross deposit G: the caps 116,400, 291,000 and 232,800 and the floor 2,268 are s.120ב amounts
        (TXP-06, TXP-04, TXP-02), as are the brackets; from 2028 each grows by π (TXG-09). The 26,436 test follows the average wage.
        `floor`: each tax the relief is valued against less the 2¼ credit points every resident has (TXG-36, TXG-05; G-23)."""
        c, a_cap, i_cap, fl = (indexed(x, k, 0.02) for x in (116400.0, 291000.0, 232800.0, 2268.0))
        t1 = min(G, 0.11 * min(inc, c))
        add = min(min(inc, c), max(0.0, min(inc, a_cap) - c))
        b = max(0.0, G - thr)
        t2 = min(b, 0.07 * add) + min(0.04 * add, max(0.0, b - 0.12 * add))
        d = min(G, t1 + t2)
        sched = sched_in(k, 0.02)
        pts = indexed(POINTS, k, 0.02) if floor else 0.0
        left = max(0.0, bracket_tax(inc - d, sched) - pts)
        return max(0.0, bracket_tax(inc, sched) - pts) - left + min(0.35 * min(G - d, max(fl, 0.05 * min(inc, i_cap))), left)

    def gross29(k, floor=False):
        """Equal net outlay (F-30): the gross deposit of grid year k whose net cost is the year-1 net, by bisection."""
        lo, hi = net29, 3 * net29
        for _ in range(200):
            mid = (lo + hi) / 2
            if mid - relief29(mid, k, floor) < net29:
                lo = mid
            else:
                hi = mid
        return (lo + hi) / 2
    g29 = {k: gross29(k) for k in range(1, 21)}
    s29 = defaultdict(list)
    for m in range(1, 241):
        s29[m].append((g29[(m - 1) // 12 + 1] / 12.0, m))
    r29 = run_provident(240, s29, 0.05, path, balfee=lambda m: 0.0022, depfee=0.01, ins=0.015)
    # G-23: the same run with the relief valued at the floor of credit points
    s29f = defaultdict(list)
    for m in range(1, 241):
        s29f[m].append((gross29((m - 1) // 12 + 1, True) / 12.0, m))
    fall29 = r29['B'] - run_provident(240, s29f, 0.05, path, balfee=lambda m: 0.0022, depfee=0.01, ins=0.015)['B']
    g23_29 = ('no G-23: at its income the tax after the 2¼ credit points (TXG-36 at TXG-05\'s value) still covers the relief, so the run at '
              'that floor leaves the same' if fall29 < 0.005 else g23_floor(fall29, r29['B']))
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 0 | Filled-in inputs | — | {filled("r_g 5%, π 2%, fund fees 1% + 0.22%, insurance 1.5% (as the 300 NIS pension example); deposits 40,000/12 a month, constant nominal")} |\n'
        f'| 1 | Deposits 40,000 ≥ 26,436 → beneficiary member | {L("TXP-03")} | yes |\n'
        f'| 2 | First tier: 11% × min(240,000, 116,400) | {L("TXP-06", "TXP-31")} | {f2(tier1)} |\n'
        f'| 3 | Second tier on the base 40,000 − 26,436 with additional income {f2(ai)}: min(base, 7% × AI) + min(4% × AI, base − 12% × AI if positive) | {L("TXP-31")} | {f2(tier2)} |\n'
        f'| 4 | Deduction worth its marginal tax: 240,000 → {f2(inc - ded29)} | {L("TXG-02")} | {f2(ded_value)} |\n'
        f'| 5 | Rest {f2(rest)} to the s.45A(e) credit, cap 5% × min(240,000, 232,800) | {L("TXP-04")} | credited {f2(credited)}, credit {f2(credit29)} |\n'
        f'| 5b | The credit is worth at most the tax left after the deduction (TXP OQ20): the tax at the brackets on {f2(inc - ded29)}, without credit points (G-23), is {f2(tax_left29)}, so the cap on the credit does not bind | {L("TXP-01", "TXG-02")} | no change |\n'
        f'| 5a | From 2028 the caps, the floor and the brackets grow by π each year (frozen to 2027, then the CPI rise of each year before); the same net outlay {f2(net29)} then buys gross deposits of {f2(g29[3])} in 2028, {f2(g29[10])} in 2035 and {f2(g29[20])} in 2045 (F-30 solved each year) | {L("TXG-09", "TXG-06", "TXP-06", "TXP-04")} | — |\n'
        f'| 6 | Exit blocked (annuity), listed with the gross balance at the horizon | {L("TXP-14")} (PEN OQ7) | G-03 |\n'
        f'| 7 | G-23: the same run with the deduction and the credit valued against each tax less the 2¼ credit points every resident has, the points grown with prices from 2028 as the brackets are | {L("TXG-36", "TXG-05")}; method G-23, §13 | leaves {f2(fall29)} less, against θ × V of {f2(THETA / 100 * r29["B"])} |\n'
    )
    section('S29', 'Beneficiary member, self-employed', 'computed', body,
            f'Deposit side: deduction {f2(ded29)} (first tier {f2(tier1)}, second tier {f2(tier2)}) worth {f2(ded_value)}; credit 35% × {f2(credited)} = {f2(credit29)}; total relief {f2(ded_value + credit29)} a year, so 40,000 deposited costs {f2(dep - ded_value - credit29)} net. Gross balance at 20 years: {f2(r29["B"])} nominal, {f2(r29["B"] / path.I(240))} real; flag "exit: annuity rules, blocked"; 0.5% credit and age-50 enlargement blocked (G-13); {g23_29}. Filled in: r_g 5%, π 2%, fees and insurance as the 300 NIS pension example.')


def s32_fill():
    path = Path(0.02)
    g = mrate(0.03)
    B = 0.0
    paid = 0.0
    grants = 0.0
    for m in range(1, 253):
        if m <= 216:
            k = (m - 1) // 12 + 1
            amt = 2 * 58.0 * path.I(12 * (k - 1))
            B += amt
            paid += amt
        B *= (1.0 + g)
        if m in (36, 156, 252):
            ga = (582.0 if m == 252 else 291.0) * path.I(m)
            B += ga
            grants += ga
        if m == 216:
            b18, int18 = B, B - paid - grants
    int21 = B - paid - grants
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 0 | Filled-in inputs | — | {filled("3% kept after 18 (same rate)")} |\n'
        f'| 1 | Deposits and grants as the provident child-savings example (boy; grant at 13 = month 156; 582 at 21) | {L("CS-03", "CS-04", "CS-13")} | — |\n'
        f'| 2 | Bank track: fixed unlinked 3%, compounded annually-effective | {L("CS-23")} (public rate data stale) | — |\n'
        f'| 3 | Tax at withdrawal on an unlinked bank deposit: 15% of the nominal gain, withheld (the rate the Ordinance sets on unlinked interest, s.125ג(ג)(1); applying it to child savings is the site reading, labelled) | {L("TXK-29", "TXK-20")} | — |\n'
    )
    section('S32', 'Child savings, bank route', 'computed', body,
            f'At 18 (boy): {f2(b18)} nominal, {f2(b18 / path.I(216))} real; interest {f2(int18)}; tax if withdrawn {f2(0.15 * int18)}. At 21: {f2(B)} nominal, {f2(B / path.I(252))} real; interest {f2(int21)}; tax if withdrawn {f2(0.15 * int21)} (15% of the nominal gain, label "reading", TXK-29); net {f2(B - 0.15 * int21)}. Flag "rates data stale". Filled in: 3% after 18.')


def s41_fill():
    B = 60000.0
    pi = 0.03
    cc = 0.85 * 0.005
    rows = []
    # the bank average is the Bank of Israel's series (BANK-22), a weighted average of effective annual rates (BANK-53), so its month is (1 + r)^(1/12) - 1; the person's offer is the bank's annual nominal rate, paid once at maturity (BANK-50);
    # the makam's yield is effective
    rows.append(['one-month deposit, bank average 3.2% ("average paid at this bank last month")', f2(B * ((1 + 0.85 * mrate(0.032)) - (1 + cc) ** (1 / 12)))])
    for name, r in (('one-month deposit, own offer 3.6% ("entered by you")', 0.036),):
        rows.append([name, f2(B * ((1 + 0.85 * term_rate(r, 1)) - (1 + cc) ** (1 / 12)))])
    for name, r in (('makam 3.9% (no commission given)', 0.039),):
        rows.append([name, f2(B * ((1 + 0.85 * r) ** (1 / 12) - (1 + cc) ** (1 / 12)))])
    n = (1 + mrate(0.0325) - 0.0018 / 12) ** 12 - 1
    net = n - 0.25 * max(0.0, n - pi)
    rows.append(['daily money-market fund (BoI 3.25%, δ 0.18%), one-year hold', f2(B * ((1 + net) ** (1 / 12) - (1 + cc) ** (1 / 12)))])
    # coverage line (F-83): the current account is the baseline, the three cash options are compared
    cov = [('current account', 'baseline', 'where the money is now (F-60)')]
    cov += [(c, 'compared', 'F-60') for c in ('bank deposit, one month', 'makam', 'daily money-market fund')]
    cs = 'takes the NII amounts and the parent\'s matching deposit only (method section 8; CS-02, CS-04, CS-16)'
    cov += [(c, 'not eligible', cs) for c in ('child savings, provident route', 'child savings, bank route')]
    cov += [(c, 'not evaluated', 'not run by the idle-cash preset (G-28); see the full goal comparison') for c in (
        'savings plan', 'renewable money-market fund', 'government bond', 'brokerage account', 'kupat gemel lehashkaa',
        'keren hishtalmut', 'comprehensive pension fund', 'general pension fund', 'provident fund for annuity',
        'IRA in a study fund', 'IRA in a provident fund')]
    cov += [(t, 'not evaluated', 'tier 2, open questions (G-24)') for t in (
        'savings policies', 'executive insurance', 'structured deposits', 'corporate bonds', 'managed and robo portfolios',
        'foreign-currency deposits', 'REITs', 'gold via funds', 'Amendment 190 deposits')]
    L('CS-02', 'CS-04', 'CS-16')
    order = ['baseline', 'compared', 'not eligible', 'not evaluated']
    counts = [(o, sum(1 for c in cov if c[1] == o)) for o in order]
    assert len({c[0] for c in cov}) == len(cov) == sum(n for _, n in counts)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 0 | Filled-in inputs | — | {filled("π 3% (as the daily money-market fund example)")} |\n'
        f'| 1 | Amount considered: 80,000 − 20,000 that must stay available = 60,000 | product D13 | 60,000 |\n'
        f'| 2 | Current account 0.5%, 15% withheld; deposits and makam 85% of the rate after tax; the own offer is the bank\'s annual nominal rate, a one-month deposit paying it × 1/12 at maturity (BANK-50); the bank average is the Bank of Israel\'s series (BANK-22), a weighted average of effective annual rates (BANK-53), so its month is (1 + 3.2%)^(1/12) − 1 = {f6(mrate(0.032))} | {L("TXI-08", "TXI-03", "TXI-11", "BANK-50", "BANK-22", "BANK-53")} | — |\n'
        f'| 3 | Daily money-market fund: one-year return {pct(n, 3)}, tax 25% of the part above inflation → {pct(net, 3)} after tax | {L("MF-34", "TXS-12")} | — |\n'
        f'| 4 | Monthly cost = 60,000 × [(1 + r_alt after tax)^(1/12) − (1 + r_cc after tax)^(1/12)], where a one-month deposit\'s (1 + r_alt after tax)^(1/12) is its month after tax: 1 + 0.85 × r/12 at the own offer, 1 + 0.85 × ((1 + r)^(1/12) − 1) at the bank average | method F-60, F-07 | see table |\n'
        f'| 5 | Coverage line: every tier-1 wrapper and tier-2 instrument accounted for once; the preset runs only the cash options with a sourced or entered rate | method F-60, F-83, G-28; product D17 | see second table |\n\n'
        + table(['Alternative', 'Monthly cost of leaving 60,000 in the current account'], rows)
        + '\n\n' + table(['Candidate', 'Outcome', 'Reason'], [[c, o, r] for c, o, r in cov])
        + f'\n\nConsidered {len(cov)}: ' + ', '.join(f'{o} {n}' for o, n in counts)
    )
    section('S41', 'Idle-cash preset', 'computed', body,
            'Monthly cost of leaving 60,000 in the current account: ' + '; '.join(f'{r[0]} {r[1]}' for r in rows) +
            '. BoI rate labelled as the source of the fund\'s return (proxy). Coverage line (F-83): considered ' + str(len(cov)) + '; ' + '; '.join(f'{o} {n}' for o, n in counts) +
            '; child savings (both routes) not eligible; savings plan, renewable money-market fund, government bond, brokerage account and the provident wrappers not evaluated (G-28); tier 2 not evaluated (G-24). Filled in: π 3% for the fund row.')


def s46_fill():
    path = Path(0.025)
    T = 180

    def run(bal, amt):
        s = defaultdict(list)
        s[1].append((amt, 0))
        r = run_provident(T, s, 0.06, path, balfee=lambda m: bal)
        return r['B'] / path.I(T)
    a_fee, a0 = run(0.009, 80000.0), run(0.0, 80000.0)
    b_fee, b0 = run(0.006, 40000.0), run(0.0, 40000.0)
    a_moved = run(0.006, 80000.0)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 0 | Filled-in inputs | — | {filled("r_g 6%, π 2.5%")} |\n'
        f'| 1 | Consolidation: annuity fund to annuity fund is a permitted transfer route; barred only in the reg. 4 cases | {L("PF-17")} | allowed |\n'
        f'| 2 | Fee cost over 15 years, real: V(no fee) − V(fee), gross (exit blocked for annuity funds) | method F-61; {L("PF-02")} | see result |\n'
        '| 3 | Child-savings default check | (CS OQ10) | blocked |\n'
    )
    section('S46', 'Holdings review: parental kupot gemel', 'computed', body,
            f'Consolidation: allowed (annuity fund to annuity fund, PF-17); barred only if a loan, attachment or started annuity applies. Fee cost over 15 years (real): 0.9% on 80,000 = {f2(a0 - a_fee)}; 0.6% on 40,000 = {f2(b0 - b_fee)}; moving the 80,000 into the 0.6% fund is worth {f2(a_moved - a_fee)}. Child-savings default check blocked (CS OQ10). Filled in: r_g 6%, π 2.5%.')


def s47_fill():
    T = 120
    path = Path(0.02)
    dep = deposit_ladder(T, 10000.0, 500.0, path, True, term_rate(0.035, 1))
    sec11, sn11, o11 = mmf_daily(T, 10000.0, 500.0, path, 0.0325, 0.0018)
    sec14, sn14, o14, _ = run_etf(T, 10000.0, 500.0, 0.05, 0.02)
    sched = kgl_schedule(T, 10000.0, 500.0, path)
    r20 = run_provident(T, sched, 0.05, path, direct=0.0010, balfee=lambda m: 0.008)
    e20 = kgl_exit(r20, path, T)
    sp = defaultdict(list)
    sp[1].append((10000.0, 0))
    for m in range(1, T + 1):
        sp[m].append((500.0 * path.I(m) + 331.80 / 12, m))
    rp = run_provident(T, sp, 0.05, path, balfee=lambda m: 0.0022, depfee=0.01, ins=0.015)
    rows = [[i + 1, f2(dep['snaps'][i]['real_B']), f2(sn11[i]['real_B']), f2(sn14[i]['real_B']),
             f2(r20['snaps'][i]['real_B']), f2(rp['snaps'][i]['real_B'])] for i in range(10)]
    body = (
        f'{filled("pension row uses the 300 NIS pension example terms (salary 10,000, existing 6%, credit 331.80 a year, fees and insurance)")}\n\n'
        'Real balance before exit tax at each year end (series); exit values below.\n\n'
        + table(['Year', 'Deposit (3.5%)', 'Daily MMF', 'ETF (r_g 5%)', 'Kupat gemel lehashkaa (r_g 5%)', 'Pension, gross (exit blocked)'], rows)
        + f'\n\nExit at year 10 (real): deposit {f2(dep["real_V"])}; MMF {f2(o11["real_V"])}; ETF {f2(o14["real_V"])}; KGL {f2(e20["realV25"])} (25% real); pension: gross {f2(rp["B"] / path.I(T))}, exit blocked.\n\n'
        f'Rules as in the deposit, money-market, ETF, kupat gemel lehashkaa and pension examples ({L("TXI-03", "TXS-12", "TXS-13", "TXK-07", "TXP-02")}). The study fund is not shown: an employee cannot put this money in (product D15), and the illustration has no self-employed income.'
    )
    section('S47', 'Illustrative timeline for guide pages', 'computed', body,
            f'Real value at year 10 after exit tax: deposit {f2(dep["real_V"])}, daily MMF {f2(o11["real_V"])}, ETF {f2(o14["real_V"])}, kupat gemel lehashkaa {f2(e20["realV25"])}; pension gross {f2(rp["B"] / path.I(T))} (exit blocked); yearly series in workings.md. Study fund not shown (product D15). Filled in: pension terms from the 300 NIS pension example.')


def s50_fill():
    path = Path(0.025)

    def run(pct_):
        sec = Sec(path, delta=0.011085, spread=0.0005, comm={'pct': pct_, 'min': 25.0}, custody={'pct': 0.0015, 'min': 15.0})
        sched = contrib_schedule(60, 10000.0, 2000.0, path, True)
        run_sec2(sec, 60, sched, mrate(0.06))
        return sec.liquidate(60)
    oa, ob = run(0.003), run(0.0025)
    va, vb = oa['real_V'], ob['real_V']
    g23_50 = [g23_tax(g23_bound(o['taxes'], 0.025), o['V']) for o in (ob, oa)]
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 0 | Filled-in inputs | — | {filled("two brokers built from the broker-comparison example: bank A as listed (0.3% min 25, custody 0.15%/q min 15) and a bank A2 identical except 0.25% commission; 10,000 now + 2,000 a month, 5 years, ETF and market as that example")} |\n'
        f'| 1 | Tie when |V1 − V2| / max < θ (P-01 = {THETA}%) | method F-80 | {tie_text(va, vb)} |\n'
    )
    section('S50', 'Tie', 'computed', body,
            f'Bank A2 {f2(vb)} vs bank A {f2(va)} (real, after fees and tax): {tie_text(va, vb)} → declared tie; bank A2: {g23_50[0]}; bank A: {g23_50[1]}. Filled in: both providers constructed from the broker-comparison example.')


# --------------------------------------------------------------------------
# Follow-ups, 2026-10-26: the falling index, the relief from 60 on a kupat gemel lehashkaa, the child-savings fee after
# 21 at the legal cap, and money-market custody at a non-bank member. Same ledgers as above.
# --------------------------------------------------------------------------

def s51():
    path = Path(0.025)
    T = 60
    sched = kgl_schedule(T, 80000.0, 0.0, path)
    res = run_provident(T, sched, 0.06, path, direct=0.0010, balfee=lambda m: 0.008)
    ex = kgl_exit(res, path, T)
    Y = 60000.0
    r = max(0.0, ex['real_gain'])
    ts = slice_tax_capped(Y, r, 0.25)
    V = res['B'] - ts
    # G-23: the tax at exit in grid year 5, at the age-60 brackets beside the other income
    g23_51 = g23_tax(g23_bound([(5, ts)], 0.025, Y), V, Y)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | Ledger as S20 with 80,000 now (within the 83,641 ceiling), no monthly, 60 months | as S20; {L("KGL-03")} | gross {f2(res["B"])} |\n'
        f'| 2 | Lump sum: gains are interest income at up to 25%, on the real gain | {L("TXK-05", "TXK-06", "TXK-07")} | real gain {f2(ex["real_gain"])} |\n'
        f'| 3 | The person reaches 60 in the exit tax year: the reduced 10/14/20/31% brackets apply to all their taxable income; 25% is a maximum rate, so lower brackets apply first, and the gains are the top slice | {L("TXK-06", "TXG-04", "TXG-07")} | — |\n'
        f'| 4 | Tax = Σ over the slice from Y = 60,000 to Y + real of min(bracket rate, 25%) | {L("TXG-07")} | {f2(ts)} |\n'
        f'| 5 | At the full rate it would be 25% of the real gain. The manager withholds 20% (reg. 3(א)) and the final tax is settled against it in the return (A-14 on): every part of this slice is below 20%, so the difference comes back | {L("TXK-26", "TXG-25")} | full {f2(ex["tax25real"])}, relief {f2(ex["tax25real"] - ts)} |\n'
        f'| 6 | Surtax: Y + real is far below the threshold | {L("TXG-09")} | 0 |\n'
    )
    section('S51', 'Kupat gemel lehashkaa, lump sum at 60 with low other income', 'computed', body,
            f'Gross balance {f2(res["B"])}; real gain {f2(ex["real_gain"])}; tax at the brackets {f2(ts)} (method F-44 with F-42); at the full 25% it would be {f2(ex["tax25real"])}, so the relief is {f2(ex["tax25real"] - ts)}; V_T {f2(V)}, real {f2(V / path.I(T))}; fees: balance {f2(res["fees"]["balance"])}, direct expenses {f2(res["fees"]["direct"])}; flag TXK-26 (the manager withholds 20%; the final tax is settled in the return); {g23_51}.')


def s52():
    common = dict(index='X', delta=0.0007 + 0.0023, spread=0.0, custody={'pct': 0.0015, 'min': 0.0})
    sa, sna, oa, pa = run_etf(60, 100000.0, 0.0, 0.06, 0.025, f=-0.03, **common)
    sb, snb, ob, pb = run_etf(60, 100000.0, 0.0, -0.01, 0.025, f=-0.03, **common)
    # The same lots without the rule, for the record: cost indexed by X_T/X_buy whichever way X moved.
    def unfloored(sec, out):
        jt = sec.path.X(60)
        share = out['consideration'] / out['gross_or_B']
        return sum(l[0] * sec.P * share - sec.cost(l) * jt / l[2] for l in sec.lots) - out['deductible_exit_year']
    ua, ub = unfloored(sa, oa), unfloored(sb, ob)
    nom_a = oa['consideration'] - sum(sa.cost(l) for l in sa.lots)
    cost_b = sum(sb.cost(l) for l in sb.lots)
    fall_b = sum(sb.cost(l) * (1 - sb.path.X(60) / l[2]) for l in sb.lots)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | As S16 (TASE foreign fund, 90% test met, so the exchange rate is the index) with the shekel strengthening: f = −3% a year, X_60 = {f6(pa.X(60))} | {L("TXF-04")} | — |\n'
        f'| 2 | (a) r_g 6% in shekels: each lot\'s inflationary amount would be negative; it is 0, so the real gain is the nominal gain (the bank\'s withholding counts no exit-year custody, TXS OQ12, method G-20) | {L("TXS-02", "TXF-04")} | nominal gain {f2(nom_a)}, real gain {f2(oa["real_gain"])} (without the rule {f2(ua)}) |\n'
        f'| 3 | (a) Tax 25% of that gain | {L("TXF-02", "TXS-09")} | {f2(oa["tax"])} |\n'
        f'| 4 | (b) r_g −1% in shekels: the sale ends in a nominal loss of {f2(cost_b - ob["consideration"])}, smaller than the part caused by the fall, {f2(fall_b)}; that part is not allowable, so no loss is left, and no tax | {L("TXS-02", "TXF-04")} | real gain {f2(ob["real_gain"])} (without the rule {f2(ub)}, which would have been taxed) |\n'
        f'| 5 | (b) Tax | {L("TXF-02")} | {f2(ob["tax"])} |\n\n'
        + f'(a) V_T {f2(oa["V"])}, real {f2(oa["real_V"])}; fees: {fees_line(sa, oa)}.  \n'
        + f'(b) V_T {f2(ob["V"])}, real {f2(ob["real_V"])}; fees: {fees_line(sb, ob)}.'
    )
    section('S52', 'TASE foreign fund when the shekel strengthens', 'computed', body,
            f'(a) r_g 6%: nominal gain {f2(nom_a)}; real gain {f2(oa["real_gain"])} (the inflationary amount is 0, not negative; without the rule it would be {f2(ua)}); tax at exit {f2(oa["tax"])}; V_T {f2(oa["V"])}, real {f2(oa["real_V"])}; {g23_tax(g23_bound(oa["taxes"], 0.025), oa["V"])}. (b) r_g −1%: real gain {f2(ob["real_gain"])} (the nominal loss is smaller than the fall, so none of it is allowable; without the rule {f2(ub)}); tax at exit {f2(ob["tax"])}; V_T {f2(ob["V"])}, real {f2(ob["real_V"])}; no loss is left, so no G-07.')


def s53():
    sec, snaps, out, path = run_etf(60, 20000.0, 2000.0, 0.06, -0.01)
    pk = Path(-0.01)
    sched = kgl_schedule(60, 20000.0, 2000.0, pk)
    res = run_provident(60, sched, 0.06, pk, direct=0.0010, balfee=lambda m: 0.008)
    ex = kgl_exit(res, pk, 60)
    nom = out['consideration'] - sum(sec.cost(l) for l in sec.lots)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | (a) As S14 (Israeli ETF, CPI index) with π = −1%: monthly 2,000 × I_m, so contributions fall with the index; I_60 = {f6(path.I(60))} | method A-04; {L("TXS-14")} | — |\n'
        f'| 2 | (a) Each lot was bought at a higher CPI than at the sale: its inflationary amount is 0, so the real gain is the nominal gain (the bank\'s withholding counts no exit-year custody, TXS OQ12, method G-20) | {L("TXS-02", "TXG-12", "TXS-06")} | nominal {f2(nom)}, real {f2(out["real_gain"])} |\n'
        f'| 3 | (a) Tax 25% | {L("TXS-13", "TXS-09")} | {f2(out["tax"])} |\n'
        f'| 4 | (b) As S20 (kupat gemel lehashkaa) with π = −1%: with a falling CPI there is no gain equal to linkage, so each deposit counts at its amount and the base is the nominal gain (reading of s.3(ה4)(3) with s.9(13)) | {L("TXK-05", "TXK-07")} | real gain {f2(ex["real_gain"])} = nominal {f2(ex["nominal_gain"])} |\n'
        f'| 5 | (b) Tax 25% | {L("TXK-07")} | {f2(ex["tax25real"])} |\n\n'
        + f'(a) V_T {f2(out["V"])}, real {f2(out["real_V"])}; fees: {fees_line(sec, out)}.  \n'
        + f'(b) gross {f2(res["B"])}; V_T {f2(ex["V25"])}, real {f2(ex["realV25"])}; fees: balance {f2(res["fees"]["balance"])}, direct {f2(res["fees"]["direct"])}.'
    )
    section('S53', 'Israeli ETF and kupat gemel lehashkaa under CPI deflation', 'computed', body,
            f'(a) ETF: nominal gain {f2(nom)}; real gain {f2(out["real_gain"])} (inflationary amount 0); tax at exit {f2(out["tax"])}; V_T {f2(out["V"])}, real {f2(out["real_V"])}; {g23_tax(g23_bound(out["taxes"], -0.01), out["V"])}. (b) Kupat gemel lehashkaa: real gain {f2(ex["real_gain"])}, equal to the nominal gain; tax at exit {f2(ex["tax25real"])}; V_T {f2(ex["V25"])}, real {f2(ex["realV25"])}; label "reading" on TXK-07; {g23_tax(g23_bound([(5, ex["tax25real"])], -0.01), ex["V25"])}. The run reads a year after 2027 at a falling CPI, and what a fall does to the s.120ב amounts is open (TXG OQ17, method F-119) between three readings (lowered, held, carried); the income in the scenario never reaches the amounts under any of them, so every reading gives these figures and the run carries the flag TXG-OQ17; the deposits to the kupat gemel lehashkaa never reach its yearly ceiling, whose fall is open too (KGL OQ15, proposed), so (b) carries KGL-OQ15 as well.')


def s54():
    path = Path(0.02)
    out = {}
    for name, fee in (('cap', 0.0105), ('entered', 0.0023)):
        grants = [(36, 291.0 * path.I(36)), (156, 291.0 * path.I(156)), (252, 582.0 * path.I(252))]
        g = mrate(0.06)
        B, fees = 0.0, 0.0
        principal = []
        for m in range(1, 301):
            if m <= 216:
                k = (m - 1) // 12 + 1
                amt = 2 * 58.0 * path.I(12 * (k - 1))
                B += amt
                principal.append((amt, m))
            B *= (1.0 + g)
            if m > 252:  # NII pays until 21; then the fee comes out of the savings (CS-18)
                f = fee / 12.0 * B
                fees += f
                B -= f
            for gm, ga in grants:
                if gm == m:
                    B += ga
                    principal.append((ga, gm))
        real = B - sum(a * path.I(300) / path.I(j) for a, j in principal)
        tax = 0.25 * max(0.0, real)
        out[name] = {'B': B, 'fees': fees, 'real_gain': real, 'tax': tax, 'V': B - tax}
    c, e = out['cap'], out['entered']
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | As S31 (boy, doubled, r_g 6%, π 2%), withdrawn at 25 (month 300) | as S31 | — |\n'
        f'| 2 | No fees until 21 (NII pays); after 21 the fee comes out of the savings, within the general cap: up to 1.05% a year of the balance and 4% of deposits (no deposits after 18) | {L("CS-18", "PF-02")} | — |\n'
        f'| 3 | (a) The site\'s figure is the cap, an upper bound ("עד"): 1.05%/12 of the month-end balance, months 253 to 300 | {L("CS-18")} | fees {f2(c["fees"])} |\n'
        f'| 4 | (b) A rate the person enters from their manager\'s bylaw replaces the cap; here 0.23%, the rate two companies state | {L("CS-30")} | fees {f2(e["fees"])} |\n'
        f'| 5 | Tax at withdrawal: 25% of the real gain (TXK-23, from the law) | {L("TXK-20", "TXK-23")} | (a) {f2(c["tax"])}, (b) {f2(e["tax"])} |\n\n'
        + table(['Case', 'Balance at 25', 'Fees after 21', 'Real gain', 'Tax', 'Net', 'Net / I_300'],
                [[lab, f2(r['B']), f2(r['fees']), f2(r['real_gain']), f2(r['tax']), f2(r['V']), f2(r['V'] / path.I(300))] for lab, r in (('(a) cap', c), ('(b) entered 0.23%', e))])
    )
    section('S54', 'Child savings, provident route, withdrawn at 25', 'computed', body,
            f'(a) At the legal cap (1.05% of the balance after 21, labelled "עד"): balance at 25 {f2(c["B"])}; fees after 21 {f2(c["fees"])}; tax if withdrawn {f2(c["tax"])} (25% of the real gain {f2(c["real_gain"])}); net {f2(c["V"])}, real {f2(c["V"] / path.I(300))}; flag "fee after 21 at the cap". (b) With an entered 0.23%: balance {f2(e["B"])}; fees after 21 {f2(e["fees"])}; tax {f2(e["tax"])}; net {f2(e["V"])}, real {f2(e["V"] / path.I(300))}.')


def s55():
    path = Path(0.03)
    sec = Sec(path, delta=0.0018, custody={'pct': 0.001, 'min': 0.0})
    sched = contrib_schedule(24, 50000.0, 1000.0, path, True)
    snaps = run_sec2(sec, 24, sched, mrate(0.0325))
    out = sec.liquidate(24)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | As S11 (daily money-market fund, BoI 3.25% as the proxy, δ 0.18%) at a TASE member that is not a bank | {L("MF-34", "MF-16")} | — |\n'
        f'| 2 | A bank may not charge custody on money-market units; that ban binds banks only, and the distribution-fee regulations leave out an investment marketer, so no rule limits a non-bank member\'s custody: its tariff line applies (scenario: 0.1% a quarter, no minimum; regulators report it is customarily waived, which is practice, not a term) | {L("BRK-17", "MF-26", "MF-27")} | custody {f2(sec.fees["custody"])} |\n'
        f'| 3 | Custody is paid by removing units oldest first; the member withholds, and no document of it confirms that its withholding counts the exit-year custody, so none is deducted from the gain | {L("TXS-06")}, TXS OQ12; method G-20 | deducted {f2(out["deductible_exit_year"])} |\n'
        f'| 4 | Exit: 25% of the real gain | {L("TXS-12", "TXS-09")} | real gain {f2(out["real_gain"])} → tax {f2(out["tax"])} |\n\n'
        + year_table(snaps)
        + f'\n\nResult: V_T = {f2(out["V"])}; real {f2(out["real_V"])}.'
    )
    section('S55', 'Daily money-market fund at a non-bank member', 'computed', body,
            f'Real V_T/I_T = {f2(out["real_V"])}; nominal V_T = {f2(out["V"])}; fees: fund (δ) {f2(sec.fees["fund"])}, trade 0, custody {f2(sec.fees["custody"])}; tax at exit {f2(out["tax"])} (25% of real gain {f2(out["real_gain"])}).')


def s57():
    """S08 with other income above the surtax threshold: the surtax on each year's coupons is paid during the run (F-43, method §13)."""
    p3 = Path(0.03)
    base = bond_run(36, 100000.0, 0.0375, p3, False, 0.15)
    r = bond_run(36, 100000.0, 0.0375, p3, False, 0.15, surtax_rate=0.03)
    st = r['surtax']
    rows = [[m // 12, f2(cp), f2(0.03 * cp)] for m, cp, tx in r['coupons']]
    surtax_total = sum(x for _, x in st)
    # the nominal gap to S08, by what makes it: the surtax, and the coupons after their 15% the units it took would have paid, less the
    # custody and the commissions (the reinvested coupons' and the sale's) those units would have paid
    lost_coupons = sum(cp for _, cp, _ in base['coupons']) - sum(cp for _, cp, _ in r['coupons'])
    lost_net = lost_coupons * (1 - 0.15)
    saved_fees = (base['fees']['custody'] - r['fees']['custody']) + (base['fees']['trade'] - r['fees']['trade'])
    gap_exact = base['V'] - r['V']
    assert abs(surtax_total + lost_net - saved_fees - gap_exact) < 0.005, (surtax_total, lost_net, saved_fees, gap_exact)
    # the parts as the reader can add them: each from the figures as printed (S08's and S57's values and fees, the table's surtax by year),
    # the coupons the units would have paid as what is left of the gap, which is the unrounded part to the agora
    P = lambda x: float(f2(x).replace(',', ''))
    gap = P(base['V']) - P(r['V'])
    surtax_total = sum(P(0.03 * cp) for _, cp, _ in r['coupons'])
    saved_fees = (P(base['fees']['custody']) - P(r['fees']['custody'])) + (P(base['fees']['trade']) - P(r['fees']['trade']))
    lost_net = round(gap - surtax_total + saved_fees, 2)
    assert abs(lost_net - lost_coupons * (1 - 0.15)) < 0.015, (lost_net, lost_coupons * (1 - 0.15))
    real_gap = P(base['real_V']) - P(r['real_V'])
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | As S08, with other income of 1,000,000 a year, above the surtax threshold in every year (721,560 through 2027, then indexed) | {L("TXG-09", "TXG-06")} | — |\n'
        f'| 2 | Surtax 3% on each year\'s coupons, the income above the threshold; the capital-source surtax is 0, since the capital income (the coupons) stays below its threshold | {L("TXG-09", "TXG-10")} | see table |\n'
        f'| 3 | The surtax is settled through the return, never withheld, and leaves the account at the year\'s close: units removed at 100, oldest first, as custody is; the year-3 surtax comes off the sale\'s cash | {L("TXG-11")}; method F-43 | Σ {f2(surtax_total)} |\n'
        f'| 4 | What the account is short of at the horizon, in nominal terms: the surtax {f2(surtax_total)}, plus the coupons after their 15% the units it took would have paid, {f2(lost_net)}, less the custody and commissions those units would have paid, {f2(saved_fees)}, each from the figures as printed; in today\'s money the gap is {f2(real_gap)} | method F-43 | {f2(gap)} less than S08 |\n'
        f'| 5 | Year 3 is 2028: the run reads the s.120ב amounts indexed past their freeze, and, as S08, leaves out credit points; neither raises a flag (methods G-36, G-23: G-23 is raised on the relief of deposits alone) | {L("TXG-06")}; method F-119 | no flag |\n\n'
        + table(['Year', 'Coupon', 'Surtax 3%'], rows)
        + f'\n\nResult: V_T = {f2(r["V"])}; real {f2(r["real_V"])}; fees: trade {f2(r["fees"]["trade"])}, custody {f2(r["fees"]["custody"])}; tax during {f2(r["tax_during"])}; tax at exit {f2(r["tax_exit"])}.'
    )
    section('S57', 'Unlinked government bond above the surtax threshold', 'computed', body,
            f'Real V_T/I_T = {f2(r["real_V"])}; nominal V_T = {f2(r["V"])}; fees: trade {f2(r["fees"]["trade"])}, custody {f2(r["fees"]["custody"])}; tax during {f2(r["tax_during"])} (15% of coupons, and the surtax {f2(surtax_total)}, 3% of them, paid out of the account at each year\'s close); tax at exit {f2(r["tax_exit"])}; nominal V_T {f2(gap)} less than S08 (the surtax {f2(surtax_total)}, plus the coupons after tax the units it took would have paid, {f2(lost_net)}, less the custody and commissions those units would have paid, {f2(saved_fees)}, each from the figures as printed), real {f2(real_gap)} less; flags "settled through the return", G-21, from month 12.')


def s56():
    """The fee page (/deal) on kupat gemel lehashkaa: P-05's example on Harel's binding documents (data/fees/harel@2026-11-07.json),
    0.7% of the balance and 0% of deposits for PF-13's five years, then the regulation's caps 1.05% and 4% (A-19, D83)."""
    now, monthly, years, r, pi = 10000.0, 500.0, 10, 0.07, 0.02
    # The scenario fixes its inputs; P-05 is where the page takes them from, so a change there is told, not followed.
    p05 = load_parameter_file('illustrative-scenario')['inputs']
    if [p05[k]['value'] for k in ('amount_now', 'monthly_deposit', 'horizon_years', 'A-01', 'A-02')] != [now, monthly, years, round(100 * r, 9), round(100 * pi, 9)]:
        sys.exit('S56: P-05 (data/parameters/illustrative-scenario.json) no longer holds the scenario\'s inputs')
    path = Path(pi)
    T = 12 * years
    D = 60  # PF-13: five years; Harel prints no period of its own (its bylaws' two years are the replaced 2012 rule, KGL-30)
    bal = lambda m: 0.007 if m <= D else 0.0105
    dep = lambda j: 0.0 if j <= D else 0.04
    sched = kgl_schedule(T, now, monthly, path)
    ceil = ceiling_check(sched, T)

    def run(b, d):
        res = run_provident(T, sched, r, path, balfee=b, depfee=d)
        return res, kgl_exit(res, path, T)
    rF, eF = run(bal, dep)
    r0, e0 = run(lambda m: 0.0, 0.0)
    rNoDep, eNoDep = run(bal, 0.0)
    rNoBal, eNoBal = run(lambda m: 0.0, dep)
    vF, v0 = eF['realV25'], e0['realV25']
    total = v0 - vF
    c_dep = eNoDep['realV25'] - vF
    c_bal = eNoBal['realV25'] - vF
    rem = total - c_dep - c_bal
    # The chart's last point is before exit tax (F-61, per month); the headline is after it; the note under the chart gives the gap.
    pre = r0['B'] / path.I(T) - rF['B'] / path.I(T)
    gap = pre - total
    # For reference: each month's deposit at the index of the month before (I_{m-1}) for its amount and its tax index, as an
    # outside hand check did; method F-05 and F-03 put a deposit of month m at I_m.
    lag = defaultdict(list)
    lag[1].append((now, 0))
    for m in range(1, T + 1):
        lag[m].append((monthly * path.I(m - 1), m - 1))
    eLag = kgl_exit(run_provident(T, lag, r, path), path, T)
    body = (
        '| Step | What | Rule | Value |\n|---|---|---|---|\n'
        f'| 1 | P-05\'s example (data/parameters/illustrative-scenario.json): {f2(now)} now at the start of month 1 (index I_0 = 1), {f2(monthly)} × I_m at the start of months 1..{T}, constant real (A-04); r_g {pct(r, 0)} effective, g = {f6(mrate(r))} a month (F-07); π {pct(pi, 0)}, I_m = {1 + pi}^(m/12) (F-03); exit at the end of month {T} (A-05); no deduction or credit | {L("TXK-01")}; method F-03, F-05, A-04, A-05 | Σ deposits {f2(eF["dep_sum"])} |\n'
        f'| 2 | Every calendar year within the ceiling, checked at deposit | {L("KGL-02", "KGL-03", "KGL-04")} | largest year {f2(max(v for v, _ in ceil.values()))} of 83,641 |\n'
        f'| 3 | Harel\'s joining request (fund 8207, version 11/2025) prints 0.7% of the balance and 0% of deposits; its bylaws allow up to the legal maximum, so both are a discount (D83) that lasts PF-13\'s five years (Harel prints no period; the bylaws\' two years is the replaced 2012 rule) and then reverts to the caps | {L("KGL-30", "KGL-16", "PF-13", "PF-02")}; data/fees/harel@2026-11-07.json | balance 0.7% for months 1–{D}, 1.05% from {D + 1}; deposit 0% on the amount now and the deposits of months 1–{D}, 4% from {D + 1} |\n'
        f'| 4 | Balance fee a twelfth of the annual rate on the month-end balance after growth (F-07, F-15); deposit fee on each deposit at its rate of the deposit\'s month (F-11, F-16); no direct expenses in the record; the discount is not ended early (A-19: no PF-14 trigger) | {L("PF-09", "PF-03", "PF-14")} | fees: balance {f2(rF["fees"]["balance"])}, deposit {f2(rF["fees"]["deposit"])} |\n'
        f'| 5 | No tax while invested | {L("TXK-03")} | 0 |\n'
        f'| 6 | Lump sum at exit: gains are interest income at up to 25%; the linkage on each deposit (indexed from its own month, I_T / I_j) is exempt, so 25% of the real gain | {L("TXK-05", "TXK-06", "TXK-07")} | with fees: gross {f2(rF["B"])}, real gain {f2(eF["real_gain"])}, tax {f2(eF["tax25real"])} |\n'
        f'| 7 | Surtax: other income 144,000 (P-05) plus the gain is far below the threshold; no National Insurance or health on the gains | {L("TXG-09", "TXK-27")} | 0 |\n'
        f'| 8 | Real values after exit tax, (B_T − tax) / I_T: with every fee V(F); with none V(∅); with no deposit fee; with no balance fee (a line removed in both its periods) | method F-06, F-61 | V(F) {f2(vF)}; V(∅) {f2(v0)}; no deposit fee {f2(eNoDep["realV25"])}; no balance fee {f2(eNoBal["realV25"])} |\n'
        f'| 9 | F-61: cost of a line = V(F without it) − V(F); total = V(∅) − V(F); combined effect = total − Σ line costs | method F-61 | deposit {f2(c_dep)}; balance {f2(c_bal)}; total {f2(total)}; combined {f2(rem)} |\n'
        f'| 10 | The headline under the page\'s title, the fees\' cost over 10 years in today\'s money, is the total, after exit tax; the chart\'s last point is before exit tax, and the note under it gives the difference | method F-61 (per month) | headline {f2(total)}; chart end {f2(pre)}; note {f2(gap)} |\n'
        f'| 10\' | For reference, V(∅) with each deposit at the index of the month before (500 × I_(m−1), taxed from I_(m−1)), as an outside hand check had it: the method puts a deposit of month m at I_m (F-03, F-05), and Q1 closed this timing under the 0.5% line | method F-03, F-05; Q1 | {f2(eLag["realV25"])} |\n'
    )
    section('S56', 'Kupat gemel lehashkaa on the fee page, a discount that ends', 'computed', body,
            f'Real values after exit tax: with every fee {f2(vF)}, with none {f2(v0)}, with no deposit fee {f2(eNoDep["realV25"])}, with no balance fee {f2(eNoBal["realV25"])}. F-61: the deposit fee costs {f2(c_dep)}, the balance fee {f2(c_bal)}, total {f2(total)} (the headline under the title, after exit tax), combined effect {f2(rem)}; the chart ends at {f2(pre)} before exit tax, {f2(gap)} above the headline. Fees paid with every fee: balance {f2(rF["fees"]["balance"])}, deposit {f2(rF["fees"]["deposit"])}; tax at exit {f2(eF["tax25real"])} on a real gain of {f2(eF["real_gain"])}; ceiling not reached. With each deposit at the previous month\'s index the no-fee value would be {f2(eLag["realV25"])}; the method uses the deposit month\'s (F-03, F-05; Q1). The tax basis is each deposit after its fee (C14, Q25).')


def main():
    s01_s02_s04()
    s03()
    s05()
    s06_s07()
    s08_s09_s10()
    s11_s13_s37()
    s12()
    s14_s15_s16()
    s20_s21_s22()
    s23_s24_s25_s26()
    s27_s28_s30()
    s31_s32()
    s33()
    s34_s35_s36_s38()
    s42()
    s43()
    s44_s45()
    s17_s18_s19()
    s26_fill()
    s28_s29_fill()
    s32_fill()
    s41_fill()
    s46_fill()
    s47_fill()
    s50_fill()
    s51()
    s52()
    s53()
    s54()
    s55()
    s56()
    s57()
    missing = sorted(i for i in USED if i not in RULES or not RULES[i]['url'])
    if missing:
        sys.exit('rules cited but not in the rule base: ' + ', '.join(missing))
    if '--json' in sys.argv:
        print(json.dumps(RESULTS, indent=1, ensure_ascii=False))
        return
    order = sorted(SECTIONS, key=lambda s: int(s[0][1:]))
    groups = defaultdict(list)
    for sid, _, status, _ in order:
        groups[status.split(' ')[0].split(',')[0]].append(sid)
    out = ['## Status at a glance\n\n' + table(
        ['Status', 'Scenarios'],
        [['computed — one expected result (subject to the conventions)', ', '.join(groups['computed'])],
         ['pending — two results, one per side of a difference you decide', ', '.join(groups['pending'])],
         ['partial — some outputs computed, the rest blocked', ', '.join(groups['partial'])],
         ['blocked — missing inputs or an unclear rule', ', '.join(groups['blocked'])]]) + '\n\n## Scenario workings\n']
    for sid, title, status, body in order:
        after = f'\n{AFTER[sid]}\n' if sid in AFTER else ''
        out.append(f'### {sid} {title}\n\nStatus: {status}.\n\n{body}\n\n**Expected (as written to scenarios.md):** {RESULTS[sid]["expected"]}\n{after}')
    rules_rows = [[f'[{i}](<{RULES[i]["url"]}>)', RULES[i]['title'], RULES[i]['checked'], RULES[i]['strength']]
                  for i in sorted(USED, key=lambda x: (x.split('-')[0], int(x.split('-')[1])))]
    out.append('## Rules cited\n\nStrength is the one recorded on the rule\'s first source.\n\n' + table(['Rule', 'Title', 'Checked', 'Strength'], rules_rows))
    generated = '\n'.join(out)

    golden = os.path.join(ROOT, 'tests', 'golden')
    wpath = os.path.join(golden, 'workings.md')
    start, end = '<!-- generated by expected_calc.py: start -->', '<!-- generated by expected_calc.py: end -->'
    text = open(wpath, encoding='utf-8').read()
    head, rest = text.split(start, 1)
    tail = rest.split(end, 1)[1]
    with open(wpath, 'w', encoding='utf-8') as fh:
        fh.write(head + start + '\n\n' + generated + '\n\n' + end + tail)

    spath = os.path.join(golden, 'scenarios.md')
    lines = open(spath, encoding='utf-8').read().split('\n')
    new, sid = [], None
    for line in lines:
        m = re.match(r'### (S\d\d) ', line)
        if m:
            sid = m.group(1)
        if line.startswith('  - Independent check'):
            continue
        new.append(line)
        if sid and line.startswith('- Expected:') and sid in RESULTS:
            new.append(f'  - Independent check, {CHECKED.get(sid, "2026-10-22")} (steps in [workings.md](workings.md), section {sid}): '
                       + RESULTS[sid]['expected'])
    with open(spath, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(new))
    print('workings.md and scenarios.md updated; rules cited:', len(USED))


if __name__ == '__main__':
    main()
