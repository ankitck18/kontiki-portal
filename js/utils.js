/* Kontiki Borrower Portal · Shared helpers */
'use strict';

const TODAY = new Date();
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
// Same day-of-month n months later, clamped to month end (Excel EDATE).
const addMonths = (d, n) => { const y = d.getFullYear(), m = d.getMonth() + n, last = new Date(y, m + 1, 0).getDate(); return new Date(y, m, Math.min(d.getDate(), last)); };
const fmtDate = s => s ? new Date((typeof s === 'string' ? s : iso(s)) + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Number(n || 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const SPARK = '<svg class="sparkle"><use href="#i-spark"/></svg>';
function parseAmount(v) { const n = parseFloat(String(v).replace(/[^0-9.]/g, '')); return isNaN(n) ? 0 : Math.round(n * 100) / 100; }
function fmtAmount(n) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }


function downloadFile(url, name) {
  if (!url) { toast('This document isn\'t available yet.', true); return; }
  const a = document.createElement('a'); a.href = url; a.download = name || ''; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
}
function toast(msg, warn) {
  $('.toast')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="toast"${warn ? ' style="background:#9a3412"' : ''}>${warn ? '' : '<svg><use href="#i-check"/></svg>'}${msg}</div>`);
  setTimeout(() => $('.toast')?.remove(), 3600);
}