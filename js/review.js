/* Kontiki Borrower Portal · Review step */
'use strict';

const LABELS = { firstName: 'First name', middleName: 'Middle name', lastName: 'Last name', dob: 'Date of birth', gender: 'Gender', marital: 'Marital status', father: "Father's name", citizenship: 'Citizenship', email: 'Email', prefContact: 'Preferred contact', resStatus: 'Residential status', street: 'Street', city: 'City / town', province: 'Province', district: 'District / tikina', country: 'Country', idType: 'ID type', idNumber: 'ID number', idIssue: 'Issue date', idExpiry: 'Expiry date', idAuthority: 'Issued by', occupation: 'Occupation type', employer: 'Employer', jobTitle: 'Job title', department: 'Department', employeeId: 'Employee ID', startDate: 'Start date', skill: 'Skill level' };
const Review = {
  val(f) {
    const el = Fields.el(f); if (!el) return '—';
    let v = el.value; if (!v) return '<span style="color:var(--soft);font-weight:400">Not provided</span>';
    if (el.type === 'date') v = fmtDate(v);
    return `${v}${S.src[f] === 'ai' ? ' ' + SPARK : S.src[f] === 'edited' ? ' <span class="pill grey" style="padding:2px 7px">Edited</span>' : ''}`;
  },
  render() {
    const L = S.loan, c = S.contact, row = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
    Calc.compute();
    const sec = (title, to, body) => `<div class="rv"><div class="rv-h">${title}<button class="linkbtn" onclick="App.go('${to}')">Edit</button></div><div class="rv-b">${body}</div></div>`;
    const fields = list => list.map(f => row(LABELS[f], this.val(f))).join('');
    const rowsSec = (title, kind) => { const r = Rows.read(kind); return sec(title, 'income', r.length ? r.map(x => row(x.type || '—', `${money(x.amount)} ${(x.freq || '').toLowerCase()}${x.ai && !x.edited ? ' ' + SPARK : x.edited ? ' <span class="pill grey" style="padding:2px 7px">Edited</span>' : ''}`)).join('') : row('None added', '')); };
    const debts = Debt.read();
    const docNames = Object.entries(S.docs).filter(([k, v]) => v && v.length && k !== 'dash').map(([k, v]) => row(Docs.slots.find(s => s.k === k).title, v.length > 1 ? `${v.length} files` : v[0].name)).join('');
    $('#reviewBody').innerHTML =
      sec('Your loan', 'home', row('Purpose', L.purpose) + row('Amount', money(L.amount)) + row('Term', L.term + ' months') + row('Estimated repayment', `${money(L.repayment)} ${Calc.noun[L.freq]}`) + row('Indicative rate', CONFIG.indicativeRate.toFixed(2) + '% p.a.')) +
      sec('About you', 'personal', fields(['firstName', 'middleName', 'lastName', 'dob', 'gender', 'marital', 'father', 'citizenship']) + row('Mobile', `+${c.cc} ${c.mobile} <span class="pill green" style="padding:2px 7px">Verified via ${c.channel}</span>`) + fields(['email', 'prefContact'])) +
      sec('Address', 'address', fields(['resStatus', 'street', 'city', 'province', 'district', 'country']) + row('Postal address', $('#sameAddr').checked ? 'Same as residential' : ['pStreet', 'pCity', 'pProvince', 'pDistrict', 'pPostcode', 'pCountry'].map(f => Fields.el(f).value).filter(Boolean).join(', ') || 'Not provided')) +
      sec('Identity', 'identity', fields(['idType', 'idNumber', 'idIssue', 'idExpiry', 'idAuthority'])) +
      sec('Employment', 'employment', fields(['occupation', 'employer', 'jobTitle', 'department', 'employeeId', 'startDate', 'skill'])) +
      rowsSec('Income', 'inc') + rowsSec('Salary deductions', 'ded') + rowsSec('Living expenses', 'exp') +
      sec('Existing loans', 'debt', debts.length ? debts.map(d => row(`${d.lender || 'Lender'} · ${d.type || 'Loan'}`, `${money(d.balance)} owing${d.consolidate ? ' <span class="pill blue" style="padding:2px 7px">Pay off</span>' : ''}`)).join('') : row('None', '')) +
      sec('Documents', 'docs', docNames || row('None uploaded', ''));
  }
};
