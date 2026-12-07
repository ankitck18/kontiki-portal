/* Kontiki Borrower Portal · Start-up */
'use strict';

// 6-box code entry: auto-advance, backspace, paste. onDone runs when all six digits are in.
function bindOtp(sel, onDone) {
  const ins = $$(sel + ' input');
  ins.forEach((inp, i) => {
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(-1); if (inp.value && ins[i + 1]) ins[i + 1].focus(); if (ins.every(x => x.value)) onDone(); });
    inp.addEventListener('keydown', e => { if (e.key === 'Backspace' && !inp.value && ins[i - 1]) ins[i - 1].focus(); });
    inp.addEventListener('paste', e => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (t.length) { e.preventDefault(); t.split('').forEach((c, j) => ins[j] && (ins[j].value = c)); ins[Math.min(t.length, 5)].focus(); if (t.length === 6) onDone(); } });
  });
}
document.addEventListener('DOMContentLoaded', () => {
  $$('.maxmb').forEach(e => e.textContent = CONFIG.maxFileMB);
  if (!CONFIG.showDemoBar) $('#demoBar')?.remove();
  if (CONFIG.logoUrl) $('#brand img').src = CONFIG.logoUrl;
  initCalc(); Debt.init(); Postal.init();
  bindOtp('#otp', () => App.verifyOtp());
  bindOtp('#lgOtp', () => Login.verify());
  $('[data-f=idExpiry]').addEventListener('change', () => Fields.checkExpiry());
  $$('.drop').forEach(setupDrop);
  $('#mobile').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 7); });
  document.addEventListener('focusout', e => { const el = e.target; if (el.matches && el.matches('.input.money') && el.id !== 'amount' && el.value) el.value = fmtAmount(parseAmount(el.value)); });
  ['pw1', 'pw2'].forEach(id => $('#' + id)?.addEventListener('input', () => App.pwCheck()));
  document.addEventListener('click', e => { if (!e.target.closest('.usermenu')) $('#userChip').classList.remove('open'); });
  $('#signModal').addEventListener('click', e => { if (e.target.id === 'signModal') e.target.classList.add('hide'); });
  $('#stModal').addEventListener('click', e => { if (e.target.id === 'stModal') e.target.classList.add('hide'); });
  App.go('home');
  // Borrower portal only: customers who activated an invite from the staff portal can log in, and invite links open the set-password step.
  if (typeof Staff === 'undefined') {
    Object.assign(ACCOUNTS, Store.accounts());
    const inv = new URLSearchParams(location.search).get('invite');
    if (inv) App.openInvite(inv);
  }
});