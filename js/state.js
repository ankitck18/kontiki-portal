/* Kontiki Borrower Portal · Application state */
'use strict';

const S = {
  screen: 'home',
  loan: { purpose: '', amount: 10000, term: 36, freq: 'Fortnightly' },
  contact: { cc: '679', mobile: '', channel: 'Viber', verified: false },
  path: 'upload',
  ai: { id: false, addr: false, pay: false },
  docs: { id: null, addr: null, pay: null, bank: null, photo: null, extra: null, dash: [] },
  idKind: 'tin', addrKind: 'dl',
  src: {},
  appNo: '', submitted: null,
  apps: [], curApp: 0,
  appSeq: 0,            // application numbers count up from CONFIG.appNoStart
  loggedIn: false, pwdSet: false,
  user: null            // the signed-in account (see ACCOUNTS in mock-data.js)
};
