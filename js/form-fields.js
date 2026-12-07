/* Kontiki Borrower Portal · AI-filled fields and Edited tags */
'use strict';

const Fields = {
  el(f) { return $(`[data-f="${f}"]`); },
  set(f, val) {
    const el = this.el(f); if (!el) return;
    el.value = val ?? '';
    el.closest('.field').classList.add('ai-on');
    this.tag(el, 'ai'); S.src[f] = 'ai';
    el.closest('.field').querySelector('.nodoc')?.remove();
  },
  missing(f, text = 'Not on your documents. Please fill in.') {
    const el = this.el(f); if (!el) return;
    const field = el.closest('.field');
    if (!el.value && !field.querySelector('.nodoc')) field.insertAdjacentHTML('beforeend', `<div class="nodoc">${text}</div>`);
  },
  clear(f) {
    const el = this.el(f); if (!el) return;
    el.value = ''; const field = el.closest('.field');
    field.classList.remove('ai-on'); el.parentElement.querySelector('.tag')?.remove(); field.querySelector('.nodoc')?.remove();
    delete S.src[f];
  },
  tag(el, kind) {
    const ctl = el.parentElement; let t = ctl.querySelector('.tag');
    if (!t) { t = document.createElement('span'); ctl.appendChild(t); }
    if (kind === 'edited') { t.className = 'tag edited'; t.innerHTML = 'Edited'; t.title = 'You changed this'; }
    else { t.className = 'tag ai'; t.innerHTML = SPARK; t.title = 'Filled in from your document'; }
  },
  // Green "valid" or amber "expired" under the ID expiry date.
  checkExpiry() {
    const v = this.el('idExpiry').value, el = $('#expStatus');
    if (!v) { el.classList.add('hide'); return; }
    const ok = new Date(v + 'T23:59:59') >= TODAY;
    el.className = 'hint ' + (ok ? 'valid' : 'warn');
    el.innerHTML = ok ? `✓ Valid until ${fmtDate(v)}` : `Expired on ${fmtDate(v)}. Please upload a current photo ID.`;
  },
  onEdit(e) {
    const el = e.target, field = el.closest('.field');
    if (!field) return;
    field.querySelector('.nodoc')?.remove();
    if (!field.classList.contains('ai-on')) return;
    field.classList.remove('ai-on');
    Fields.tag(el, 'edited');
    if (el.dataset.f) S.src[el.dataset.f] = 'edited';
    else if (el.dataset.rf) el.closest('.row-item').dataset.edited = '1';
  }
};
document.addEventListener('input', Fields.onEdit);
document.addEventListener('change', e => { if (e.target.tagName === 'SELECT') Fields.onEdit(e); });

// Postal address: always shown. While "Same as my residential address" is ticked it copies the
// residential fields and is locked; untick it to edit (the copied values stay as a starting point).
const Postal = {
  map: { pStreet: 'street', pCity: 'city', pProvince: 'province', pDistrict: 'district', pPostcode: 'postcode', pCountry: 'country' },
  init() {
    const res = $('#s-address .grid'); // residential block
    ['input', 'change'].forEach(ev => res.addEventListener(ev, () => this.sync()));
    this.sync();
  },
  sync() {
    const same = $('#sameAddr').checked;
    $('#postal').classList.toggle('same', same);
    Object.entries(this.map).forEach(([p, r]) => {
      const el = Fields.el(p); el.disabled = same;
      if (same) el.value = Fields.el(r).value;
    });
  }
};