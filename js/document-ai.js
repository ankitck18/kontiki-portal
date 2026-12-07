/* Kontiki Borrower Portal · Document reading (mocked) and auto-fill */
'use strict';

// Picture to show while scanning: the uploaded image itself, or a preview of the Rachel Davis demo PDF.
const scanImg = f => {
  if (/\.(jpe?g|png)$/i.test(f.name) && f.url) return f.url;
  const m = f.name.match(/^(Rachel_Davis_(?:TIN_Card|Driving_License|Payslip|Utility_Bill|Bank_Statements))\.pdf$/i);
  return m ? `${CONFIG.sampleDocsFolder}previews/${m[1]}.jpg` : null;
};

const Extract = {
  run(group) {
    const box = group === 'idaddr' ? 'idup' : 'payup';
    const steps = group === 'idaddr'
      ? ['Checking image quality', 'Identifying your documents', 'Reading your details', 'Filling in your application']
      : ['Checking image quality', 'Finding your employer and pay period', 'Reading earnings and deductions', 'Filling in your application'];
    $(`#${box}Form`).classList.add('hide');
    const sc = $(`#${box}Scan`); sc.classList.remove('hide');
    // Show the uploaded documents with the scanner moving over them.
    const files = group === 'idaddr' ? [S.docs.id?.[0], S.docs.addr?.[0]] : [S.docs.pay?.[0]];
    const docs = files.filter(Boolean).map(f => { const src = scanImg(f); return src
      ? `<div class="scan-doc img${group === 'pay' ? ' tall' : ''}"><img src="${src}" alt="${f.name}"><div class="beam"></div></div>`
      : `<div class="scan-doc${group === 'pay' ? ' tall' : ''}"><div class="beam"></div></div>`; }).join('');
    sc.innerHTML = `<div class="scan-docs">${docs || `<div class="scan-doc"><div class="beam"></div></div>`}</div>
      <h3>Reading your documents…</h3><div class="by">${SPARK}Agentforce Document AI</div>
      <div class="steps-list">${steps.map(s => `<div><i></i>${s}</div>`).join('')}</div>`;
    const rows = [...sc.querySelectorAll('.steps-list div')]; let i = 0;
    const tick = () => {
      if (i > 0) { rows[i - 1].className = 'ok'; rows[i - 1].querySelector('i').textContent = '✓'; }
      if (i < rows.length) { rows[i].className = 'run'; i++; setTimeout(tick, CONFIG.scanStepMs); }
      else setTimeout(() => {
        sc.classList.add('hide'); $(`#${box}Form`).classList.remove('hide');
        if (group === 'idaddr') { this.fillId(); toast('Your details are filled in. Please check them.'); App.go('personal'); }
        else { this.fillPay(); toast('Your employment, income and deductions are filled in.'); App.go('employment'); }
      }, 300);
    };
    tick();
  },
  fillId() {
    const T = DOCS.id[S.idKind], A = DOCS.addr[S.addrKind];
    const [first, ...rest] = T.name.split(/\s+/).map(w => w[0] + w.slice(1).toLowerCase());
    Fields.set('firstName', first); Fields.set('lastName', rest[rest.length - 1]);
    const dob = T.dob || A.dob; dob ? Fields.set('dob', dob) : Fields.missing('dob', `Not on your ${T.label}. Please fill in.`);
    T.gender ? Fields.set('gender', T.gender) : Fields.missing('gender');
    ['marital', 'father'].forEach(f => Fields.missing(f));
    Fields.missing('email', 'We need this to send you updates.');
    if (['TIN Card', 'Voter ID', 'Passport'].includes(T.idType)) Fields.set('citizenship', 'Fiji Citizen');
    Fields.set('idType', T.idType); Fields.set('idNumber', T.idNumber);
    T.idIssue ? Fields.set('idIssue', T.idIssue) : Fields.missing('idIssue', `Not shown on your ${T.label}.`);
    T.idExpiry ? Fields.set('idExpiry', T.idExpiry) : Fields.missing('idExpiry', `Not shown on your ${T.label}.`);
    Fields.checkExpiry();
    Fields.set('idAuthority', T.idAuthority);
    Object.entries(ADDRESS).forEach(([k, v]) => Fields.set(k, k === 'country' && T.country ? T.country : v));
    Fields.missing('resStatus', `Not on your ${A.label}. Please select.`);
    $$('.idName').forEach(e => e.textContent = T.label); $$('.addrName').forEach(e => e.textContent = A.label);
    $$('.docPair').forEach(e => e.textContent = `${T.label} and ${A.label}`);
    S.ai.id = S.ai.addr = true;
    const nm = `${first} ${rest.join(' ')}`; S.name = nm; App.setUser(nm);
  },
  fillPay() {
    ['occupation', 'employer', 'jobTitle', 'department', 'employeeId', 'startDate'].forEach(f => Fields.set(f, PAY[f]));
    Fields.missing('skill', 'Not on your payslip. Please select.');
    Rows.clear('inc'); Rows.clear('ded');
    Rows.add('inc', { type: 'Gross Salary and Wages', freq: PAY.cycle, amount: PAY.gross, note: `Pay period ${PAY.period} · net pay ${money(PAY.net)} · about ${money(PAY.gross * PAY.perYear)} a year` });
    PAY.deductions.forEach((d, i) => Rows.add('ded', d, 0.2 + i * 0.25));
    if (!$('#rows-exp').children.length) Rows.add('exp');
    S.ai.pay = true;
  }
};