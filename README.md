# Kontiki Borrower Portal (demo)

A clickable demo of a Kontiki Finance borrower portal: loan calculator, sign-up with Viber/SMS verification, document upload with auto-fill, the full application, and a borrower dashboard. Plain HTML, CSS and JavaScript, so it runs on GitHub Pages or straight from the folder.

Document reading, OTPs and Salesforce data are mocked for the demo.

## Folder structure

```
index.html                 All screens (single page)
css/
  base.css                 Colours, type, header, forms, buttons, pills, modal
  footer.css               Site footer
  apply.css                Calculator and application flow
  login.css                Log in
  dashboard.css            Borrower dashboard
js/
  config.js                Settings you'll want to change (rate, file limits, PDFs, app numbers)
  utils.js                 Shared helpers (dates, money, download, toast)
  mock-data.js             Sample data: Rachel's documents, Joeli's account and loans
  state.js                 What the user has done so far
  calculator.js            Loan calculator and repayment schedule
  form-fields.js           AI-filled fields, "Edited" tags, ID expiry check
  income-rows.js           Income, deduction and expense rows
  existing-loans.js        Existing loans (optional step)
  uploads.js               File upload and validation
  document-ai.js           Mock document reading and auto-fill
  timeline.js              Application progress timeline
  documents-step.js        Documents step of the application
  review.js                Review step
  dashboard.js             Dashboard: overview, applications, loans, documents, e-signature
  login.js                 Log in: email or mobile, password, one-time code
  navigation.js            Screen changes and the sign-up flow
  main.js                  Start-up
assets/
  img/viber.png
  demo-documents/          Rachel Davis sample documents (used by "try a sample document")
  documents/               PDFs downloaded from the dashboard. Replace with your own.
.github/workflows/pages.yml  Deploys to GitHub Pages on every push to main
```

## Your own PDFs

Drop your files into `assets/documents/` with these exact names and they'll be picked up:

| File | Downloaded from |
|---|---|
| `loan-statement.pdf` | Loans → Download PDF |
| `loan-offer.pdf` | Documents → application folder |
| `loan-agreement.pdf` | Documents → application and loan folders |
| `hire-purchase-agreement.pdf` | Documents → hire purchase loan folder |
| `disclosure-statement.pdf` | Documents → application and loan folders |
| `direct-debit-authority.pdf` | Documents → application and loan folders |
| `insurance-certificate.pdf` | Documents → loan folders |

The files in there now are placeholders. To use different names, change `CONFIG.documents` in `js/config.js`.

## Demo personas

| | Rachel Davis (new customer) | Joeli Ratu (existing customer) |
|---|---|---|
| How | Apply now → verify mobile → apply → set password | Log in |
| Log in with | Her mobile or email + any password | Any email or mobile + any password |
| Dashboard | 1 application under review, no loans | No applications, 2 loans (one overdue) |

Any email/mobile and any password log in. If it matches an account created in the same session (Rachel), that account opens; anything else opens Joeli's. Any 6-digit code works for verification.

## Demo tips

- "Try a sample document" uses the files in `assets/demo-documents/`.
- File names decide the document type: `tin`, `licen`/`dl`, `passport`, `voter` for the ID; `utility`/`bill`, `bank`/`statement` for proof of address.
- Put `blur` in a file name to show the unreadable-document error.
- The **Demo ▸** button (bottom left) jumps to any screen. Turn it off with `showDemoBar: false` in `js/config.js`.

## Publish on GitHub Pages

1. Push this folder to a GitHub repository (the `main` branch).
2. In the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` publishes the site on every push. The address is shown in the workflow run and in Settings → Pages.

Prefer no workflow? Set Source to **Deploy from a branch**, choose `main` and `/ (root)`, and delete the `.github` folder.

## How this maps to Salesforce

- **Site:** Experience Cloud (LWR). Each screen becomes an LWC.
- **Sign-up with mobile only:** Configurable Self-Reg page with SMS verification; the Apex handler creates the Contact/Person Account and user. Viber needs a custom integration.
- **Log in with email or mobile:** Login Discovery, then password, then identity verification by email/SMS.
- **Document reading:** Agentforce / Document AI extracts fields into the application.
- **Dashboard documents:** Files linked to the Application and Loan Account records, grouped by document type in a custom LWC. Signed documents from the e-signature tool are attached back to the record.
- **Loans:** CL Loan accounts (`LAI-` numbers).

## Staff portal (`staff.html`)

Branch staff submit applications on behalf of a customer. Same application flow as the borrower portal; what changes:

1. Staff log in (any email + password, then Salesforce Authenticator or email code).
2. Dashboard: branch applications, stage breakdown, who still needs to activate portal access.
3. New application starts with **Customer details**: name, email, mobile. The code sent to the customer (Viber/SMS) verifies the mobile and records consent.
4. Loan details → upload/manual → About the customer → … → Review → Submit.
5. After submit: **Create portal user and send invite**. "Open … invite (demo)" opens `index.html?invite=APP-…`, where the customer sets their own password and lands on their dashboard with the same application. The staff dashboard then shows the customer as **Active**.

Both portals share browser storage (`js/store.js`), so application numbers run in one sequence. Four sample branch applications use APP-00000001 to 00000004, so new ones start at 00000005. Use **Reset demo data** in the demo bar to start again.

Salesforce mapping: internal users on an Experience Cloud site (or a Lightning app); "Create portal user" is a Flow/Apex (`Site.createExternalUser`) and the Experience Cloud welcome email/SMS carries the set-password link.