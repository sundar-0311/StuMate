# Placement Form Filler (Chrome extension)

**Build order: 2 of 3.**

## Idea
Students type the same name, register number, CGPA and resume link into dozens of Google Forms. Save the details once, fill each form for review, and keep track of deadlines and where you applied.

**For:** students in campus placements.

## First version does
1. Save your profile (name, register number, email, phone, department, CGPA, 10th and 12th marks, backlogs, resume link).
2. On a Google Form, press **Fill**. Matched fields are filled and highlighted.
3. Unmatched questions stay empty. Answer one once, choose "remember", and it is reused.
4. Save company name and deadline, with a reminder.
5. List of applications: applied / not applied.

**Never:** submit the form for you, or overwrite something you already typed.

**Not in the first version:** accounts, sync, other form sites, file uploads, AI-written answers.

## Tools
| Job | Tool |
|---|---|
| Extension | Chrome Manifest V3, plain JavaScript |
| Fill fields | Content script on `docs.google.com/forms/*` |
| Storage | `chrome.storage.local` (stays on the device) |
| Reminders | `chrome.alarms` + `chrome.notifications` |
| Match questions | List of alternative names, e.g. "Reg No", "Roll Number", "Register Number" |

No server, no AI, no running cost.

### Approaches considered
| Approach | Good | Bad |
|---|---|---|
| **Alternative-name list (chosen)** | Free, private, predictable | Misses unusual wording until you teach it |
| AI matches questions | Handles any wording | Cost, and personal details or questions leave the device |
| Pre-filled form links | Official Google feature | Needs a new link built for every form |

## Plan
| Step | Build | Done when |
|---|---|---|
| 1 | Collect 10 real placement forms' questions | You have the list of wordings |
| 2 | Profile page | Details survive a browser restart |
| 3 | Fill text fields | Correct on a copy of those 10 forms |
| 4 | Radio buttons, checkboxes, dropdowns, dates | Same |
| 5 | Deadlines and application list | A reminder fires |
| 6 | 5 classmates use it, then Chrome Web Store | No wrong value in any field |

Keep one test that runs the matcher against all collected wordings. A wrong value is worse than an empty field, watch especially "10th %" vs "12th %" vs "CGPA".

## Risks
- **Google changes the form page** and filling stops. Keep selectors in one file.
- **Resume upload questions** cannot be filled by an extension. Only links.
- **Personal data.** Say plainly in the store listing that nothing leaves the device.
- **Competitors** exist: [ResumeTex](https://chromewebstore.google.com/detail/resumetex-google-form-aut/ljhlckkpcpghpiejegbdcbibanlpcnpp), [ApplyBuddy](https://chromewebstore.google.com/detail/aoekgbnlibdpgjlcdfcfkkaeoclkdibd). Your edge: free, no account, built around placements.
