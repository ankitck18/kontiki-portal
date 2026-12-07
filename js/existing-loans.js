/* Kontiki Borrower Portal · Existing loans (optional) */
'use strict';

const Debt = {
  lenders: ['Bred', 'Credit Corporation', 'BSP Finance Fiji', 'Fiscal Loan', 'Fiji Development Bank', 'Federal Pacific Finance', 'AMF Finance', 'BANK OF BARODA'],
  types: ['Personal loan', 'Car loan', 'Hire purchase', 'Store credit', 'Other'],
  init() {
    $('#hasDebt').addEventListener('change', e => {
      const yes = e.target.checked; $('#hasDebtTxt').textContent = yes ? 'Yes' : 'No';
      $('#debtArea').classList.toggle('hide', !yes);
      if (yes && !$('#rows-debt').children.length) this.add();
      this.sum();
    });
    $('#rows-debt').addEventListener('input', () => this.sum());
    $('#rows-debt').addEventListener('change', () => this.sum());
  },
  add() {
    const box = $('#rows-debt'), n = box.children.length + 1;
    const sel = arr => `<option value="">Select</option>` + arr.map(o => `<option>${o}</option>`).join('');
    box.insertAdjacentHTML('beforeend', `
      <div class="row-item" data-kind="debt">
        <div class="row-top"><span>Loan ${n}</span><button class="btn danger-ghost" onclick="this.closest('.row-item').remove();Debt.sum()">Remove</button></div>
        <div class="grid">
          <div class="field"><label>Lender</label><select class="select" data-d="lender">${sel(this.lenders)}</select></div>
          <div class="field"><label>Type of credit</label><select class="select" data-d="type">${sel(this.types)}</select></div>
          <div class="field"><label>Amount still owing</label><div class="control"><span class="prefix">$</span><input class="input money" data-d="balance" inputmode="decimal" placeholder="0.00"></div></div>
          <div class="field"><label>Repayment</label><div class="grid" style="grid-template-columns:1fr 1fr;gap:8px"><div class="control"><span class="prefix">$</span><input class="input money" data-d="repay" inputmode="decimal" placeholder="0.00"></div><select class="select" data-d="freq">${sel(FREQS)}</select></div></div>
        </div>
        <label class="consol"><input type="checkbox" data-d="consolidate" checked>Payoff loan</label>
      </div>`);
    this.sum();
  },
  read() {
    if (!$('#hasDebt').checked) return [];
    return [...$('#rows-debt').children].map(r => ({
      lender: r.querySelector('[data-d=lender]').value, type: r.querySelector('[data-d=type]').value,
      balance: parseAmount(r.querySelector('[data-d=balance]').value), repay: parseAmount(r.querySelector('[data-d=repay]').value),
      freq: r.querySelector('[data-d=freq]').value, consolidate: r.querySelector('[data-d=consolidate]').checked
    })).filter(d => d.lender || d.balance);
  },
  sum() {
    const d = this.read(), cons = d.filter(x => x.consolidate).reduce((a, x) => a + x.balance, 0);
    const left = S.loan.amount - cons;
    $('#debtSum').innerHTML = `<div><span>Loans to pay off</span><b>${money(cons)}</b></div><div><span>Your loan amount</span><b>${money(S.loan.amount)}</b></div>
      <div><span>${left >= 0 ? 'Left over for you' : 'Short by'}</span><b style="color:${left >= 0 ? 'var(--green)' : 'var(--red)'}">${money(Math.abs(left))}</b></div>`;
  }
};