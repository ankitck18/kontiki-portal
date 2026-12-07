/* Kontiki Borrower Portal · Screens, navigation and sign-up flow */
'use strict';

const PHASES = ['About you', 'Employment', 'Income', 'Existing loans', 'Documents', 'Review'];
const PHASE_OF = { choice: 0, idup: 0, personal: 0, address: 0, identity: 0, payup: 1, employment: 1, income: 2, debt: 3, docs: 4, review: 5, done: 6 };
const LEADS = {
  consent: 'Most people finish in about 5 minutes.', contact: 'Your mobile number becomes your sign-in.', otp: 'Check your phone for the code.',
  choice: 'Choose how you want to fill in your details.', idup: 'We read your documents so you don\'t have to type.', personal: 'Tell us about yourself.',
  address: 'Where you live now.', identity: 'Your photo ID details.', payup: 'Your payslip fills in the next two screens.', employment: 'Your current job.',
  income: 'Your income, deductions and living costs.', debt: 'Optional. Add any loans you already have.', docs: 'Everything you\'ve uploaded, in one place.', review: 'Almost done.'
};

const App = {
  go(s) {
    S.screen = s;
    $$('.scr').forEach(x => x.classList.add('hide'));
    $('#s-' + s).classList.remove('hide');
    const inFlow = !['home', 'dash', 'login'].includes(s), noBar = ['consent', 'contact', 'otp', 'done'].includes(s);
    $('#pageHead').classList.toggle('hide', !inFlow || s === 'done');
    $('#stepper').classList.toggle('hide', !inFlow || noBar);
    if (inFlow) this.stepper(PHASE_OF[s]);
    $('#pageLead').textContent = LEADS[s] || '';
    $$('.nav a').forEach(a => a.classList.remove('on'));
    (s === 'dash' ? $('#navDash') : $('.nav a')).classList.add('on');
    $('#userChip').classList.remove('open');
    this.syncWhen();
    if (s === 'address') Postal.sync();
    if (s === 'docs') Docs.render();
    if (s === 'review') Review.render();
    if (s === 'income') Rows.ensureOne();
    if (s === 'debt') Debt.sum();
    if (s === 'dash') Dash.render();
    if (s === 'login') Login.reset();
    if (s === 'otp') setTimeout(() => $('#otp input').focus(), 50);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  // Progress bar: steps before the current one get a green tick; going back clears them again.
  stepper(cur) {
    const last = PHASES.length - 1, pct = Math.min(cur, last) / last * 100;
    $('#stepper').innerHTML = `<div class="pb-track"><div class="pb-fill" style="width:${pct}%"></div></div>` +
      PHASES.map((p, i) => `<div class="st ${i < cur ? 'done' : i === cur ? 'cur' : ''}"><span class="dot">${i < cur ? '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : i + 1}</span><span class="lb">${p}</span></div>`).join('');
  },
  syncWhen() {
    const map = { 'ai-id': S.ai.id, 'manual-id': !S.ai.id, 'ai-addr': S.ai.addr, 'manual-addr': !S.ai.addr, 'ai-pay': S.ai.pay, 'manual-pay': !S.ai.pay };
    $$('[data-when]').forEach(el => el.classList.toggle('hide', !map[el.dataset.when]));
  },
  // Header: "Log in" when signed out; name + menu when signed in.
  syncHeader() {
    $('#loginBtn').classList.toggle('hide', !!S.loggedIn);
    $('#userChip').classList.toggle('hide', !S.loggedIn);
    $('#navDash').classList.toggle('hide', !(S.loggedIn && S.pwdSet));
    // Show whoever is actually signed in; a new applicant stays "My account" until their ID is read.
    const nm = S.user?.name || S.name;
    if (nm) this.setUser(nm); else { $('#userName').textContent = 'My account'; $('#userInit').textContent = 'ME'; }
  },
  setUser(name) {
    $('#userName').textContent = name.split(/\s+/)[0];
    $('#userInit').textContent = name.split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase();
    $$('.doneName').forEach(e => e.textContent = ', ' + name.split(/\s+/)[0]);
  },
  startApply() {
    const L = S.loan; let ok = true;
    if (!L.purpose) { $('#purposeErr').classList.remove('hide'); $('#purpose').classList.add('invalid'); ok = false; }
    if (!(L.amount > 0) || L.amount > 500000) { $('#amountErr').classList.remove('hide'); $('#amount').classList.add('invalid'); ok = false; }
    if (!ok) return;
    if (S.loggedIn && S.ai.id) { toast('Welcome back. We\'ve filled in your details from your profile.'); return this.go('personal'); }
    if (S.loggedIn) return this.go('choice');
    this.go('consent');
  },
  syncConsent() { $('#consentBtn').disabled = !$('#c1').checked; },
  pickChannel(btn) { $$('.channel').forEach(b => b.classList.remove('on')); btn.classList.add('on'); S.contact.channel = btn.dataset.ch; },
  sendCode() {
    const mob = $('#mobile').value.replace(/\D/g, ''), good = /^\d{7}$/.test(mob);
    $('#mobileErr').classList.toggle('hide', good); $('#mobile').classList.toggle('invalid', !good);
    if (!good) return;
    Object.assign(S.contact, { cc: $('#cc').value, mobile: mob });
    const btn = $('#sendBtn'); btn.disabled = true; btn.textContent = 'Sending…';
    setTimeout(() => {
      btn.disabled = false; btn.innerHTML = 'Send code <svg><use href="#i-arrow"/></svg>';
      const dup = mob === '0000000'; $('#dupWarn').classList.toggle('hide', !dup); if (dup) return;
      const c = S.contact, masked = `+${c.cc} ••• ${c.mobile.slice(-4)}`;
      $('#otpHead').innerHTML = c.channel === 'Viber' ? '<img src="assets/img/viber.png" alt="Viber">' : '<div class="smsic"><svg style="width:28px;height:28px"><use href="#i-sms"/></svg></div>';
      $('#otpSub').innerHTML = `We sent a 6-digit code ${c.channel === 'Viber' ? 'in a <b>Viber</b> message' : 'by <b>SMS</b>'} to <b>${masked}</b>.`;
      this.go('otp'); this.resendTimer();
    }, 800);
  },
  resendTimer() {
    let t = 30; const b = $('#resend'), lab = $('#resendT'); b.disabled = true; b.style.opacity = .5; lab.textContent = 'in 30s';
    clearInterval(this._rt);
    this._rt = setInterval(() => { t--; lab.textContent = t > 0 ? `in ${t}s` : ''; if (t <= 0) { clearInterval(this._rt); b.disabled = false; b.style.opacity = 1; } }, 1000);
  },
  resend() { toast(`New code sent via ${S.contact.channel}`); this.resendTimer(); },
  verifyOtp() {
    const code = $$('#otp input').map(i => i.value).join('');
    if (!/^\d{6}$/.test(code)) { $('#otpErr').classList.remove('hide'); return; }
    $('#otpErr').classList.add('hide');
    S.contact.verified = true; S.loggedIn = true; this.syncHeader();
    $('#lkMobile').textContent = `+${S.contact.cc} ${S.contact.mobile.replace(/(\d{3})(\d{4})/, '$1 $2')}`;
    $('#lkVia').innerHTML = `<svg style="width:12px;height:12px"><use href="#i-check"/></svg>Verified via ${S.contact.channel}`;
    $$('.ccTxt').forEach(o => o.textContent = '+' + S.contact.cc);
    if (S.contact.cc === '685') $('#countrySel').value = 'Samoa';
    toast('Your Kontiki account is ready. You\'ll sign in with your mobile number.');
    this.go('choice');
  },
  pickPath(p) { S.path = p; $('#optUpload').classList.toggle('on', p === 'upload'); $('#optManual').classList.toggle('on', p === 'manual'); },
  choiceNext() { this.go(S.path === 'upload' ? 'idup' : 'personal'); },
  extract(g) { Extract.run(g); },
  replace(g) {
    if (g === 'idaddr') {
      $$('#s-idup .drop').forEach(d => d._reset());
      ['firstName', 'lastName', 'dob', 'gender', 'citizenship', 'idType', 'idNumber', 'idIssue', 'idExpiry', 'idAuthority', 'street', 'city', 'province', 'district'].forEach(f => S.src[f] === 'ai' && Fields.clear(f));
      $$('.nodoc').forEach(n => n.remove()); Fields.checkExpiry();
      S.ai.id = S.ai.addr = false; this.go('idup');
    } else {
      $$('#s-payup .drop').forEach(d => d._reset());
      ['occupation', 'employer', 'jobTitle', 'department', 'employeeId', 'startDate'].forEach(f => S.src[f] === 'ai' && Fields.clear(f));
      Rows.clear('inc'); Rows.clear('ded'); S.ai.pay = false; this.go('payup');
    }
  },
  switchToUpload(g) { S.path = 'upload'; this.replace(g); },
  back(from) {
    if (from === 'personal') return this.go(S.path === 'upload' ? 'idup' : 'choice');
    if (from === 'employment') return this.go(S.path === 'upload' ? 'payup' : 'identity');
  },
  identityNext() {
    if (!S.docs.id) { toast('Please upload your photo ID so we can verify you.', true); return; }
    this.go(S.path === 'upload' && !S.ai.pay ? 'payup' : 'employment');
  },
  skipWork() { this.go('employment'); },
  submit() {
    Calc.compute();
    S.appNo = Store.nextAppNo();   // one sequence shared with the staff portal
    S.submitted = new Date();
    S.apps.forEach(x => { if ((x.stage ?? 1) < 3) x.stage = 3; });   // demo: earlier applications move on to Document signature
    S.apps.unshift({ no: S.appNo, ...S.loan, stage: 1, submitted: S.submitted, uploads: [], debts: Debt.read(), docs: Object.entries(S.docs).filter(([k, v]) => k !== 'dash' && v).map(([k, v]) => ({ k, files: v })) });
    S.curApp = 0;
    $('#refNo').textContent = S.appNo;
    $('#doneTimeline').innerHTML = Timeline.vertical();
    $('.pwd-box').classList.toggle('hide', !!S.pwdSet);
    this.go('done');
    if (S.pwdSet) setTimeout(() => this.go('dash'), 0);
  },
  pwCheck() {
    const v = $('#pw1').value, r = { len: v.length >= 8, up: /[A-Z]/.test(v), num: /\d/.test(v), sp: /[^A-Za-z0-9]/.test(v) };
    Object.entries(r).forEach(([k, ok]) => $(`#pwRules [data-r=${k}]`).classList.toggle('ok', ok));
    const n = Object.values(r).filter(Boolean).length; $('#pwBar').className = 'pw-bar' + (v ? ' s' + n : '');
    const match = $('#pw2').value === v;
    $('#pwErr').classList.toggle('hide', !$('#pw2').value || match);
    $('#pwBtn').disabled = !(n === 4 && match);
  },
  togglePw(id, btn) { const i = $('#' + id); i.type = i.type === 'password' ? 'text' : 'password'; btn.textContent = i.type === 'password' ? 'Show' : 'Hide'; },
  setPassword() {
    this.createAccount($('#pw1').value);
    toast('Password set. Next time, log in with your mobile number or email and this password.');
    Dash.view = 'overview'; this.go('dash');
  },
  // Rachel's account is created from what she entered (Salesforce: the self-registration handler creates the user at OTP time).
  createAccount(password) {
    if (S.invite) return this.activateInvite(password);
    const v = f => Fields.el(f).value;
    ACCOUNTS.rachel = {
      name: [v('firstName'), v('lastName')].filter(Boolean).join(' ') || 'Applicant', email: v('email'),
      cc: S.contact.cc, mobile: S.contact.mobile, password,
      address: [v('street'), v('city'), v('country')].filter(Boolean).join(', '), apps: S.apps, loans: []
    };
    S.user = ACCOUNTS.rachel; S.pwdSet = true; S.loggedIn = true; this.syncHeader();
  },
  // Customer opens the invite link sent from the staff portal (index.html?invite=APP-…) and sets a password.
  // Salesforce: the portal user was created by staff; this is the Experience Cloud set-password page from the welcome message.
  openInvite(no) {
    const a = Store.find(no);
    if (!a) { toast('This invite link isn\'t valid any more. Please contact Kontiki.', true); return this.go('home'); }
    if (a.access === 'Active') { toast('Your portal is already set up. Log in with your mobile number or email.'); return this.go('login'); }
    const c = a.customer;
    S.invite = a; S.apps = [Store.hydrate(a)]; S.submitted = new Date(a.submitted);
    Object.assign(S.contact, { cc: c.cc, mobile: c.mobile, verified: true });
    this.setUser(c.name);
    $('#refNo').textContent = a.no;
    $('#doneTimeline').innerHTML = Timeline.vertical();
    $('#doneSub').textContent = `Our ${a.branch} team has submitted your application. Your application number is`;
    $('#pwdTitle').textContent = 'Set a password to open your Kontiki portal';
    $('#pwdSub').textContent = 'You can then track your application, sign documents and see your loans. Log in with your mobile number or email and this password.';
    $('.pwd-box').classList.remove('hide');
    this.go('done');
  },
  openLatestInvite() {
    const a = Store.staffApps().find(x => x.access === 'Invited');
    if (!a) { toast('Submit an application in the staff portal and send the invite first.', true); return; }
    if (S.loggedIn) { S.loggedIn = false; S.user = null; this.syncHeader(); }
    this.openInvite(a.no);
  },
  activateInvite(password) {
    const a = S.invite, c = a.customer;
    const acc = { name: c.name, email: c.email, cc: c.cc, mobile: c.mobile, password, address: c.address || '', apps: S.apps, loans: [] };
    ACCOUNTS['cust_' + c.mobile] = acc;
    Store.update(a.no, { access: 'Active', activatedAt: new Date().toISOString(), customer: { ...c, password } });
    S.invite = null; S.user = acc; S.pwdSet = true; S.loggedIn = true; this.syncHeader();
  },
  // Called after a successful login.
  signIn(acc) {
    S.user = acc; S.apps = acc.apps; S.loggedIn = true; S.pwdSet = true;
    this.setUser(acc.name); this.syncHeader();
    Dash.view = 'overview'; Dash.folder = null; this.go('dash');
  },
  logout() {
    S.loggedIn = false; S.user = null; S.name = ''; this.syncHeader();
    toast('You\'ve logged out.'); this.go('home');
  },
  newApplication() {
    // Signed-in borrower: keep verified mobile, personal details and documents on file.
    S.loan.purpose = ''; $('#purpose').value = ''; $('#declare').checked = false; $('#submitBtn').disabled = true;
    $('#hasDebt').checked = false; $('#hasDebt').dispatchEvent(new Event('change')); $('#rows-debt').innerHTML = '';
    this.go('home');
  },
  openDash() {
    if (!S.loggedIn || !S.pwdSet) { toast('Your dashboard will be ready once you submit your application and set a password.', true); return; }
    this.go('dash');
  },
  jump(s) {
    // Presenter shortcuts. "joeli" logs in the existing customer; other screens fill Rachel's application.
    if (s === 'joeli') { if (S.loggedIn) this.logout(); return this.signIn(ACCOUNTS.joeli); }
    if (!S.contact.verified || S.user === ACCOUNTS.joeli) {
      if (S.user === ACCOUNTS.joeli) { S.user = null; S.apps = []; }
      Object.assign(S.contact, { mobile: '1234567', verified: true }); S.loggedIn = true; this.syncHeader();
      S.loan.purpose = S.loan.purpose || 'Purchase'; $('#purpose').value = S.loan.purpose;
      $('#lkMobile').textContent = '+679 123 4567';
    }
    const after = list => list.includes(s);
    if (after(['personal', 'payup', 'employment', 'income', 'debt', 'docs', 'review', 'dash']) && !S.ai.id) { S.docs.id = SAMPLES.id; S.docs.addr = SAMPLES.addr; S.idKind = 'tin'; S.addrKind = 'dl'; Extract.fillId(); }
    if (after(['employment', 'income', 'debt', 'docs', 'review', 'dash']) && !S.ai.pay) { S.docs.pay = SAMPLES.pay; Extract.fillPay(); }
    if (s === 'dash') {
      if (!S.apps.length) { this.submit(); }
      if (!ACCOUNTS.rachel) this.createAccount('Rachel@2026'); else { S.user = ACCOUNTS.rachel; S.pwdSet = true; }
      Dash.view = 'overview'; this.syncHeader();
    }
    this.go(s);
  }
};