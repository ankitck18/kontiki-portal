/* Kontiki Borrower Portal · Documents step of the application */
'use strict';

const Docs = {
  slots: [
    { k: 'id', title: 'Photo ID', req: true, hint: 'TIN card, driver\'s licence, passport or voter ID', used: 'your personal and identity details', step: 'idaddr', stepName: 'ID upload' },
    { k: 'addr', title: 'Proof of address', req: true, hint: 'Driver\'s licence, utility bill or bank statement', used: 'your address', step: 'idaddr', stepName: 'ID upload' },
    { k: 'pay', title: 'Income proof (payslip)', req: true, hint: 'Your latest payslip', used: 'your employment, income and deductions', step: 'pay', stepName: 'payslip upload' },
    { k: 'bank', title: 'Bank statements', req: false, hint: 'The last 3 months', multi: true },
    { k: 'photo', title: 'Photograph', req: false, hint: 'A recent passport-sized photo' },
    { k: 'extra', title: 'Additional documents', req: false, hint: 'For example a vehicle quotation', multi: true }
  ],
  usedByAi(k) { return (k === 'id' || k === 'addr') ? S.ai.id : k === 'pay' ? S.ai.pay : false; },
  render() {
    const anyAi = S.ai.id || S.ai.pay;
    $('#docsNote').innerHTML = anyAi
      ? `<div class="ic" style="color:var(--navy)"><svg><use href="#i-lock"/></svg></div><div class="tx"><b>Some documents are already attached</b><span>We used these to fill in your application, so they can't be changed here. To replace one, go back to the step where you uploaded it. You can still add more documents below.</span></div>`
      : `<div class="ic" style="color:var(--navy)"><svg><use href="#i-doc"/></svg></div><div class="tx"><b>Required documents</b><span>Photo ID, proof of address and your latest payslip are required. Bank statements help us assess your application faster.</span></div>`;
    $('#docGrid').innerHTML = this.slots.map(s => this.card(s)).join('');
    $$('#docGrid .doc-zone').forEach(z => {
      const k = z.dataset.k, input = z.querySelector('input');
      z.addEventListener('click', () => input.click());
      input.addEventListener('change', () => { if (input.files.length) this.attach(k, [...input.files]); });
    });
  },
  card(s) {
    const files = S.docs[s.k], locked = files && this.usedByAi(s.k);
    const list = files ? files.map((f, i) => `<div class="filechip pv" style="max-width:none" title="Preview ${f.name}" onclick="Docs.preview('${s.k}', ${i})"><div class="fi">${(f.name.split('.').pop() || '').toUpperCase().slice(0, 4)}</div><div class="fn"><b>${f.name}</b><span>${locked ? 'Read by Agentforce Document AI' : 'Attached'}</span></div>${locked ? '<span class="pill aip"><svg class="sparkle" style="width:12px;height:12px"><use href="#i-spark-w"/></svg></span>' : ''}<span class="pv-btn">Preview</span></div>`).join('') : '';
    const pill = files ? '<span class="pill green">✓ Uploaded</span>' : `<span class="pill ${s.req ? 'amber' : 'grey'}">${s.req ? 'Required' : 'Optional'}</span>`;
    let body;
    if (locked) body = `${list}<div class="lockline"><svg><use href="#i-lock"/></svg><span>Used to fill in ${s.used}. To replace it, go back to <button class="linkbtn" style="font-size:12.5px" onclick="App.replace('${s.step}')">${s.stepName}</button>.</span></div>`;
    else if (files) body = `${list}<button class="linkbtn" style="font-size:13px;margin-top:6px" onclick="Docs.remove('${s.k}')">Remove</button>`;
    else body = `<div class="doc-zone" data-k="${s.k}"><input type="file" accept=".jpg,.jpeg,.png,.pdf" ${s.multi ? 'multiple' : ''}><svg><use href="#i-upload"/></svg><b>Drag and drop or <span style="color:var(--primary-600)">browse</span></b><small>${s.hint}</small></div><div class="err hide" id="derr-${s.k}"></div>`;
    return `<div class="doc ${locked ? 'locked' : s.req && !files ? 'req' : ''}"><div class="doc-h">${s.title}${pill}</div><div class="doc-b">${body}</div></div>`;
  },
  attach(k, files) {
    for (const f of files) if (f instanceof File) { const e = Upload.validate(f); if (e) { const el = $('#derr-' + k); el.textContent = e; el.classList.remove('hide'); return; } }
    if (files.some(f => /blur/i.test(f.name))) { const el = $('#derr-' + k); el.textContent = "We couldn't read this clearly. Please upload a clearer photo or scan."; el.classList.remove('hide'); return; }
    S.docs[k] = files.map(fileRec);
    this.render();
  },
  remove(k) { S.docs[k] = null; this.render(); },
  // Opens the attached file in a modal: PDFs in a frame, images as a picture.
  preview(k, i) {
    const f = (S.docs[k] || [])[i]; if (!f) return;
    const isPdf = /\.pdf$/i.test(f.name), url = f.url || CONFIG.sampleDocsFolder + f.name;
    $('#pvTitle').textContent = f.name; $('#pvOpen').href = url;
    $('#pvBody').innerHTML = isPdf ? `<iframe src="${url}#toolbar=0&view=FitH" title="${f.name}"></iframe>` : `<img src="${url}" alt="${f.name}" onerror="this.replaceWith(Object.assign(document.createElement('p'),{className:'pv-none',textContent:'Preview not available for this file.'}))">`;
    $('#pvModal').classList.remove('hide');
  },
  closePreview() { $('#pvModal').classList.add('hide'); $('#pvBody').innerHTML = ''; }
};