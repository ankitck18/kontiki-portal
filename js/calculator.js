/* Kontiki Borrower Portal · Loan calculator */
'use strict';

const DAY = 864e5;
const daysBetween = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
// Banker's rounding (HALF_EVEN) to the cent, used for every interest line.
function roundHalfEven(x) {
  const v = x * 100, f = Math.floor(v), d = v - f;
  const r = Math.abs(d - 0.5) < 1e-9 ? (f % 2 === 0 ? f : f + 1) : Math.round(v);
  return r / 100;
}

/* Day count, ported from the CL Loan / Lynx reference engine (DayCountCalculator). */
const DayCount = {
  days30E360(a, b) {
    return (b.getFullYear() - a.getFullYear()) * 360 + (b.getMonth() - a.getMonth()) * 30 + (Math.min(b.getDate(), 30) - Math.min(a.getDate(), 30));
  },
  // Actual/365 ignores 29 Feb when it falls inside (from, to].
  actual365Days(a, b) {
    let d = daysBetween(a, b);
    for (let y = a.getFullYear(); y <= b.getFullYear(); y++) {
      if (!isLeap(y)) continue;
      const f = new Date(y, 1, 29);
      if (f > a && f <= b) d--;
    }
    return d;
  },
  // Interest for one period [from, to) on a balance, full precision.
  interest(bal, ratePct, from, to, freq, conv = CONFIG.dayCount) {
    const r = ratePct / 100, short = freq === 'Weekly' || freq === 'Fortnightly';
    if (conv === '30/360') return short ? bal * r * daysBetween(from, to) / 364 : bal * r * this.days30E360(from, to) / 360;
    if (conv === 'ACT/360') return bal * r * daysBetween(from, to) / (short ? 364 : 360);
    if (conv === 'ACT/365') return bal * r * this.actual365Days(from, to) / 365;
    // ACT/ACT
    const y1 = from.getFullYear(), y2 = to.getFullYear();
    const dTo = isLeap(y2) ? 366 : 365;
    if (y1 === y2) return bal * r * daysBetween(from, to) / dTo;
    const eom = new Date(y1, from.getMonth() + 1, 0);               // end of the start month
    const d1 = daysBetween(from, eom) + 1, d2 = daysBetween(eom, to) - 1;
    return bal * r * d1 / (isLeap(y1) ? 366 : 365) + bal * r * d2 / dTo;
  },
  days(from, to, conv = CONFIG.dayCount) {
    if (conv === '30/360') return this.days30E360(from, to);
    if (conv === 'ACT/365') return this.actual365Days(from, to);
    return daysBetween(from, to);
  }
};

const Calc = {
  perYear: { Weekly: 52, Fortnightly: 26, 'Semi-Monthly': 24, Monthly: 12, Quarterly: 4 },
  noun: { Weekly: 'weekly', Fortnightly: 'fortnightly', 'Semi-Monthly': 'semi-monthly', Monthly: 'monthly', Quarterly: 'quarterly' },
  per: { Weekly: 'week', Fortnightly: 'fortnight', 'Semi-Monthly': 'half-month', Monthly: 'month', Quarterly: 'quarter' },
  // Due date of repayment i (1-based). First payment = start + one period; semi-monthly alternates start+15 days and start+1 month.
  dueDate(start, i, freq) {
    if (freq === 'Weekly') return addDays(start, 7 * i);
    if (freq === 'Fortnightly') return addDays(start, 14 * i);
    if (freq === 'Semi-Monthly') return i % 2 ? addMonths(addDays(start, 15), (i - 1) / 2) : addMonths(start, i / 2);
    if (freq === 'Quarterly') return addMonths(start, 3 * i);
    return addMonths(start, i);
  },
  // Residual balance after the last due date for a candidate repayment (no final-row plug).
  residual(L, dues, start, pmt) {
    let bal = L.amount, prev = start;
    for (const d of dues) { bal -= pmt - DayCount.interest(bal, CONFIG.indicativeRate, prev, d, L.freq); prev = d; }
    return bal;
  },
  // Display schedule: interest off the 2dp balance (HALF_EVEN); last row pays off the remaining balance exactly.
  run(L, pmt, start, dues) {
    const rows = []; let bal = L.amount, prev = start;
    dues.forEach((due, k) => {
      const int = roundHalfEven(DayCount.interest(bal, CONFIG.indicativeRate, prev, due, L.freq));
      const last = k === dues.length - 1;
      const prin = last ? bal : Math.round((pmt - int) * 100) / 100;
      const pay = last ? Math.round((bal + int) * 100) / 100 : pmt;
      bal = last ? 0 : Math.round((bal - prin) * 100) / 100;
      rows.push({ i: k + 1, due, days: DayCount.days(prev, due), int, prin, pay, bal }); prev = due;
    });
    return rows;
  },
  // Start date = today. Solve the level repayment with the Secant method, then round to the cent (CONFIG.repaymentRounding).
  compute(L = S.loan, startDate) {
    const n = this.perYear[L.freq], t = startDate || TODAY, start = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    L.periods = Math.max(1, Math.round(L.term * n / 12));
    if (!(L.amount > 0)) { Object.assign(L, { repayment: 0, total: 0, totalInterest: 0, finalRepayment: 0 }); return; }
    const dues = Array.from({ length: L.periods }, (_, k) => this.dueDate(start, k + 1, L.freq));
    const r = CONFIG.indicativeRate / 100 / n, N = L.periods;
    const seed = r ? L.amount * r * Math.pow(1 + r, N) / (Math.pow(1 + r, N) - 1) : L.amount / N;
    let e0 = seed * 0.98, e1 = seed * 1.02, f0 = this.residual(L, dues, start, e0), f1 = this.residual(L, dues, start, e1);
    for (let k = 0; k < 200 && Math.abs(f1) > 1e-9 && f1 !== f0; k++) {
      const e2 = e1 - f1 * (e1 - e0) / (f1 - f0); e0 = e1; f0 = f1; e1 = e2; f1 = this.residual(L, dues, start, e1);
    }
    const cents = Math.round(e1 * 1e6) / 1e4;                    // ignore float dust
    const pmt = (CONFIG.repaymentRounding === 'UP' ? Math.ceil(cents) : Math.round(cents)) / 100;
    const rows = this.run(L, pmt, start, dues);
    L.repayment = pmt; L.finalRepayment = rows[rows.length - 1].pay; L.schedule = rows;
    L.total = Math.round(rows.reduce((s, x) => s + x.pay, 0) * 100) / 100;
    L.totalInterest = Math.round(rows.reduce((s, x) => s + x.int, 0) * 100) / 100;
  },
  render() {
    const L = S.loan; this.compute();
    $('#repLbl').textContent = `Estimated ${this.noun[L.freq]} repayment`;
    $('#repVal').innerHTML = `${money(L.repayment)}<small>/ ${this.per[L.freq]}</small>`;
    $('#rAmt').textContent = money(L.amount); $('#rInt').textContent = money(L.totalInterest); $('#rTot').textContent = money(L.total);
    const pPct = L.total ? (L.amount / L.total * 100) : 100;
    $('#mixP').style.width = pPct + '%'; $('#mixI').style.width = (100 - pPct) + '%';
    $('#termOut').textContent = `${L.term} months`;
    $('#rateTxt').textContent = CONFIG.indicativeRate.toFixed(2) + '%';
    paintRange($('#amountRange')); paintRange($('#term'));
  }
};
function paintRange(el) {
  const p = (el.value - el.min) / (el.max - el.min) * 100;
  el.style.background = `linear-gradient(90deg, #4AB0E5 0%, #4AB0E5 ${p}%, #e3e8f0 ${p}%, #e3e8f0 100%)`;
}
function initCalc() {
  const amt = $('#amount'), rng = $('#amountRange'), term = $('#term');
  amt.addEventListener('input', () => {
    amt.value = amt.value.replace(/[^0-9.,]/g, '').replace(/(\..*)\./g, '$1').replace(/(\.\d{2})\d+/, '$1');
    const v = parseAmount(amt.value); S.loan.amount = v; rng.value = Math.min(Math.max(v, 500), 50000); Calc.render();
  });
  amt.addEventListener('focus', () => { amt.value = amt.value.replace(/,/g, ''); });
  amt.addEventListener('blur', () => {
    const v = parseAmount(amt.value), bad = !(v > 0) || v > 500000;
    $('#amountErr').classList.toggle('hide', !bad); amt.classList.toggle('invalid', bad);
    amt.value = v > 0 ? fmtAmount(v) : '';
  });
  rng.addEventListener('input', () => { S.loan.amount = +rng.value; amt.value = fmtAmount(+rng.value); amt.classList.remove('invalid'); $('#amountErr').classList.add('hide'); Calc.render(); });
  term.addEventListener('input', () => { S.loan.term = +term.value; Calc.render(); });
  $$('#freq button').forEach(b => b.addEventListener('click', () => { $$('#freq button').forEach(x => x.classList.remove('on')); b.classList.add('on'); S.loan.freq = b.dataset.f; Calc.render(); }));
  $('#purpose').addEventListener('change', e => { S.loan.purpose = e.target.value; $('#purposeErr').classList.add('hide'); e.target.classList.remove('invalid'); });
  Calc.render();
}