/* Kontiki Borrower Portal · Income, deduction and expense rows */
'use strict';

const FREQS = ['Weekly', 'Fortnightly', 'Semi-Monthly', 'Monthly', 'Quarterly'];
const Rows = {
  opts: {
    inc: ['Gross Salary and Wages', 'Regular Overtime', 'Commission', 'Business Income', 'Boarding', 'Other'],
    ded: ['PAYE', 'FNPF', 'Loan Repayment', 'Other'],
    exp: ['Rent', 'Real Estate / Mortgage', 'Electric Bills', 'Water Bills', 'Gas Bills', 'Loan Repayment', 'Overdraft Payment', 'Other']
  },
  label: { inc: 'Income', ded: 'Deduction', exp: 'Expense' },
  add(kind, d = null, delay = 0) {
    const box = $('#rows-' + kind), n = box.children.length + 1, ai = !!d;
    const sel = (arr, v) => `<option value="">Select</option>` + arr.map(o => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('');
    const wrap = inner => `<div class="field${ai ? ' ai-on' : ''}">${inner}</div>`;
    const tag = ai ? `<span class="tag ai" title="Filled in from your payslip">${SPARK}</span>` : '';
    box.insertAdjacentHTML('beforeend', `
      <div class="row-item${ai ? ' from-ai' : ''}" style="animation-delay:${delay}s" data-kind="${kind}">
        <div class="row-top"><span>${this.label[kind]} ${n}${ai ? `<span class="pill aip" style="letter-spacing:0;text-transform:none"><svg class="sparkle" style="width:12px;height:12px"><use href="#i-spark-w"/></svg>From payslip</span>` : ''}</span><button class="btn danger-ghost" onclick="Rows.remove(this)">Remove</button></div>
        <div class="grid three">
          ${wrap(`<label>Type <span class="req">*</span></label><div class="control"><select class="select" data-rf="type">${sel(this.opts[kind], d?.type)}</select>${tag}</div>`)}
          ${wrap(`<label>Frequency <span class="req">*</span></label><div class="control"><select class="select" data-rf="freq">${sel(FREQS, d?.freq)}</select>${tag}</div>`)}
          ${wrap(`<label>Amount <span class="req">*</span></label><div class="control"><span class="prefix">$</span><input class="input money" data-rf="amount" inputmode="decimal" placeholder="0.00" value="${d ? fmtAmount(d.amount) : ''}">${tag}</div>${d?.note ? `<div class="hint">${d.note}</div>` : ''}`)}
        </div>
      </div>`);
  },
  remove(btn) { const it = btn.closest('.row-item'), box = it.parentElement; it.remove(); [...box.children].forEach((r, i) => { r.querySelector('.row-top > span').childNodes[0].nodeValue = `${this.label[r.dataset.kind]} ${i + 1}`; }); },
  clear(kind) { $('#rows-' + kind).innerHTML = ''; },
  read(kind) {
    return [...$('#rows-' + kind).children].map(r => ({
      type: r.querySelector('[data-rf=type]').value, freq: r.querySelector('[data-rf=freq]').value,
      amount: parseAmount(r.querySelector('[data-rf=amount]').value),
      ai: r.classList.contains('from-ai'), edited: r.dataset.edited === '1'
    })).filter(x => x.type || x.amount);
  },
  ensureOne() { ['inc', 'ded', 'exp'].forEach(k => { if (!$('#rows-' + k).children.length) this.add(k); }); }
};
