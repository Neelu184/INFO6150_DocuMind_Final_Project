// Demo data: 3 users (one per role) + 3 sample documents with pre-filled AI results.
// Run:  npm run seed   (safe to run repeatedly – it resets the demo accounts/documents only)
require('dotenv').config();
process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/documind';
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('./models/User');
const Document = require('./models/Document');
const { UPLOAD_DIR } = require('./middleware/upload');

const USERS = [
  { name: 'Alex Admin', email: 'admin@documind.test', role: 'admin', department: 'IT' },
  { name: 'Maya Manager', email: 'manager@documind.test', role: 'manager', department: 'Finance' },
  { name: 'Eli Employee', email: 'employee@documind.test', role: 'employee', department: 'Operations' },
];
const PASSWORDS = { admin: 'Admin@12345', manager: 'Manager@12345', employee: 'Employee@12345' };

const SAMPLES = [
  {
    title: 'Invoice INV-2026-0412 – Northwind Supplies', category: 'invoice', status: 'draft', tags: ['invoice', 'supplies', 'q4'],
    summary: 'Invoice from Northwind Supplies to Boston Office Co. for office furniture and stationery totalling $4,860.00, due within 30 days of the invoice date. Payment can be made by bank transfer.',
    fields: [['Invoice number', 'INV-2026-0412'], ['Vendor', 'Northwind Supplies Ltd.'], ['Bill to', 'Boston Office Co.'], ['Invoice date', '2026-11-03'], ['Due date', '2026-12-03'], ['Total amount', '$4,860.00']],
    text: 'INVOICE\nInvoice number: INV-2026-0412\nVendor: Northwind Supplies Ltd., 22 Harbor Street\nBill to: Boston Office Co.\nInvoice date: 2026-11-03\nDue date: 2026-12-03 (Net 30)\n\nItems:\n10 x Ergonomic chairs @ $320.00 = $3,200.00\n8 x Standing desks mats @ $45.00 = $360.00\nStationery bundle = $1,300.00\n\nTotal amount due: $4,860.00\nPayment method: bank transfer. Late payments incur a 1.5% monthly fee.',
  },
  {
    title: 'Remote Work Policy 2026', category: 'policy', status: 'approved', tags: ['hr', 'remote', 'policy'],
    summary: 'Company policy allowing employees to work remotely up to three days per week with manager approval. Sets expectations for availability, security of company data and equipment reimbursement.',
    fields: [['Policy owner', 'Human Resources'], ['Effective date', '2026-01-01'], ['Remote days allowed', 'Up to 3 per week'], ['Equipment stipend', '$500 per year'], ['Core hours', '10:00-15:00 local time']],
    text: 'REMOTE WORK POLICY 2026\nOwner: Human Resources. Effective 2026-01-01.\n\n1. Eligibility: Employees may work remotely up to three days per week with manager approval.\n2. Availability: Employees must be reachable during core hours 10:00-15:00 local time.\n3. Security: Company data must only be accessed over the corporate VPN on encrypted devices.\n4. Equipment: A stipend of $500 per year is available for home-office equipment. Receipts are required.\n5. Exceptions: Any exception to this policy needs written HR approval.',
  },
  {
    title: 'Software Services Agreement – Acme Cloud', category: 'contract', status: 'in_review', tags: ['contract', 'saas', 'renewal'],
    summary: 'Twelve-month software services agreement between Boston Office Co. and Acme Cloud Inc. at $2,400 per month. Auto-renews unless cancelled 60 days before the end date; either party may terminate for breach with 30 days notice.',
    fields: [['Parties', 'Boston Office Co. and Acme Cloud Inc.'], ['Start date', '2026-09-01'], ['End date', '2027-08-31'], ['Monthly fee', '$2,400'], ['Renewal', 'Auto-renews; cancel 60 days before end date'], ['Termination for breach', '30 days written notice']],
    text: 'SOFTWARE SERVICES AGREEMENT\nThis agreement is made between Boston Office Co. ("Customer") and Acme Cloud Inc. ("Provider").\n\nTerm: 12 months starting 2026-09-01 and ending 2027-08-31.\nFees: Customer shall pay $2,400 per month, invoiced monthly in advance.\nRenewal: This agreement renews automatically for successive 12-month terms unless either party gives written notice at least 60 days before the end date.\nTermination: Either party may terminate for material breach with 30 days written notice if the breach is not cured.\nLiability: Provider\'s liability is limited to fees paid in the preceding 12 months.',
  },
];

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const emails = USERS.map((u) => u.email);
  const old = await User.find({ email: { $in: emails } });
  const oldDocs = await Document.find({ owner: { $in: old.map((u) => u._id) } });
  await Promise.all(oldDocs.map((d) => fs.unlink(path.join(UPLOAD_DIR, d.storedName)).catch(() => {})));
  await Document.deleteMany({ owner: { $in: old.map((u) => u._id) } });
  await User.deleteMany({ email: { $in: emails } });

  const created = {};
  for (const u of USERS) created[u.role] = await User.create({ ...u, password: PASSWORDS[u.role], lastLoginAt: new Date() });

  for (const [i, s] of SAMPLES.entries()) {
    const storedName = `${crypto.randomUUID()}.txt`;
    await fs.writeFile(path.join(UPLOAD_DIR, storedName), s.text);
    await Document.create({
      title: s.title, originalName: `${s.title.replace(/[^\w]+/g, '_')}.txt`, storedName, mimeType: 'text/plain', size: Buffer.byteLength(s.text),
      owner: created.employee._id, category: s.category, tags: s.tags, summary: s.summary,
      extractedFields: s.fields.map(([key, value]) => ({ key, value })), fieldsVerified: i === 1, text: s.text, wordCount: s.text.split(/\s+/).length, aiStatus: 'done', status: s.status,
      submittedAt: s.status !== 'draft' ? new Date() : undefined,
      reviewer: s.status === 'approved' ? created.manager._id : undefined, reviewedAt: s.status === 'approved' ? new Date() : undefined, reviewNote: s.status === 'approved' ? 'Looks good – approved.' : undefined,
    });
  }
  console.log('✔ Seeded demo data. Sign in with:');
  USERS.forEach((u) => console.log(`   ${u.role.padEnd(9)} ${u.email}  /  ${PASSWORDS[u.role]}`));
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
