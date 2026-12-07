/* Kontiki Borrower Portal · Document reading (mocked) and auto-fill */
'use strict';

// Picture shown while scanning. Images show as they are; a PDF's first page is drawn with pdf.js
// and the white margins are trimmed. If pdf.js can't load, a demo preview of the detected type is used.
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const PREVIEW = { tin: 'TIN_Card', dl: 'Driving_License', bill: 'Utility_Bill', bank: 'Bank_Statements', pay: 'Payslip' };
let pdfjsReady;
const loadPdfJs = () => pdfjsReady || (pdfjsReady = new Promise((ok, fail) => {
  if (window.pdfjsLib) return ok(window.pdfjsLib);
  const sc = document.createElement('script'); sc.src = PDFJS + 'pdf.min.js';
  sc.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; ok(pdfjsLib); };
  sc.onerror = () => { pdfjsReady = null; fail(new Error('pdf.js not available')); };
  document.head.appendChild(sc);
}));
async function pdfFirstPage(url) {
  const lib = await loadPdfJs();
  const page = await (await lib.getDocument(url).promise).getPage(1);
  const vp = page.getViewport({ scale: 1.6 }), c = document.createElement('canvas');
  c.width = vp.width; c.height = vp.height;
  const ctx = c.getContext('2d'); await page.render({ canvasContext: ctx, viewport: vp }).promise;
  // Trim the white page margins so a card fills the frame.
  const d = ctx.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
    const i = (y * c.width + x) * 4; if (d[i] < 238 || d[i + 1] < 238 || d[i + 2] < 238) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 <= x0 || y1 <= y0) return c.toDataURL('image/jpeg', .85);
  const t = document.createElement('canvas'); t.width = x1 - x0; t.height = y1 - y0;
  t.getContext('2d').drawImage(c, x0, y0, t.width, t.height, 0, 0, t.width, t.height);
  return t.toDataURL('image/jpeg', .85);
}
async function scanImg(f, kind) {
  const url = f.url || CONFIG.sampleDocsFolder + f.name;
  if (/\.(jpe?g|png)$/i.test(f.name)) return url;
  try { return await pdfFirstPage(url); }
  catch (e) { return PREVIEW[kind] ? `${CONFIG.sampleDocsFolder}previews/Rachel_Davis_${PREVIEW[kind]}.jpg` : null; }
}

const Extract = {
  run(group) {
    const box = group === 'idaddr' ? 'idup' : 'payup';
    const steps = group === 'idaddr'
      ? ['Checking image quality', 'Identifying your documents', 'Reading your details', 'Filling in your application']
      : ['Checking image quality', 'Finding your employer and pay period', 'Reading earnings and deductions', 'Filling in your application'];
    $(`#${box}Form`).classList.add('hide');
    const sc = $(`#${box}Scan`); sc.classList.remove('hide');
    // Show the uploaded documents with the scanner moving over them.
    const items = group === 'idaddr' ? [[S.docs.id?.[0], S.idKind], [S.docs.addr?.[0], S.addrKind]] : [[S.docs.pay?.[0], 'pay']];
    const tall = group === 'pay' ? ' tall' : '';
    const docs = items.filter(x => x[0]).map(() => `<div class="scan-doc${tall}"><div class="beam"></div></div>`).join('');
    sc.innerHTML = `<div class="scan-docs">${docs || `<div class="scan-doc"><div class="beam"></div></div>`}</div>
      <h3>Reading your documents…</h3><div class="by">${SPARK}Agentforce Document AI</div>
      <div class="steps-list">${steps.map(s => `<div><i></i>${s}</div>`).join('')}</div>`;
    items.filter(x => x[0]).forEach(([f, kind], n) => scanImg(f, kind).then(src => {
      const box = sc.querySelectorAll('.scan-doc')[n]; if (!src || !box || sc.classList.contains('hide')) return;
      box.classList.add('img'); box.insertAdjacentHTML('afterbegin', `<img src="${src}" alt="${f.name}">`);
    }));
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
    Object.entries(ADDRESS).forEach(([k, v]) => k === 'province' ? (Fields.el(k).value = v) : Fields.set(k, k === 'country' && T.country ? T.country : v)); // province isn't on the documents, so no AI tag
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