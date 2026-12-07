/* Kontiki Borrower Portal · Borrower dashboard: overview, applications, loans, documents, e-signature */
'use strict';

const STAGES = ['Submitted', 'Under review', 'Approval', 'Document signature', 'Disbursement'];
const DOC_KEY = { 'Loan Agreement': 'loanAgreement', 'Hire Purchase Agreement': 'hirePurchaseAgreement', 'Disclosure Statement': 'disclosureStatement', 'Direct Debit Authority': 'directDebitAuthority', 'Loan Protection Insurance Certificate': 'insuranceCertificate', 'Vehicle Insurance Certificate': 'insuranceCertificate' };
let LOAN = null;

// One simulation per loan drives the dashboard figures and the built-in statement, so they always agree.
function simulateLoan(L) {
  const start = new Date(L.opened + 'T00:00:00'), tx = [];
  const due = i => L.days ? addDays(start, L.days * i) : addMonths(start, i);
  let bal = L.original, i = 1, last = start;
  tx.push({ d: new Date(start), desc: 'Regular Disbursal', kind: 'disb', debit: L.original, credit: 0, bal });
  const dues = []; while (due(i) <= TODAY) dues.push(due(i++));
  let prev = start;
  dues.forEach((d, k) => {
    const int = roundHalfEven(DayCount.interest(bal, L.rate, prev, d, L.days === 7 ? 'Weekly' : L.days === 14 ? 'Fortnightly' : 'Monthly')); prev = d; bal = Math.round((bal + int) * 100) / 100; tx.push({ d, desc: 'Regular Interest Posting', kind: 'int', debit: int, credit: 0, bal });
    if (k >= dues.length - L.missed) tx.push({ d, desc: 'Repayment missed', kind: 'missed', debit: 0, credit: 0, bal });
    else { bal = Math.round((bal - L.repayment) * 100) / 100; tx.push({ d, desc: 'Direct Debit Payment', kind: 'pay', debit: 0, credit: L.repayment, bal }); }
    last = d;
  });
  const accrued = roundHalfEven(DayCount.interest(bal, L.rate, last, TODAY, 'Monthly'));
  Object.assign(L, { balance: bal, nextDue: due(i), payoff: Math.round((bal + accrued) * 100) / 100, arrears: Math.round(L.repayment * L.missed * 100) / 100, tx, statements: [], uploads: [] });
  if (L.fixed) Object.assign(L, { balance: L.fixed.balance, payoff: L.fixed.payoff ?? L.fixed.balance, arrears: L.fixed.arrears ?? 0 }); // figures taken from a real statement
}
EXISTING_LOANS.forEach(simulateLoan);

const ICON = n => `<svg><use href="#i-${n}"/></svg>`;

const Dash = {
  view: 'overview', selApp: 0, selLoan: 0, folder: null,
  get myApps() { return S.user ? S.user.apps : S.apps; },
  get myLoans() { return S.user ? S.user.loans : []; },
  show(v) { this.view = v; if (v !== 'docs') this.folder = null; this.render(); },
  render() {
    $$('#dtabs button').forEach(b => b.classList.toggle('on', b.dataset.v === this.view));
    $('#cApps').textContent = this.myApps.length; $('#cLoans').textContent = this.myLoans.length;
    $('#dashHello').textContent = `Bula, ${(S.user?.name || 'there').split(' ')[0]}`;
    this[this.view]();
  },
  empty(icon, title, text, btn = '') { return `<div class="empty-state"><div class="ei">${ICON(icon)}</div><b>${title}</b><div>${text}</div>${btn}</div>`; },

  /* ---------- Overview ---------- */
  overview() {
    const A = this.myApps, L = this.myLoans;
    const total = L.reduce((t, l) => t + l.balance, 0);
    const next = L.slice().sort((a, b) => a.nextDue - b.nextDue)[0];
    const inProgress = A.filter(a => a.stage < 4).length;
    const todo = [
      ...A.map((a, i) => a.stage === 3 ? { warn: true, icon: 'pen', t: `Sign your loan documents for ${a.no}`, s: `${a.purpose} · ${money(a.amount)}`, btn: `<button class="btn sm primary" onclick="Dash.sign(${i})">Review and sign</button>` } : null),
      ...L.map(l => l.arrears ? { warn: true, icon: 'bank', t: `${money(l.arrears)} overdue on ${l.account}`, s: `Arrears interest of ${l.arrearsRate.toFixed(2)}% p.a. applies until it's paid`, btn: `<button class="btn sm primary" onclick="toast('Payment options sent to you on Viber.')">Pay now</button>` } : null),
      ...A.map((a, i) => a.stage < 3 ? { icon: 'doc', t: `${a.no} is ${STAGES[a.stage].toLowerCase()}`, s: 'Usually 1 to 2 working days. We\'ll message you when there\'s an update.', btn: `<button class="btn sm" onclick="Dash.selApp=${i};Dash.show('apps')">View</button>` } : null)
    ].filter(Boolean);
    const actions = todo.filter(t => t.warn).length;
    $('#dashContent').innerHTML = `
      <div class="tiles">
        <div class="tile"><span>Total loan balance</span><b>${money(total)}</b><small>${L.length ? `${L.length} active loan${L.length > 1 ? 's' : ''}` : 'No active loans'}</small></div>
        <div class="tile"><span>Next payment</span><b>${next ? money(next.repayment + next.arrears) : '—'}</b><small>${next ? `${fmtDate(next.nextDue)} · ${next.account}` : 'Nothing due'}</small></div>
        <div class="tile"><span>Applications in progress</span><b>${inProgress}</b><small>${A.length} in total</small></div>
        <div class="tile ${actions ? 'alert' : ''}"><span>Action needed</span><b>${actions}</b><small>${actions ? 'See below' : 'You\'re all up to date'}</small></div>
      </div>
      <div class="card">
        <div class="lv-head"><h2>Things to do</h2>${L.length ? '<span class="synced"><i></i>Live from your Kontiki loan accounts</span>' : ''}</div>
        ${todo.length ? todo.map(t => `<div class="todo"><div class="ti ${t.warn ? 'warn' : ''}">${ICON(t.icon)}</div><div class="tx"><b>${t.t}</b><span>${t.s}</span></div>${t.btn}</div>`).join('') : this.empty('check', 'You\'re all up to date', 'There\'s nothing you need to do right now.')}
      </div>`;
  },

  /* ---------- Applications ---------- */
  apps() {
    const A = this.myApps;
    if (!A.length) { $('#dashContent').innerHTML = `<div class="card">${this.empty('doc', 'No applications in progress', 'When you apply for a loan, you can track it here.', '<button class="btn primary" style="margin-top:16px" onclick="App.newApplication()">Apply for a loan</button>')}</div>`; return; }
    if (this.selApp >= A.length) this.selApp = 0;
    const pillFor = st => st === 3 ? 'amber' : st === 4 ? 'green' : 'blue';
    const rows = A.map((a, i) => `<tr class="${i === this.selApp ? 'sel' : ''}" onclick="Dash.selApp=${i};Dash.apps()">
        <td><b>${a.no}</b></td><td>${a.purpose}</td><td class="r">${money(a.amount)}</td><td>${a.term} months<small>${Calc.noun[a.freq]}</small></td><td>${fmtDate(a.submitted)}</td>
        <td><span class="pill ${pillFor(a.stage)}">${a.stage === 3 ? 'Ready to sign' : STAGES[a.stage]}</span></td></tr>`).join('');
    const a = A[this.selApp], L = { ...a }, st = a.stage; Calc.compute(L);
    $('#dashContent').innerHTML = `
      <div class="card">
        <div class="lv-head"><h2>Applications</h2><span>${A.length} application${A.length > 1 ? 's' : ''}</span></div>
        <div class="lv-wrap"><table class="lv click"><thead><tr><th>Application</th><th>Purpose</th><th class="r">Amount</th><th>Term</th><th>Submitted</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>
      </div>
      <div class="card detail">
        <div class="app-top"><div><small>Application ${a.no} · submitted ${fmtDate(a.submitted)}</small><h3>${a.purpose} · ${money(a.amount)}</h3></div><span class="pill ${pillFor(st)}">${STAGES[st]}</span></div>
        ${st === 3 ? `<div class="banner warn" style="margin:18px 0 0"><div class="ic">${ICON('pen')}</div><div class="tx"><b>Your loan documents are ready to sign</b><span>Review and sign your loan agreement online.</span></div><button class="btn sm primary" onclick="Dash.sign(${this.selApp})">Review and sign</button></div>` : ''}
        ${st === 4 ? `<div class="banner ok" style="margin:18px 0 0"><div class="ic">✓</div><div class="tx"><b>Signed on ${fmtDate(a.signed)}</b><span>We're paying the money into your bank account. This usually takes 1 working day.</span></div></div>` : ''}
        ${Timeline.tracker(st)}
        <div class="facts">
          <div><span>Loan amount</span><b>${money(a.amount)}</b></div>
          <div><span>Term</span><b>${a.term} months</b></div>
          <div><span>${st >= 3 ? 'Repayment' : 'Est. repayment'}</span><b>${money(L.repayment)}</b><span>${Calc.noun[a.freq]}</span></div>
          <div><span>${st >= 3 ? 'Interest rate' : 'Indicative rate'}</span><b>${CONFIG.indicativeRate.toFixed(2)}% p.a.</b></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;gap:12px;flex-wrap:wrap">
          <p class="fine" style="margin:0">${st >= 3 ? 'Confirmed in your loan offer.' : 'Your final rate, repayments and term will be confirmed in your loan offer after our review.'}</p>
          <button class="btn sm" onclick="Dash.openFolder('app:${a.no}')">${ICON('folder')}Documents</button>
        </div>
      </div>`;
  },

  /* ---------- Loans ---------- */
  loans() {
    const LS = this.myLoans;
    if (!LS.length) { $('#dashContent').innerHTML = `<div class="card">${this.empty('bank', 'No Kontiki loans yet', 'Once your loan is approved and paid out, you\'ll see your balance, repayments and statements here.')}</div>`; return; }
    if (this.selLoan >= LS.length) this.selLoan = 0;
    const l = LS[this.selLoan];
    const cards = LS.map((x, i) => `<button class="lcard ${i === this.selLoan ? 'on' : ''}" onclick="Dash.selLoan=${i};Dash.loans()">
        <div class="lc-top"><div><span>${x.product}</span><b>${x.account}</b></div>${x.arrears ? `<span class="pill red">${money(x.arrears)} overdue</span>` : '<span class="pill green">Up to date</span>'}</div>
        <div class="bal">${money(x.balance)}</div><div class="bal-l">Loan balance</div>
        <div class="lc-foot"><span>Next payment</span><b>${money(x.repayment + x.arrears)} · ${fmtDate(x.nextDue)}</b></div>
      </button>`).join('');
    $('#dashContent').innerHTML = `
      <div class="lv-head"><h2>Loans</h2><span class="synced"><i></i>Live from your Kontiki loan accounts</span></div>
      <div class="loan-cards">${cards}</div>
      <div class="card detail">
        <div class="app-top"><div><small>${l.product} · opened ${fmtDate(l.opened)}</small><h3>${l.account}</h3></div>${l.arrears ? `<button class="btn sm primary" onclick="toast('Payment options sent to you on Viber.')">Pay overdue amount</button>` : ''}</div>
        <div class="facts">
          <div><span>Loan balance</span><b>${money(l.balance)}</b></div>
          <div><span>Interest rate</span><b>${l.rate.toFixed(2)}% p.a.</b></div>
          <div><span>Next payment</span><b>${money(l.repayment + l.arrears)}</b><span>${fmtDate(l.nextDue)}</span></div>
          <div><span>Payoff amount (today)</span><b>${money(l.payoff)}</b></div>
          <div><span>Arrears</span><b class="${l.arrears ? 'red' : 'green'}">${money(l.arrears)}</b><span>${l.arrears ? l.missed + ' payment overdue' : 'Up to date'}</span></div>
          <div><span>Arrears interest rate</span><b>${l.arrearsRate.toFixed(2)}% p.a.</b></div>
          <div><span>Repayment</span><b>${money(l.repayment)}</b><span>${l.freq.toLowerCase()}</span></div>
          <div><span>Original amount</span><b>${money(l.original)}</b></div>
        </div>
        <hr class="divider">
        <p style="font-weight:700;margin:0">Loan statement</p>
        <p class="hint" style="margin:2px 0 0">Choose a date range and download your statement as a PDF.</p>
        <div class="stmt-row">
          <div class="field"><label>Start date</label><input class="input" type="date" id="stFrom" value="${iso(addMonths(TODAY, -3))}"></div>
          <div class="field"><label>End date</label><input class="input" type="date" id="stTo" value="${iso(TODAY)}"></div>
          <button class="btn navy" id="stBtn" onclick="Dash.statement()">${ICON('download')}Download PDF</button>
        </div>
        <div class="err hide" id="stErr" style="margin-top:8px">The start date must be before the end date.</div>
        ${l.statements.length ? `<p class="hint" style="margin-top:12px">${l.statements.length} statement${l.statements.length > 1 ? 's' : ''} saved in <button class="linkbtn" style="font-size:12.5px" onclick="Dash.openFolder('loan:${l.account}')">Documents › ${l.account}</button></p>` : ''}
      </div>`;
  },
  statement() {
    const from = $('#stFrom').value, to = $('#stTo').value, L = this.myLoans[this.selLoan];
    const bad = !from || !to || from > to; $('#stErr').classList.toggle('hide', !bad); if (bad) return;
    const btn = $('#stBtn'); btn.disabled = true; btn.innerHTML = 'Creating…';
    setTimeout(() => {
      const name = `Kontiki_Statement_${L.account}_${from}_to_${to}.pdf`, url = L.statementUrl || CONFIG.documents.loanStatement;
      L.statements.unshift({ name, from, to, date: new Date(), url });
      if (url) { downloadFile(url, name); toast(`Statement for ${L.account} downloaded and saved to your documents.`); }
      else { LOAN = L; $('#stBody').innerHTML = this.buildStatement(from, to); $('#stModal').classList.remove('hide'); }
      this.loans();
    }, 1200);
  },

  /* ---------- Documents ---------- */
  folderList() {
    return [
      ...this.myApps.map(a => ({ id: 'app:' + a.no, grp: 'Applications', label: a.no, sub: `${a.purpose} · ${STAGES[a.stage]}` })),
      ...this.myLoans.map(l => ({ id: 'loan:' + l.account, grp: 'Loans', label: l.account, sub: l.product }))
    ].map(f => ({ ...f, count: this.filesOf(f.id).groups.reduce((t, g) => t + g.files.length, 0) }));
  },
  filesOf(id) {
    const groups = [], rec = (title, file, status, extra = {}) => ({ title, file, status, ...extra });
    if (id.startsWith('app:')) {
      const a = this.myApps.find(x => 'app:' + x.no === id), by = k => (a.docs.find(d => d.k === k)?.files || []);
      const g = (title, keys) => { const f = keys.flatMap(k => by(k).map(x => rec(Docs.slots.find(s => s.k === k).title, x.name, 'Received', { url: x.url, date: a.submitted }))); if (f.length) groups.push({ title, files: f }); };
      g('Identity and address', ['id', 'addr']); g('Income', ['pay', 'bank']); g('Other documents', ['photo', 'extra']);
      if (a.uploads.length) groups.push({ title: 'Uploaded after submitting', files: a.uploads.map(u => rec(u.name, u.name, 'Under review', u)) });
      if (a.stage >= 3) {
        const signed = a.stage >= 4, sd = signed ? 'Signed' : 'Ready to sign', idx = this.myApps.indexOf(a);
        groups.push({ title: 'Loan offer and agreement', files: [
          rec('Loan offer', `Loan_Offer_${a.no}.pdf`, 'Issued', { date: a.offered || a.submitted, url: CONFIG.documents.loanOffer }),
          rec('Loan agreement', `Loan_Agreement_${a.no}.pdf`, sd, { sign: !signed, idx, date: a.signed, url: CONFIG.documents.loanAgreement }),
          rec('Disclosure statement', `Disclosure_Statement_${a.no}.pdf`, sd, { sign: !signed, idx, date: a.signed, url: CONFIG.documents.disclosureStatement }),
          rec('Direct debit authority', `Direct_Debit_Authority_${a.no}.pdf`, sd, { sign: !signed, idx, date: a.signed, url: CONFIG.documents.directDebitAuthority })
        ] });
      }
      return { title: a.no, grp: 'Applications', groups, target: a };
    }
    const l = this.myLoans.find(x => 'loan:' + x.account === id);
    groups.push({ title: 'Signed agreements', files: l.agreements.map(n => rec(n, `${n.replace(/ /g, '_')}_${l.account}.pdf`, 'Signed', { date: l.opened, url: CONFIG.documents[DOC_KEY[n]] })) });
    if (l.statements.length) groups.push({ title: 'Statements', files: l.statements.map((s, k) => rec(`Statement ${fmtDate(s.from)} to ${fmtDate(s.to)}`, s.name, 'Generated', { ...s, stmt: s.url ? '' : `${l.account}|${k}` })) });
    if (l.uploads.length) groups.push({ title: 'Uploaded by you', files: l.uploads.map(u => rec(u.name, u.name, 'Under review', u)) });
    return { title: l.account, grp: 'Loans', groups, target: l };
  },
  openFolder(id) { this.folder = id; this.view = 'docs'; this.render(); },
  docs() {
    const F = this.folderList();
    if (!F.length) { $('#dashContent').innerHTML = `<div class="card">${this.empty('folder', 'No documents yet', 'Documents from your applications and loans will appear here.')}</div>`; return; }
    if (!this.folder) {
      $('#dashContent').innerHTML = ['Applications', 'Loans'].filter(g => F.some(f => f.grp === g)).map(g => `
        <div class="fgroup-h">${g}</div>
        <div class="ftiles">${F.filter(f => f.grp === g).map(f => `<button class="ftile" onclick="Dash.openFolder('${f.id}')">${ICON('folder')}<b>${f.label}</b><span>${f.sub}</span><em>${f.count} document${f.count !== 1 ? 's' : ''}</em></button>`).join('')}</div>`).join('');
      return;
    }
    const d = this.filesOf(this.folder);
    const pill = st => ({ 'Ready to sign': 'amber', Signed: 'green', 'Under review': 'blue' }[st] || 'grey');
    const rows = d.groups.map(g => `<tr class="grp-row"><td colspan="4">${g.title}</td></tr>` + g.files.map(f => `
      <tr><td><div class="namecell"><div class="ficon">PDF</div><div><b>${f.title}</b><small>${f.file}</small></div></div></td>
        <td>${f.date ? fmtDate(f.date) : '—'}</td>
        <td><span class="pill ${pill(f.status)}">${f.status}</span></td>
        <td class="r">${f.sign ? `<button class="btn sm primary" onclick="Dash.sign(${f.idx})">Review and sign</button>` : (f.stmt ? `<button class="iconbtn" title="Open" onclick="Dash.reopenStatement('${f.stmt}')">${ICON('download')}</button>` : `<button class="iconbtn" title="Download" onclick="downloadFile('${f.url || ''}','${f.file}')">${ICON('download')}</button>`)}</td></tr>`).join('')).join('');
    $('#dashContent').innerHTML = `
      <div class="card">
        <div class="fv-head">
          <div class="crumbs-nav"><button onclick="Dash.folder=null;Dash.docs()">Documents</button>›<span>${d.grp}</span>›<b>${d.title}</b></div>
          <label class="btn sm" style="cursor:pointer">${ICON('upload')}Upload<input type="file" accept=".jpg,.jpeg,.png,.pdf" multiple hidden id="folderUp"></label>
        </div>
        <div class="err hide" id="folderErr" style="margin-bottom:8px"></div>
        <div class="lv-wrap"><table class="lv"><thead><tr><th>Document</th><th>Date</th><th>Status</th><th class="r"></th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="hint">No documents in this folder yet.</td></tr>'}</tbody></table></div>
      </div>`;
    $('#folderUp').addEventListener('change', e => {
      const fs = [...e.target.files];
      for (const f of fs) { const err = Upload.validate(f); if (err) { $('#folderErr').textContent = err; $('#folderErr').classList.remove('hide'); return; } }
      fs.forEach(f => d.target.uploads.push(fileRec(f)));
      toast('Uploaded. Our team will review it.'); this.docs();
    });
  },

  /* ---------- Review and sign (e-signature) ---------- */
  sign(i) {
    const a = this.myApps[i], L = { ...a }; Calc.compute(L);
    const nm = S.user?.name || 'Applicant';
    $('#signBody').innerHTML = `
      <div class="sign-doc">
        <h4>Loan Agreement · ${a.no}</h4>
        <p style="margin:0 0 8px">Between <b>Kontiki Finance Limited</b> and <b>${nm}</b>.</p>
        <p style="margin:0 0 8px">Loan amount <b>${money(a.amount)}</b> for ${a.purpose.toLowerCase()}, over <b>${a.term} months</b>, at <b>${CONFIG.indicativeRate.toFixed(2)}% p.a.</b> Repayments of <b>${money(L.repayment)}</b> ${Calc.noun[a.freq]} by direct debit, ${L.periods} repayments in total.</p>
        <p style="margin:0">This package also includes your Disclosure Statement and Direct Debit Authority. Please read all documents carefully before signing.</p>
      </div>
      <div class="field" style="margin-top:16px"><label>Type your full name to sign</label><input class="input" id="sigName" placeholder="${nm}"></div>
      <div class="sig" id="sigPrev"></div>
      <label class="check"><input type="checkbox" id="sigOk"><span>I have read the Loan Agreement, Disclosure Statement and Direct Debit Authority, and I agree to sign them electronically.</span></label>
      <div class="nav-row"><button class="btn" onclick="$('#signModal').classList.add('hide')">Cancel</button><button class="btn primary" id="sigBtn" disabled onclick="Dash.doSign(${i})">Sign documents</button></div>`;
    const sync = () => { $('#sigPrev').textContent = $('#sigName').value; $('#sigBtn').disabled = !($('#sigName').value.trim().length > 2 && $('#sigOk').checked); };
    $('#sigName').addEventListener('input', sync); $('#sigOk').addEventListener('change', sync);
    $('#signModal').classList.remove('hide');
  },
  doSign(i) {
    const a = this.myApps[i]; a.stage = 4; a.signed = new Date();
    $('#signModal').classList.add('hide'); toast('Documents signed. A copy is saved in your documents.');
    this.render();
  },

  /* ---------- Loan statement in the KFL statement layout ---------- */
  buildStatement(from, to) {
    const L = LOAN, d2 = d => (typeof d === 'string' ? d : iso(d)).slice(0, 10).split('-').reverse().join('/');
    const f = new Date(from + 'T00:00:00'), e = new Date(to + 'T23:59:59');
    const tx = L.tx.filter(t => t.kind !== 'missed');
    const before = tx.filter(t => t.d < f), rows = tx.filter(t => t.d >= f && t.d <= e);
    const opening = before.length ? before[before.length - 1].bal : 0;
    const sumD = rows.reduce((a, t) => a + t.debit, 0), sumC = rows.reduce((a, t) => a + t.credit, 0);
    const interest = rows.filter(t => t.kind === 'int').reduce((a, t) => a + t.debit, 0);
    const name = S.user?.name || 'Customer';
    const addr = (S.user?.address || '').split(',').map(x => x.trim()).filter(Boolean);
    const m2 = v => v ? money(v) : '$0.00';
    const banks = [['ANZ - Suva', '12136154'], ['BOB - Suva', '10200000860'], ['BRED - Suva', '134034019'], ['BSP - Damodar City', '10502792'], ['HFC - Suva', '100018067'], ['WESTPAC - Suva', '9805376846']];
    return `<div class="kst">
      <div class="kst-top">
        <div>
          <div class="kst-logo"><img src="https://www.kontikifinance.com/wp-content/uploads/2023/08/Color-1.jpg" alt="Kontiki Finance" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'KONTIKI FINANCE'}))"></div>
          <p class="kst-addr">${d2(TODAY)}<br><br>${name}<br>${(addr.length > 2 ? [addr.slice(0, -2).join(', '), ...addr.slice(-2)] : addr).map(a => a.toUpperCase()).join('<br>')}</p>
        </div>
        <div class="kst-contact"><b>CONTACT US</b><br><b>Head Office:</b> L5, Tappoo City, Thomson St, Suva<br><b>Phone :</b> 330 3400 or 830 3400<br><b>Toll-free:</b> 0800 330 3402<br><b>Email:</b> <u>enquiries@kontikifinance.com</u></div>
      </div>
      <table class="kst-info"><tbody>
        <tr><th>Statement Period:</th><td colspan="3">${d2(from)} - ${d2(to)}</td></tr>
        <tr><th>Loan Start Date:</th><td>${d2(L.opened)}</td><th>Loan Term:</th><td>${L.term} Months</td></tr>
        <tr><th>Account Number:</th><td>${L.account}</td><th>Repayments:</th><td>${money(L.repayment)} ${L.freq}</td></tr>
        <tr><th>Interest Rate:</th><td>${L.rate.toFixed(2)}%</td><th>Loan Arrears Interest Rate:</th><td>${L.arrearsRate.toFixed(2)}%</td></tr>
        <tr><th>LPI Insurance Premium:</th><td>${m2(L.lpi)}</td><th>Comprehensive Insurance Premium:</th><td>${m2(L.comprehensive)}</td></tr>
        <tr><th>Current Loan Balance</th><td>${money(L.balance)}</td><th>Current Arrears</th><td>${L.arrears ? money(L.arrears) : '-'}</td></tr>
      </tbody></table>
      <h3 class="kst-h">TRANSACTION DETAILS</h3>
      <table class="kst-tx">
        <thead><tr><th>Date</th><th>Transaction Description</th><th>Transaction Amount $ Debit</th><th>Transaction Amount $ Credit</th><th>Balance $</th></tr></thead>
        <tbody>
          <tr><td>${d2(from)}</td><td>Opening Balance</td><td></td><td></td><td>${money(opening)}</td></tr>
          ${rows.map(t => `<tr><td>${d2(t.d)}</td><td>${t.desc}</td><td>${t.debit ? money(t.debit) : ''}</td><td>${t.credit ? money(t.credit) : ''}</td><td>${t.bal < 0 ? '(' + money(-t.bal) + ')' : money(t.bal)}</td></tr>`).join('') || '<tr><td></td><td>No transactions in this period</td><td></td><td></td><td></td></tr>'}
        </tbody>
        <tfoot><tr><td></td><td>Total:</td><td>${money(sumD)}</td><td>${money(sumC)}</td><td></td></tr></tfoot>
      </table>
      <h3 class="kst-h2">Summary of charges in this statement period</h3>
      <p class="kst-sum">Interest charged this period: ${money(interest)}<br>Fees charged this period: $0.00<br>Loan Arrears interest charged this period: $0.00</p>
      <table class="kst-bank"><thead><tr><th colspan="3">KONTIKI FINANCE BANK ACCOUNT DETAILS</th></tr></thead><tbody>
        <tr>${banks.slice(0, 3).map(b => `<td><b>${b[0]} ${b[1]}</b></td>`).join('')}</tr>
        <tr>${banks.slice(3).map(b => `<td><b>${b[0]} ${b[1]}</b></td>`).join('')}</tr>
      </tbody></table>
      <div class="kst-foot"><span>This is not a settlement statement.<br>For settlement quotes please contact us.</span><span><b>Account Number:</b> ${L.account}</span><span><b>Issued by:</b> Kontiki Finance Limited</span></div>
    </div>`;
  },
  // A generated statement saved in Documents opens again in the statement viewer.
  reopenStatement(ref) {
    const [acc, k] = ref.split('|'), L = this.myLoans.find(x => x.account === acc), st = L?.statements[+k];
    if (!st) return;
    LOAN = L; $('#stBody').innerHTML = this.buildStatement(st.from, st.to); $('#stModal').classList.remove('hide');
  },
  print() { window.print(); }
};