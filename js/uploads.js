/* Kontiki Borrower Portal · File uploads and validation */
'use strict';

const Upload = {
  validate(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!CONFIG.allowedExt.includes(ext)) return `“${file.name}” isn't a supported file type. Please upload a JPG, PNG or PDF.`;
    if (file.size > CONFIG.maxFileMB * 1048576) return `“${file.name}” is larger than ${CONFIG.maxFileMB} MB. Please upload a smaller file or take a new photo.`;
    return null;
  },
  chip(f) {
    const ext = (f.name.split('.').pop() || 'FILE').toUpperCase().slice(0, 4);
    const size = f.size ? (f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB') : '';
    return `<div class="filechip"><div class="fi">${ext}</div><div class="fn"><b>${f.name}</b><span>${size}</span></div></div>`;
  }
};
const SAMPLES = {
  id: [{ name: 'Rachel_Davis_TIN_Card.pdf', size: 118741 }],
  addr: [{ name: 'Rachel_Davis_Driving_License.pdf', size: 113480 }],
  pay: [{ name: 'Rachel_Davis_Payslip.pdf', size: 38245 }],
  bank: [{ name: 'Rachel_Davis_Bank_Statements.pdf', size: 47776 }],
  extra: [{ name: 'Rachel_Davis_Vehicle_Quotation.pdf', size: 37943 }],
  photo: [{ name: 'photo.jpg', size: 92000 }]
};
const fileRec = f => ({ name: f.name, size: f.size, url: f instanceof File ? URL.createObjectURL(f) : CONFIG.sampleDocsFolder + f.name, date: new Date() });
const kindFromName = (slot, n) => {
  n = n.toLowerCase();
  if (slot === 'id') return /passport/.test(n) ? 'passport' : /voter/.test(n) ? 'voter' : /(licen|driv|\bdl)/.test(n) ? 'dl' : 'tin';
  return /(utility|bill|water|efl)/.test(n) ? 'bill' : /(bank|statement)/.test(n) ? 'bank' : 'dl';
};

function setupDrop(drop) {
  const slot = drop.dataset.slot, empty = drop.querySelector('.empty'), input = drop.querySelector('input[type=file]');
  empty.insertAdjacentHTML('beforeend', `<p style="margin-top:12px"><button class="linkbtn sample" style="font-size:12.5px;font-weight:500">or try a sample document</button></p>`);
  const showErr = msg => {
    drop.querySelector('.state')?.remove(); drop.classList.remove('has'); drop.classList.add('bad'); empty.classList.remove('hide');
    S.docs[slot] = null;
    let e = drop.querySelector('.dz-err'); if (!e) { empty.insertAdjacentHTML('beforeend', '<div class="err dz-err"></div>'); e = drop.querySelector('.dz-err'); }
    e.textContent = msg; syncExtractBtns();
  };
  const reset = () => { drop.querySelector('.state')?.remove(); drop.querySelector('.dz-err')?.remove(); drop.classList.remove('has', 'bad'); empty.classList.remove('hide'); S.docs[slot] = null; syncExtractBtns(); };
  const accept = files => {
    for (const f of files) if (f instanceof File) { const err = Upload.validate(f); if (err) return showErr(err); }
    const other = slot === 'id' ? S.docs.addr : slot === 'addr' ? S.docs.id : null;
    if (other && other[0].name === files[0].name) return showErr('This document is already used in the other box. Please upload a different document.');
    drop.classList.remove('bad'); drop.classList.add('has'); drop.querySelector('.state')?.remove(); empty.classList.add('hide');
    drop.insertAdjacentHTML('beforeend', `<div class="state">${files.map(Upload.chip).join('')}<div class="detected"><span class="pill grey">Checking image quality…</span></div></div>`);
    setTimeout(() => {
      if (files.some(f => /blur/i.test(f.name))) return showErr("We couldn't read this clearly. Please take a new photo in good light with all four corners showing, then upload it again.");
      S.docs[slot] = files.map(fileRec);
      drop.querySelector('.dz-err')?.remove();
      let label = 'Payslip detected';
      if (slot === 'id') { S.idKind = kindFromName('id', files[0].name); label = DOCS.id[S.idKind].idType + ' detected'; }
      if (slot === 'addr') { S.addrKind = kindFromName('addr', files[0].name); label = DOCS.addr[S.addrKind].docType + ' detected'; }
      drop.querySelector('.detected').innerHTML = `<span class="pill green">✓ ${label}</span> <button class="linkbtn" style="font-size:13px;margin-left:8px">Remove</button>`;
      drop.querySelector('.detected .linkbtn').addEventListener('click', e => { e.stopPropagation(); reset(); });
      syncExtractBtns();
    }, 650);
  };
  drop._reset = reset;
  empty.querySelector('.sample').addEventListener('click', e => { e.stopPropagation(); accept(SAMPLES[slot]); });
  drop.addEventListener('click', e => { if (e.target.closest('.sample,.linkbtn')) return; if (!drop.classList.contains('has')) input.click(); });
  input.addEventListener('change', () => { if (input.files.length) accept([...input.files]); input.value = ''; });
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag'); if (e.dataTransfer.files.length) accept([...e.dataTransfer.files]); });
}
function syncExtractBtns() { $('#idExtract').disabled = !(S.docs.id && S.docs.addr); $('#payExtract').disabled = !S.docs.pay; }
