# Project Report Fixer (website)

**Build order: 3 of 3.** If your college's report deadline is close, consider building this earlier.

## Idea
Upload a messy Word file and get it back in your college's exact format. Free tools already make cover, certificate, abstract and index pages, so this one fixes the **whole report**.

**For:** final-year students, starting with your own college only.

## First version does
1. Upload a `.docx`.
2. Fix page size, margins, fonts, line spacing, heading levels and numbering, captions, page numbers, and table of contents.
3. Download the fixed `.docx` and a list of what changed and what needs a manual check.

**Never:** change the wording, or drop a table, image or equation.

**Not in the first version:** other colleges, accounts, PDF input, AI rewriting, building cover pages.

## College format (fill this in first)
Get the official document and copy the values here.

| Rule | Value |
|---|---|
| Paper size, margins | |
| Body font, size, line spacing | |
| Chapter and section heading styles | |
| Figure and table captions | |
| Page numbering (preliminary pages, chapters) | |
| Reference style | |

## Tools
| Job | Tool |
|---|---|
| Edit the Word file | Python + `python-docx` |
| Server and upload page | FastAPI + one HTML page |
| Tests | `pytest` |
| Hosting | Any host that runs Python (check current free plans) |

### Approaches considered
| Approach | Good | Bad |
|---|---|---|
| **Edit the Word file in place (chosen)** | Keeps tables, images and equations; student can still edit | Messy manual formatting takes many rules |
| Extract content and rebuild (Pandoc + template) | Very consistent output | Can lose complex content |
| Convert to Typst (your friend's idea) | Clean PDF | Conversion can lose content, and students usually need an editable Word file |

## Plan
| Step | Build | Done when |
|---|---|---|
| 1 | Collect the format rules and 5 real messy reports (with permission) | Table above is filled |
| 2 | Script: margins, fonts, spacing | Test passes on all 5 |
| 3 | Detect headings typed as bold text; numbering and captions | Wrong guesses are listed for the student |
| 4 | Page numbers and table of contents | Correct after updating fields in Word |
| 5 | Check that text, table and image counts match before and after | No loss in any of the 5 |
| 6 | Upload page | A classmate fixes a report without your help |

## Risks
- **Headings typed by hand** are hard to detect. Let the student confirm them.
- **`python-docx` cannot calculate page numbers**, so the table of contents needs "Update field" in Word.
- **Uploaded files:** accept only `.docx`, limit file size and unzipped size, and delete after download.
- **Seasonal use.** Most students need it once or twice a year.
