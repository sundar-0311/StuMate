# StuMate

Free tools for students, on one website. No account, no API key, and files stay on your computer.

| Tool | What it does | Status |
|---|---|---|
| [Syllabus Tracker](syllabus-tracker/README.md) | Turns a syllabus into a checklist, finds each topic in textbooks and YouTube lectures, counts past exam questions, and makes a study plan | Working |
| [Report Fixer](report-fixer/README.md) | Gives a Word report the same format as a sample report | Working |
| [Form Filler](form-filler/README.md) | See its README | Planned |

## Run it
You need Node.js. There is nothing to install.
```
npm start
```
Open http://localhost:8000 and choose a tool. For YouTube links in Syllabus Tracker, also install the [Chrome extension](syllabus-tracker/README.md#install-the-extension-for-testing).

## Folders
```
website/            the site; publish only this folder
  index.html        the page where you choose a tool
  shared/           top bar, colours, fonts: used by every page
  syllabus/         Syllabus Tracker
  report/           Report Fixer
syllabus-tracker/   its Chrome extension, tests and notes
report-fixer/       its tests and notes
form-filler/        plan only
serve.mjs           the small local server behind `npm start`
```

## Tests
```
npm test            checks both tools (Report Fixer needs Chrome)
npm run accuracy    measures how well topics are found
```

## Add another tool
1. Make a folder in `website/` with its own `index.html`, and copy the top bar from another page.
2. Add its link to the top bar of every page, and a section to `website/index.html`.
