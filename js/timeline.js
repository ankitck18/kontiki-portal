/* Kontiki Borrower Portal · Application progress timeline */
'use strict';

const Timeline = {
  steps() {
    return [
      { t: 'Application submitted', d: S.submitted ? 'Today, ' + S.submitted.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '', st: 'ok' },
      { t: 'Review by our lending team', d: 'A Kontiki officer is checking your details and documents. Usually 1 to 2 working days.', st: 'now' },
      { t: 'Approval', d: 'We\'ll confirm your interest rate, repayments and loan term in your offer.', st: '' },
      { t: 'Document signature', d: 'Review and sign your loan documents online.', st: '' },
      { t: 'Disbursement', d: 'We pay the money into your bank account.', st: '' }
    ];
  },
  vertical() { return this.steps().map(x => `<div class="tl ${x.st}"><i>${x.st === 'ok' ? '✓' : ''}</i><div><b>${x.t}</b><span>${x.d}</span></div></div>`).join(''); },
  // Horizontal tracker used on the dashboard. stage: 0 Submitted … 4 Disbursement
  tracker(stage) {
    return `<div class="tracker">${STAGES.map((t, i) => `<div class="tk ${i < stage ? 'ok' : i === stage ? 'now' : ''}"><i>${i < stage ? '✓' : i + 1}</i>${t}<span>${i < stage ? 'Done' : i === stage ? 'In progress' : ''}</span></div>`).join('')}</div>`;
  }
};
