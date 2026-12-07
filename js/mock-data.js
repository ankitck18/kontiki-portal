/* Kontiki Borrower Portal · Mock Document AI results (Rachel Davis demo documents) */
'use strict';

const ADDRESS = { street: '23 Rakua Street, Nailuva', city: 'Suva', province: 'REWA', district: 'Suva', country: 'Fiji' };
const DOCS = {
  id: {
    tin:      { label: 'TIN card', idType: 'TIN Card', name: 'RACHEL DAVIS', idNumber: '04-09666-0-5', idIssue: '', idExpiry: '2030-09-28', idAuthority: 'Fiji Revenue and Customs Service' },
    dl:       { label: "driver's licence", idType: "Driver's Licence", name: 'RACHEL DAVIS', idNumber: '923679', idIssue: '', idExpiry: '2030-09-28', idAuthority: 'Land Transport Authority', dob: '1992-05-07', address: true },
    passport: { label: 'passport', idType: 'Passport', name: 'RACHEL DAVIS', idNumber: 'FJ0927714', idIssue: '2021-05-10', idExpiry: '2031-05-09', idAuthority: 'Fiji Immigration Department', dob: '1992-05-07', gender: 'Female' },
    voter:    { label: 'voter ID', idType: 'Voter ID', name: 'RACHEL DAVIS', idNumber: 'VR-0458812', idIssue: '2022-02-14', idExpiry: '', idAuthority: 'Fijian Elections Office', dob: '1992-05-07', country: 'Fiji' }
  },
  addr: {
    dl:   { label: "driver's licence", docType: "Driver's Licence", dob: '1992-05-07' },
    bill: { label: 'water bill', docType: 'Utility bill (Water Authority of Fiji)' },
    bank: { label: 'bank statement', docType: 'Bank statement (BSP)' }
  }
};
const PAY = {
  nameOnDoc: 'Rachel Davis', employer: 'Government of Fiji', occupation: 'Civil Servant', jobTitle: 'Marketing Executive', department: 'Marketing',
  employeeId: '123302', startDate: '2018-06-23', period: 'Oct 2025', cycle: 'Monthly', perYear: 12, gross: 1025.00, net: 1000.00,
  deductions: [{ type: 'FNPF', freq: 'Monthly', amount: 25.00 }]
};

/* ------------------------------------------------------------------ */
/* Existing customer (logs in) — Joeli Ravula with two active loans    */
/* ------------------------------------------------------------------ */
const EXISTING_LOANS = [
  // Matches Joeli's real Kontiki statement (assets/documents/loan-statement.pdf). The balance is taken from the
  // statement as-is rather than simulated, so the dashboard and the PDF show the same numbers.
  { account: '103969192', product: 'Personal Loan', opened: '2025-11-28', original: 75000.00, rate: 20.00, arrearsRate: 20.00, freq: 'Weekly', days: 7, repayment: 382.57, missed: 0, term: 84, lpi: 0, comprehensive: 0,
    fixed: { balance: 121417.87, arrears: 0 }, statementUrl: 'assets/documents/loan-statement.pdf',
    agreements: ['Loan Agreement', 'Disclosure Statement', 'Direct Debit Authority', 'Loan Protection Insurance Certificate'] },
  { account: 'LAI-00039120', product: 'Personal Hire Purchase', opened: '2024-08-02', original: 15000.00, rate: 21.50, arrearsRate: 26.50, freq: 'Monthly', repayment: 568.75, missed: 1, term: 36, lpi: 0, comprehensive: 1150.00,
    agreements: ['Hire Purchase Agreement', 'Disclosure Statement', 'Direct Debit Authority', 'Vehicle Insurance Certificate'] }
];

// Demo accounts. Rachel's account is added when she sets her password at the end of her application.
const ACCOUNTS = {
  joeli: {
    name: 'Joeli Ravula', email: 'joeli.ravula@example.com', cc: '679', mobile: '7774567', password: 'Kontiki@2026',
    address: '23 Rakua Street, Nailuva, Suva, Lomaiviti, Gau', apps: [], loans: EXISTING_LOANS
  }
};