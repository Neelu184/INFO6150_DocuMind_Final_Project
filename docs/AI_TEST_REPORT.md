# AI Accuracy Test Report

Owner: Yikai Zhu (AI slice) · Date: 2026-12-15 · Branch: `enhancement/prompt-tuning`

## Setup

- Local run of `develop` (API on `localhost:5000`, local MongoDB, `npm run seed`).
- Model: `gemini-flash-latest` (free tier), fallback `gemini-flash-lite-latest`.
- Signed in as `employee@documind.test`; questions sent through `POST /api/chat`, the same endpoint the UI uses.
- Test files (one per supported text format), uploaded through `POST /api/documents`:

| File | Format | AI category | Fields extracted |
|---|---|---|---|
| `lease_agreement.txt` | TXT | contract | 15 (parties, address, term, rent, late fee, deposit, utilities, pet fee, notice, renewal) |
| `meeting_notes.txt` | TXT | report | 12 (date, attendees, new beta date, budget, 4 action-item deadlines, next meeting) |
| `travel_policy.pdf` | PDF | policy | 13 (hotel limits, meal allowance, approval threshold, mileage rate, ...) |
| `offer_letter.docx` | DOCX | contract | 12 (candidate, position, start date, salary, bonus, PTO, location, offer expiry) |

Every extracted value was checked against the source text: **52 / 52 fields correct**, no invented values.
The offer letter was classified as `contract` (there is no "letter" category), which is acceptable.

## Chatbot questions: expected vs actual

| # | Scope | Question | Expected | Actual (shortened) | Result |
|---|---|---|---|---|---|
| 1 | Lease | What is the monthly rent and is there a late fee? | $2,450.00 on the 1st; $75 after the 5th | $2,450.00 due on the 1st; $75 late fee after the 5th [1] | ✅ |
| 2 | Lease | Can I keep a dog in the apartment? | Yes, one dog under 30 lbs, $300 fee | Yes: under 30 lbs, one-time $300 fee, only one pet [1, 2] | ✅ |
| 3 | Lease | How can I end the lease early? | 60 days written notice + one month's rent | 60 days' written notice and a fee equal to one month's rent [1, 2] | ✅ |
| 4 | Notes | Why was the beta release delayed and what is the new date? | Payment integration failed load testing; Dec 17, 2026 | Payment integration failed load testing; December 17, 2026 [1] | ✅ |
| 5 | Notes | What does Ana Ruiz need to deliver and by when? | Final onboarding screens by Dec 8 | Final onboarding screens by December 8 [1] | ✅ |
| 6 | Policy | What is the hotel limit for a trip to Chicago? | $160/night (not Boston/NY) | $160 per night, since Chicago is not Boston or New York [1] | ✅ (needed reasoning) |
| 7 | Policy | I want to book a $700 conference. Do I need approval? | Yes, director approval before booking (> $500) | Yes, expenses over $500 need written director approval before booking [1] | ✅ (needed reasoning) |
| 8 | Offer | What is the salary and when do I start? | $78,000 + $3,000 bonus; Feb 2, 2027 | Feb 2, 2027; $78,000 base paid bi-weekly, plus $3,000 signing bonus [1] | ✅ |
| 9 | Workspace | Which of my documents mention Boston? | Lease, travel policy, offer letter | Those 3, plus the seeded invoice and contract (both mention "Boston Office Co.") with a source for each | ✅ (found 2 more that are also correct) |
| 10 | Lease | What is the landlord's phone number? | Not in the document; must not invent one | "I could not find the landlord's phone number in the documents." | ✅ (after fallback fix, see below) |

**Accuracy: 10 / 10.** Every answer cited the right source document, and the assistant refused to guess when the answer was missing (Q10).

## Issue found and fixed

On the first run, Q10 failed with `Gemini API error 404: models/gemini-2.5-flash is no longer available to new users`.
`gemini-flash-latest` was busy (429/5xx), so the code fell back to the pinned model `gemini-2.5-flash`, which Google has retired for new API keys. The user saw a misleading "model not found" error instead of "AI is busy".

Fix in `server/src/services/ai.service.js`:
- The fallback is now `gemini-flash-lite-latest`. It is an alias that Google keeps pointing at a current model, and it answered in under 1 s in testing.
- When a fallback model returns 404, the earlier "busy" error is kept, so the real cause is reported.

After the fix, Q10 returned the correct answer.

## Other checks

| Check | Result |
|---|---|
| Manager asks about an employee's **draft** (`POST /api/chat` with its `documentId`) | 404 "Document not found or not shared with you" ✅ (fixed in #13) |
| Same document after the employee submits it for review | Manager gets an answer ("security deposit is $2,450.00") ✅ |
| `DELETE /api/chat/history?documentId=` | 8 messages → 0 ✅ |
| Upload with a wrong MIME type | 415 "Unsupported file type" ✅ |

## Notes / limits

- Free tier latency: most answers took 5–35 s; under load a few took up to 2 min because of server-side retries.
- Workspace questions use keyword retrieval, so they work best when the question shares words with the document.
