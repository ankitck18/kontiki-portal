/* Kontiki Staff Portal · Branch staff submit applications on behalf of customers
 * Reuses the borrower application flow. What changes for staff:
 *   - staff log in (password + Salesforce Authenticator / email code)
 *   - staff dashboard (branch applications, who still needs to activate portal access)
 *   - the customer's details come first; the code sent to the customer verifies the mobile and records consent
 *   - after submitting, staff create the customer's portal user and send an invite; the customer sets their own password
 * Salesforce equivalent: internal users on an Experience Cloud site (or a Lightning app); "Create portal user"
 * runs a Flow / Apex (Site.createExternalUser) and the Experience Cloud welcome email/SMS carries the set-password link.
 */
'use strict';

const STAFF = { name: 'Sera Naivalu', role: 'Loan Officer', branch: 'Suva Branch', email: 'sera.naivalu@kontikifinance.com' };
const SS_KEY = 'kfl_staff_session';
const SAMPLE_CUSTOMER = { first: 'Rachel', last: 'Davis', email: 'rachel.davis@example.com', cc: '679', mobile: '1234567' };
const STAFF_STAGE = { 1: ['Under review', 'blue'], 2: ['Approved', 'green'], 3: ['Awaiting signature', 'amber'], 4: ['Disbursed', 'green'] };
const ACCESS_PILL = { Active: 'green', Invited: 'amber', 'Not invited': 'grey' };

Object.assign(LEADS, {
  contact: 'The code we send the customer verifies their mobile and records their consent.', otp: 'Ask the customer for the code.',
  choice: 'Choose how to fill in the customer\'s details.', idup: 'Upload the customer\'s documents and we\'ll fill in the form.',
  personal: 'The customer\'s personal and contact details.', address: 'Where the customer lives now.', identity: 'The customer\'s photo ID.',
  payup: 'The payslip fills in the next two screens.', employment: 'The customer\'s current job.', income: 'Income, deductions and living costs.',
  debt: 'Optional. Add any loans the customer already has.', docs: 'Everything uploaded for this application.', review: 'Check everything with the customer before you submit.'
});

const Staff = {
  customer: null, current: null, filter: 'all',

  session() { try { return JSON.parse(sessionStorage.getItem(SS_KEY)) || {}; } catch (e) { return {}; } },
  saveSession(extra = {}) { try { sessionStorage.setItem(SS_KEY, JSON.stringify({ in: true, ...extra })); } catch (e) { } },
  first: n => (n || '').split(' ')[0],
  maskMobile: c => `+${c.cc} ${String(c.mobile).replace(/(\d{3})(\d{4})/, '$1 $2')}`,

  // Branch applications: submitted in this demo first, then the seeded ones (newest first).
  apps() { return [...Store.staffApps(), ...Store.seedApps().reverse()]; },

  /* ---------- Dashboard ---------- */
  render() {
    const A = this.apps(), sum = arr => arr.reduce((t, a) => t + a.amount, 0);
    const by = st => A.filter(a => a.stage === st);
    const review = by(1), approved = A.filter(a => a.stage === 2 || a.stage === 3), disb = by(4);
    const today = TODAY.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const maxN = Math.max(1, ...[1, 2, 3, 4].map(s => by(s).length));

    const actions = [
      ...A.filter(a => a.access === 'Invited').map(a => ({ icon: 'mail', t: `Waiting for ${this.first(a.customer.name)} to activate portal access`, s: `${a.customer.name} · ${a.no}`, btn: `<button class="btn sm" onclick="Staff.resend('${a.no}')">Resend invite</button>` })),
      ...A.filter(a => a.access === 'Not invited').map(a => ({ icon: 'mail', t: `${a.customer.name} doesn't have portal access yet`, s: a.no, btn: `<button class="btn sm primary" onclick="Staff.resend('${a.no}')">Send invite</button>` })),
      ...A.filter(a => a.stage === 3).map(a => ({ icon: 'pen', t: `${a.customer.name} hasn't signed the loan documents`, s: `${a.no} · sent for e-signature`, btn: `<button class="btn sm" onclick="toast('Reminder sent to ${this.first(a.customer.name)} on Viber.')">Send reminder</button>` }))
    ];

    const chips = [['all', 'All', A.length], [1, 'Under review', review.length], [2, 'Approved', by(2).length], [3, 'Awaiting signature', by(3).length], [4, 'Disbursed', disb.length]];
    const list = this.filter === 'all' ? A : A.filter(a => a.stage === this.filter);
    const rows = list.map(a => {
      const [st, pc] = STAFF_STAGE[a.stage] || ['Submitted', 'grey'], acc = a.access || 'Not invited';
      const act = acc === 'Active' ? `<button class="btn sm" onclick="toast('Opens ${a.no} in Salesforce.')">View</button>`
        : `<button class="btn sm ${acc === 'Not invited' ? 'primary' : ''}" onclick="Staff.resend('${a.no}')">${acc === 'Invited' ? 'Resend invite' : 'Send invite'}</button>`;
      return `<tr class="${a.seed ? '' : 'new'}">
        <td><b>${a.customer.name}</b><small>${a.no}</small></td><td>${a.purpose}</td><td class="r">${money(a.amount)}</td>
        <td><span class="pill ${pc}">${st}</span></td><td><span class="pill ${ACCESS_PILL[acc]}">${acc}</span></td>
        <td>${fmtDate(new Date(a.submitted))}</td><td>${a.by}</td><td class="r">${act}</td></tr>`;
    }).join('');

    $('#staffDash').innerHTML = `
      <div class="sd-hero">
        <div><h1>Bula, ${this.first(STAFF.name)}</h1><p>Here's your branch summary for today, ${today}.</p></div>
        <div class="sd-hero-r"><span class="sd-role">${STAFF.role} · ${STAFF.branch}</span><button class="btn primary" onclick="App.newApplication()">+ New application</button></div>
      </div>
      <div class="sd-stats">
        <div class="sd-stat c1"><span>Total applications</span><b>${A.length}</b><small>${money(sum(A))} in total</small></div>
        <div class="sd-stat c2"><span>Under review</span><b>${review.length}</b><small>${money(sum(review))} being assessed</small></div>
        <div class="sd-stat c3"><span>Approved and signing</span><b>${approved.length}</b><small>${money(sum(approved))} approved</small></div>
        <div class="sd-stat c4"><span>Disbursed</span><b>${disb.length}</b><small>${money(sum(disb))} paid out</small></div>
      </div>
      <div class="sd-grid">
        <div class="card">
          <div class="lv-head"><h2>Applications by stage</h2><span>${STAFF.branch}</span></div>
          ${[1, 2, 3, 4].map(s => `<div class="sd-bar"><div class="sd-bar-t"><span><i class="d${s}"></i>${STAFF_STAGE[s][0]}</span><b>${by(s).length} · ${money(sum(by(s)))}</b></div><div class="sd-track"><div class="d${s}" style="width:${by(s).length / maxN * 100}%"></div></div></div>`).join('')}
        </div>
        <div class="card">
          <div class="lv-head"><h2>Needs your action</h2><span>${actions.length}</span></div>
          ${actions.length ? actions.map(t => `<div class="todo"><div class="ti warn">${ICON(t.icon)}</div><div class="tx"><b>${t.t}</b><span>${t.s}</span></div>${t.btn}</div>`).join('') : Dash.empty('check', 'All caught up', 'Nothing needs your attention right now.')}
        </div>
      </div>
      <div class="card">
        <div class="lv-head"><div><h2>Branch applications</h2><span>Applications submitted at ${STAFF.branch}</span></div><button class="btn sm primary" onclick="App.newApplication()">+ New application</button></div>
        <div class="sd-chips">${chips.map(([k, l, n]) => `<button class="${this.filter === k ? 'on' : ''}" onclick="Staff.filter=${k === 'all' ? "'all'" : k};Staff.render()">${l} (${n})</button>`).join('')}</div>
        <div class="lv-wrap"><table class="lv sd-table"><thead><tr><th>Customer</th><th>Purpose</th><th class="r">Amount</th><th>Stage</th><th>Portal access</th><th>Submitted</th><th>Created by</th><th class="r"></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8" class="hint">No applications at this stage.</td></tr>'}</tbody></table></div>
      </div>`;
  },
  resend(no) {
    const a = this.apps().find(x => x.no === no), f = this.first(a.customer.name);
    if (!a.seed) Store.update(no, { access: a.access === 'Active' ? 'Active' : 'Invited', invitedAt: new Date().toISOString() });
    toast(`Portal invite sent to ${f} by Viber and email.`);
    this.render();
  },

  /* ---------- Customer card on the loan details screen ---------- */
  custCard() {
    const c = this.customer, el = $('#custCard'); if (!el) return;
    if (!c) { el.innerHTML = '<h2>New application</h2><div class="why-foot">Start with the customer\'s details.</div>'; return; }
    const at = (c.at || new Date()).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    el.innerHTML = `
      <span class="cc-l">Applying for</span>
      <h2>${c.name}</h2>
      <ul>
        <li><i><svg><use href="#i-check"/></svg></i>${this.maskMobile(c)} verified by ${S.contact.channel}</li>
        <li><i><svg><use href="#i-check"/></svg></i>${c.email}</li>
        <li><i><svg><use href="#i-check"/></svg></i>Consent recorded today at ${at}</li>
      </ul>
      <div class="why-foot"><svg class="sparkle"><use href="#i-spark"/></svg>Branch application · ${STAFF.branch} · ${STAFF.name}</div>`;
  },
  // Puts what the staff member typed into the application form (not AI-filled, so no sparkle).
  prefill() {
    const c = this.customer, put = (f, v) => { const el = Fields.el(f); if (el && !el.value) el.value = v; };
    put('firstName', c.first); put('lastName', c.last); put('email', c.email);
  },
  useSample() {
    this.customer = { ...SAMPLE_CUSTOMER, name: SAMPLE_CUSTOMER.first + ' ' + SAMPLE_CUSTOMER.last, at: new Date() };
    Object.assign(S.contact, { cc: '679', mobile: SAMPLE_CUSTOMER.mobile, verified: true });
    this.prefill();
  },

  /* ---------- Portal invite (after submitting) ---------- */
  inviteBox() {
    const c = this.current.customer, f = this.first(c.name);
    $('#doneSub').innerHTML = `Submitted for <b>${c.name}</b> at ${STAFF.branch}. The application number is`;
    $('#inviteBox').innerHTML = `
      <p class="card-title" style="font-size:18px">Give ${f} access to the Kontiki portal</p>
      <p class="card-sub" style="margin-bottom:16px">We'll create ${f}'s portal user and send a link to set a password. ${f} can then track this application, sign documents and see their loans online.</p>
      <div class="inv-grid">
        <div class="field"><label>Mobile</label><input class="input" value="${this.maskMobile(c)}" readonly></div>
        <div class="field"><label>Email</label><input class="input" value="${c.email || ''}" readonly></div>
      </div>
      <p class="inv-l">Send the invite by</p>
      <div class="inv-ch">
        <label class="check"><input type="checkbox" id="invViber" checked><span>Viber</span></label>
        <label class="check"><input type="checkbox" id="invSms"><span>SMS</span></label>
        <label class="check"><input type="checkbox" id="invEmail" ${c.email ? 'checked' : ''}><span>Email</span></label>
      </div>
      <button class="btn primary block" id="invBtn" onclick="Staff.sendInvite()">Create portal user and send invite <svg><use href="#i-send"/></svg></button>
      <button class="btn ghost block" style="margin-top:6px" onclick="App.go('dash')">Skip for now</button>`;
  },
  sendInvite() {
    const via = [['invViber', 'Viber'], ['invSms', 'SMS'], ['invEmail', 'email']].filter(([id]) => $('#' + id).checked).map(x => x[1]);
    if (!via.length) { toast('Choose at least one way to send the invite.', true); return; }
    const a = this.current, f = this.first(a.customer.name), btn = $('#invBtn');
    btn.disabled = true; btn.textContent = 'Creating portal user…';
    setTimeout(() => {
      Store.update(a.no, { access: 'Invited', invitedAt: new Date().toISOString(), invitedVia: via });
      const viaTxt = via.length > 1 ? via.slice(0, -1).join(', ') + ' and ' + via.at(-1) : via[0];
      $('#inviteBox').innerHTML = `
        <div class="banner ok" style="text-align:left;margin:0"><div class="ic">✓</div><div class="tx"><b>Portal user created. Invite sent by ${viaTxt}.</b><span>${f} sets their own password from the link. Kontiki staff never see or set customer passwords.</span></div></div>
        <div class="inv-actions">
          <button class="btn" onclick="window.open('index.html?invite=${a.no}','_blank')">Open ${f}'s invite (demo)</button>
          <button class="btn primary" onclick="App.go('dash')">Back to dashboard</button>
        </div>`;
    }, 1100);
  }
};

/* ---------- Staff log in: password, then Salesforce Authenticator or email code ---------- */
Login.method = 'Authenticator';
Login.submit = function () {
  const id = $('#lgId').value.trim(), pw = $('#lgPw').value, btn = $('#lgBtn');
  btn.disabled = true; btn.textContent = 'Checking…';
  setTimeout(() => {
    btn.disabled = false; btn.textContent = 'Log in';
    if (!id || !pw) { $('#lgErr').classList.remove('hide'); return; }
    $('#lgErr').classList.add('hide');
    this.acc = { ...STAFF, email: id.includes('@') ? id : STAFF.email };
    this.showMethods();
  }, 700);
};
Login.showMethods = function () {
  const list = [
    { m: 'Authenticator', label: 'Salesforce Authenticator', icon: '<div class="mi"><svg><use href="#i-lock"/></svg></div>', to: 'Code from the app on your phone' },
    { m: 'Email', label: 'Email', icon: '<div class="mi mail"><svg><use href="#i-mail"/></svg></div>', to: this.maskEmail(this.acc.email) }
  ];
  $('#lgMethods').innerHTML = list.map(x => `<button class="method ${x.m === this.method ? 'on' : ''}" data-m="${x.m}" onclick="Login.pick(this)">${x.icon}<div><b>${x.label}</b><span>${x.to}</span></div><span class="radio"></span></button>`).join('');
  this.step(2);
};
Login.sendCode = function () {
  $('#lgCodeSub').innerHTML = this.method === 'Email' ? `We sent a 6-digit code to <b>${this.maskEmail(this.acc.email)}</b>.` : 'Enter the 6-digit code shown in <b>Salesforce Authenticator</b>.';
  $$('#lgOtp input').forEach(i => i.value = ''); $('#lgOtpErr').classList.add('hide');
  this.step(3); setTimeout(() => $('#lgOtp input').focus(), 50);
};
Login.verify = function () {
  const code = $$('#lgOtp input').map(i => i.value).join('');
  if (!/^\d{6}$/.test(code)) { $('#lgOtpErr').classList.remove('hide'); return; }
  App.signIn();
};

/* ---------- App changes for staff ---------- */
const baseGo = App.go.bind(App), baseJump = App.jump.bind(App), baseSetUser = App.setUser.bind(App);
Object.assign(App, {
  // The header always shows the staff member, even when the customer's name is read from their ID.
  setUser() { baseSetUser(STAFF.name); },
  go(s) { document.body.classList.toggle('auth-on', s === 'login'); baseGo(s); if (s === 'home') Staff.custCard(); },
  syncHeader() {
    const on = !!Staff.session().in;
    $('#userChip').classList.toggle('hide', !on);
    $$('.nav a').forEach(a => a.classList.toggle('hide', !on));
  },
  signIn() {
    Staff.saveSession(); this.setUser(STAFF.name); this.syncHeader();
    toast(`Welcome back, ${Staff.first(STAFF.name)}.`); this.go('dash');
  },
  logout() { try { sessionStorage.removeItem(SS_KEY); } catch (e) { } location.href = location.pathname; },
  openDash() { this.go('dash'); },
  // A fresh form for each application: reload the page and open the customer details step.
  newApplication() {
    if (S.contact.verified || S.appNo) { Staff.saveSession({ next: 'new' }); location.reload(); return; }
    this.go('contact');
  },
  sendCode() {
    const v = id => $('#' + id).value.trim(), first = v('cuFirst'), last = v('cuLast'), email = v('cuEmail'), mob = $('#mobile').value.replace(/\D/g, '');
    const bad = { cuFirst: !first, cuLast: !last, cuEmail: !/^\S+@\S+\.\S+$/.test(email), mobile: !/^\d{7}$/.test(mob) };
    Object.entries(bad).forEach(([k, b]) => { $('#' + k).classList.toggle('invalid', b); $('#' + k + 'Err').classList.toggle('hide', !b); });
    if (Object.values(bad).some(Boolean)) return;
    Staff.customer = { first, last, name: `${first} ${last}`, email, cc: $('#cc').value, mobile: mob };
    Object.assign(S.contact, { cc: $('#cc').value, mobile: mob });
    const btn = $('#sendBtn'); btn.disabled = true; btn.textContent = 'Sending…';
    setTimeout(() => {
      btn.disabled = false; btn.innerHTML = 'Send code to customer <svg><use href="#i-arrow"/></svg>';
      const c = S.contact, masked = `+${c.cc} ••• ${c.mobile.slice(-4)}`;
      $('#otpHead').innerHTML = c.channel === 'Viber' ? '<img src="assets/img/viber.png" alt="Viber">' : '<div class="smsic"><svg style="width:28px;height:28px"><use href="#i-sms"/></svg></div>';
      $('#otpSub').innerHTML = `We sent a 6-digit code ${c.channel === 'Viber' ? 'in a <b>Viber</b> message' : 'by <b>SMS</b>'} to <b>${first}</b> on <b>${masked}</b>. Ask ${first} to read it out to you.`;
      this.go('otp'); this.resendTimer();
    }, 800);
  },
  verifyOtp() {
    const code = $$('#otp input').map(i => i.value).join('');
    if (!/^\d{6}$/.test(code)) { $('#otpErr').classList.remove('hide'); return; }
    $('#otpErr').classList.add('hide');
    S.contact.verified = true; S.loggedIn = true; Staff.customer.at = new Date();
    $('#lkMobile').textContent = `+${S.contact.cc} ${S.contact.mobile.replace(/(\d{3})(\d{4})/, '$1 $2')}`;
    $('#lkVia').innerHTML = `<svg style="width:12px;height:12px"><use href="#i-check"/></svg>Verified via ${S.contact.channel}`;
    $$('.ccTxt').forEach(o => o.textContent = '+' + S.contact.cc);
    if (S.contact.cc === '685') $('#countrySel').value = 'Samoa';
    Staff.prefill();
    toast(`${Staff.customer.first}'s mobile is verified and consent is recorded.`);
    this.go('home');
  },
  startApply() {
    const L = S.loan; let ok = true;
    if (!L.purpose) { $('#purposeErr').classList.remove('hide'); $('#purpose').classList.add('invalid'); ok = false; }
    if (!(L.amount > 0) || L.amount > 500000) { $('#amountErr').classList.remove('hide'); $('#amount').classList.add('invalid'); ok = false; }
    if (ok) this.go('choice');
  },
  submit() {
    Calc.compute();
    const c = Staff.customer || {}, f = id => Fields.el(id)?.value || '';
    S.appNo = Store.nextAppNo(); S.submitted = new Date();
    const docs = Object.entries(S.docs).filter(([k, v]) => k !== 'dash' && v && v.length)
      .map(([k, v]) => ({ k, files: v.map(x => ({ name: x.name, size: x.size, url: String(x.url || '').startsWith('blob:') ? '' : (x.url || CONFIG.sampleDocsFolder + x.name) })) }));
    Staff.current = {
      no: S.appNo, purpose: S.loan.purpose, amount: S.loan.amount, term: S.loan.term, freq: S.loan.freq, stage: 1,
      submitted: S.submitted.toISOString(), channel: 'Branch', by: STAFF.name, branch: STAFF.branch, access: 'Not invited', debts: Debt.read(), docs,
      customer: { name: [f('firstName'), f('lastName')].filter(Boolean).join(' ') || c.name, email: f('email') || c.email, cc: S.contact.cc, mobile: S.contact.mobile, address: [f('street'), f('city'), f('country')].filter(Boolean).join(', ') }
    };
    Store.addStaffApp(Staff.current);
    $('#refNo').textContent = S.appNo;
    $('#doneTimeline').innerHTML = Timeline.vertical();
    Staff.inviteBox();
    this.go('done');
  },
  // Presenter shortcuts: fill the sample customer (Rachel Davis) and jump to a step.
  jump(s) {
    if (!Staff.session().in) { Staff.saveSession(); this.setUser(STAFF.name); this.syncHeader(); }
    if (s === 'dash') return this.go('dash');
    if (s === 'contact') return this.go('contact');
    if (!Staff.customer) Staff.useSample();
    baseJump(s);
  },
  resetDemo() { Store.reset(); toast('Demo data cleared.'); setTimeout(() => location.reload(), 600); }
});
Dash.render = () => Staff.render();

document.addEventListener('DOMContentLoaded', () => {
  App.setUser(STAFF.name); App.syncHeader();
  const ss = Staff.session();
  if (!ss.in) return App.go('login');
  if (ss.next === 'new') { Staff.saveSession(); return App.go('contact'); }
  App.go('dash');
});
// Live update when the customer activates their portal in the other tab.
window.addEventListener('storage', () => { if (S.screen === 'dash') Staff.render(); });
window.addEventListener('focus', () => { if (S.screen === 'dash') Staff.render(); });