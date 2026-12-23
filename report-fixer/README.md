# Project Report Fixer (website)

Part of [StuMate](../README.md). The page is in `../website/report/`. First version built.

## Idea
Upload a **sample** report that already has the right format, then your own messy report. You get back a copy of your report in the sample's format. Because the sample sets the rules, it works for any college.

**For:** final-year students.

**Main promise to keep:** never change the wording, and never lose a table, image or equation. The fixed file is compared with the original before it is downloaded. If anything is missing, there is no download.

## Run it
```
npm start
```
Run it in the main folder, then open http://localhost:8000 in Chrome and choose **Fix a project report**. Nothing needs installing except Node.js. Files stay on the computer; nothing is uploaded.

## What it does
1. Learns from the sample: page size, margins, page borders, page numbers, and the font, size, alignment, spacing and indent of each part (chapter titles, 3 heading levels, normal text, lists, captions, tables, references).
2. Finds the same parts in your report, even when headings are only bold text.
3. Shows what will change, and lets you correct wrong guesses.
4. Downloads the fixed `.docx`, with a list of changes and things to check yourself.

It also starts chapters on a new page if the sample does, numbers the first pages i, ii, iii and the chapters 1, 2, 3 if the sample does, and makes tables fit the new margins.

**Left as it is:** the cover page, code, text boxes, heading numbers you typed, and fonts such as Bamini or Symbol, where another font would change the letters.

**Not in this version:** PDF or old `.doc` files, making the contents page, adding heading numbers, making cover pages, copying the sample's header text, AI rewriting.

## Files
| File | What it does |
|---|---|
| `website/report/index.html`, `css/` | The page and its look |
| `website/report/js/app.js` | Runs the page |
| `website/report/js/zip.js` | Opens and saves the zip inside a `.docx` |
| `website/report/js/word.js` | Reads a Word file and works out how text really looks |
| `website/report/js/report.js` | Finds headings, captions and other parts, and learns the sample's format. **Fix wrong guesses here** |
| `website/report/js/fix.js` | Applies the format, and checks that nothing is lost |
| `tests/checks.js`, `tests/run.mjs` | Automatic checks. They need Chrome. Run `npm test` |
| `tests/make-files.py` | Makes the test reports with Microsoft Word |

## Plan
| Step | Build | Done when |
|---|---|---|
| 1 | Learn the format from a sample and apply it | **Built.** Tested with 3 made-up reports, opened in Word |
| 2 | **Try 5 real messy reports,** with permission | Every page looks right, and nothing is lost |
| 3 | Make the contents page and lists of figures and tables | Correct after "Update field" in Word |
| 4 | Reference check: [5] in the text but not in the list, and the reverse | Finds all planted mistakes |
| 5 | A classmate uses it without help | They submit the result |

## Risks
- **Headings typed by hand** can be guessed wrong. The student can correct them before fixing.
- **A badly formatted sample** gives a badly formatted report. The usual format of each part is used, so a few mistakes in the sample do not matter.
- **Page count changes,** so a contents page typed by hand will be wrong.
- **Seasonal use.** Most students need it once or twice a year.
