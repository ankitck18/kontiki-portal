/* Kontiki Borrower Portal · Configuration */
'use strict';

/* How the demo works
 * Document reading is mocked. The sample data below is taken from the Rachel Davis demo documents
 * (TIN card, driver's licence, Water Authority bill, Government of Fiji payslip).
 * The document type is picked from the file name:
 *   ID slot:       "tin" → TIN card (default), "licen"/"dl" → driver's licence, "passport", "voter"
 *   Address slot:  "licen"/"dl" → driver's licence (default), "utility"/"bill"/"water" → utility bill, "bank"/"statement" → bank statement
 * Demo knob: put "blur" in a file name to show the unreadable-document error.
 */

const CONFIG = {
  indicativeRate: 29,          // % p.a., reducing balance
  // Day count, same as CL Loan: 'ACT/ACT' (default), 'ACT/365', 'ACT/360', '30/360'.
  // ACT/ACT: days ÷ 365 or 366 by year; a period crossing a year end is split at the end of the start month.
  dayCount: 'ACT/ACT',
  repaymentRounding: 'NEAREST', // 'NEAREST' matches the CL Loan screen ($1,005.66); 'UP' rounds the repayment up to the next cent.
  maxFileMB: 2,                // FLMS-105 / FLMS-106
  allowedExt: ['jpg', 'jpeg', 'png', 'pdf'],
  scanStepMs: 1500,
  appNoStart: 1,               // first application number → APP-00000001
  appNoDigits: 8,
  // Files downloaded from the dashboard. Replace the PDFs in assets/documents/ with your own (keep the same names).
  documents: {
    loanStatement: '',  // empty = statement is generated from the loan in the KFL statement format
    loanOffer: 'assets/documents/loan-offer.pdf',
    loanAgreement: 'assets/documents/loan-agreement.pdf',
    hirePurchaseAgreement: 'assets/documents/hire-purchase-agreement.pdf',
    disclosureStatement: 'assets/documents/disclosure-statement.pdf',
    directDebitAuthority: 'assets/documents/direct-debit-authority.pdf',
    insuranceCertificate: 'assets/documents/insurance-certificate.pdf'
  },
  sampleDocsFolder: 'assets/demo-documents/',  // "try a sample document" files (Rachel Davis)
  logoUrl: 'https://www.kontikifinance.com/wp-content/uploads/2023/08/Color-1.jpg',  // or 'assets/img/logo.png'
  showDemoBar: true            // presenter shortcuts (bottom left). Set to false for a clean demo.
};