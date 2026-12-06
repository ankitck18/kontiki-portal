/* Kontiki Borrower Portal · Log in (email or mobile → password → one-time code)
 * Salesforce equivalent: Experience Cloud Login Discovery (email or mobile), password,
 * then identity verification by email/SMS. Viber delivery is a custom integration.
 */
'use strict';

const Login = {
  acc: null, method: 'Viber',

  step(n) {
    ['lgCreds', 'lgMethod', 'lgCode'].forEach((id, i) => $('#' + id).classList.toggle('hide', i !== n - 1));
    [1, 2, 3].forEach(i => $('#ls' + i).classList.toggle('on', i <= n));
  },
  reset() {
    this.acc = null; this.step(1);
    $('#lgErr').classList.add('hide'); $('#lgPw').value = '';
    $$('#lgOtp input').forEach(i => i.value = '');
    setTimeout(() => $('#lgId').focus(), 50);
  },

  // Demo: any email/mobile + any password logs in.
  // If it matches an account created in this session (e.g. Rachel's), that account opens; otherwise the existing-customer persona (Joeli).
  find(id) {
    id = id.trim().toLowerCase();
    const digits = id.replace(/\D/g, '');
    return Object.values(ACCOUNTS).find(a => id.includes('@') ? (a.email || '').toLowerCase() === id : digits.length >= 7 && digits.slice(-7) === a.mobile);
  },
  submit() {
    const id = $('#lgId').value.trim(), pw = $('#lgPw').value;
    const btn = $('#lgBtn'); btn.disabled = true; btn.textContent = 'Checking…';
    setTimeout(() => {
      btn.disabled = false; btn.textContent = 'Log in';
      if (!id || !pw) { $('#lgErr').classList.remove('hide'); return; }
      $('#lgErr').classList.add('hide');
      const acc = this.find(id) || ACCOUNTS.joeli;
      // Show the code options for what was typed, so the masked email/mobile matches the demo.
      const digits = id.replace(/\D/g, '');
      this.acc = { ...acc, email: id.includes('@') ? id : acc.email, mobile: !id.includes('@') && digits.length >= 7 ? digits.slice(-7) : acc.mobile, _real: acc };
      this.showMethods();
    }, 700);
  },

  maskMobile: a => `+${a.cc} ••• ${a.mobile.slice(-4)}`,
  maskEmail: e => e ? e[0] + '••••' + e.slice(e.indexOf('@')) : '',
  showMethods() {
    const a = this.acc, list = [
      { m: 'Viber', icon: '<img src="assets/img/viber.png" alt="">', to: this.maskMobile(a) },
      { m: 'SMS', icon: '<div class="mi"><svg><use href="#i-sms"/></svg></div>', to: this.maskMobile(a) },
      a.email ? { m: 'Email', icon: '<div class="mi mail"><svg><use href="#i-mail"/></svg></div>', to: this.maskEmail(a.email) } : null
    ].filter(Boolean);
    $('#lgMethods').innerHTML = list.map(x => `<button class="method ${x.m === this.method ? 'on' : ''}" data-m="${x.m}" onclick="Login.pick(this)">${x.icon}<div><b>${x.m}</b><span>${x.to}</span></div><span class="radio"></span></button>`).join('');
    this.step(2);
  },
  pick(btn) { $$('#lgMethods .method').forEach(b => b.classList.remove('on')); btn.classList.add('on'); this.method = btn.dataset.m; },

  sendCode() {
    const a = this.acc, to = this.method === 'Email' ? this.maskEmail(a.email) : this.maskMobile(a);
    $('#lgCodeSub').innerHTML = `We sent a 6-digit code ${this.method === 'Email' ? 'by <b>email</b>' : this.method === 'Viber' ? 'in a <b>Viber</b> message' : 'by <b>SMS</b>'} to <b>${to}</b>.`;
    $$('#lgOtp input').forEach(i => i.value = ''); $('#lgOtpErr').classList.add('hide');
    this.step(3); setTimeout(() => $('#lgOtp input').focus(), 50);
  },
  verify() {
    const code = $$('#lgOtp input').map(i => i.value).join('');
    if (!/^\d{6}$/.test(code)) { $('#lgOtpErr').classList.remove('hide'); return; }
    const acc = this.acc._real || this.acc;
    toast(`Welcome back, ${acc.name.split(' ')[0]}.${$('#lgTrust').checked ? ' We\'ll remember this device for 30 days.' : ''}`);
    App.signIn(acc);
  }
};