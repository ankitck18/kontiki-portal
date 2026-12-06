/* Kontiki portals · Shared demo store
 * The borrower portal (index.html) and the staff portal (staff.html) share this browser storage,
 * so an application a staff member submits shows up in the customer's portal once they activate it.
 * Salesforce equivalent: both portals read and write the same Application / Person Account records.
 */
'use strict';

// Applications already in the branch when the demo starts (shown on the staff dashboard).
// They use the first application numbers, so new applications continue after them.
const SEED_APPS = [
  { name: 'Mere Tuilau', purpose: 'Education', amount: 8000, term: 24, freq: 'Fortnightly', stage: 4, daysAgo: 21, access: 'Active', by: 'Sera Naivalu' },
  { name: 'Viliame Koroi', purpose: 'Home Extension / Renovation', amount: 25000, term: 48, freq: 'Monthly', stage: 3, daysAgo: 9, access: 'Active', by: 'Sera Naivalu' },
  { name: 'Ana Seru', purpose: 'Medical Assistance', amount: 5000, term: 12, freq: 'Fortnightly', stage: 2, daysAgo: 4, access: 'Invited', by: 'Ratu Peni' },
  { name: 'Salote Vunibola', purpose: 'Wedding', amount: 12000, term: 36, freq: 'Weekly', stage: 1, daysAgo: 1, access: 'Invited', by: 'Sera Naivalu' }
];

const Store = {
  KEY: 'kfl_portal_demo_v1',
  load() { try { return JSON.parse(localStorage.getItem(this.KEY)) || {}; } catch (e) { return {}; } },
  save(d) { try { localStorage.setItem(this.KEY, JSON.stringify(d)); } catch (e) { /* storage blocked: demo still works within the page */ } },
  appNo(n) { return 'APP-' + String(CONFIG.appNoStart + n).padStart(CONFIG.appNoDigits, '0'); },

  // One numbering sequence for both portals.
  nextAppNo() {
    const d = this.load(), n = Math.max(d.appSeq || 0, SEED_APPS.length);
    d.appSeq = n + 1; this.save(d);
    return this.appNo(n);
  },
  seedApps() {
    return SEED_APPS.map((s, i) => ({ ...s, no: this.appNo(i), submitted: addDays(TODAY, -s.daysAgo).toISOString(), customer: { name: s.name }, seed: true }));
  },
  staffApps() { return this.load().staffApps || []; },
  find(no) { return this.staffApps().find(a => a.no === no); },
  addStaffApp(a) { const d = this.load(); (d.staffApps = d.staffApps || []).unshift(a); this.save(d); },
  update(no, patch) {
    const d = this.load(), a = (d.staffApps || []).find(x => x.no === no);
    if (a) { Object.assign(a, patch); this.save(d); }
    return a;
  },
  reset() { try { localStorage.removeItem(this.KEY); } catch (e) { } },

  // Turns a stored application back into the shape the borrower dashboard uses.
  hydrate(a) { return { no: a.no, purpose: a.purpose, amount: a.amount, term: a.term, freq: a.freq, stage: a.stage, submitted: new Date(a.submitted), uploads: [], debts: a.debts || [], docs: a.docs || [] }; },

  // Customers who activated their portal access, as borrower-portal accounts (so they can log in later).
  accounts() {
    const out = {};
    this.staffApps().filter(a => a.access === 'Active' && a.customer?.password).forEach(a => {
      const c = a.customer, key = 'cust_' + c.mobile;
      out[key] = out[key] || { name: c.name, email: c.email, cc: c.cc, mobile: c.mobile, password: c.password, address: c.address || '', apps: [], loans: [] };
      out[key].apps.push(this.hydrate(a));
    });
    return out;
  }
};