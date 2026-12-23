# Syllabus Tracker (website + Chrome extension)

Part of [StuMate](../README.md). The page is in `../website/syllabus/`.

## Idea
Upload your syllabus once. Then find where each topic is taught:
- **YouTube lectures:** timestamps for each topic in the video.
- **Textbook PDFs:** page numbers for each topic.
- **Missing topics:** a YouTube search for each topic you have not found yet.

**For:** students preparing for exams from YouTube lectures and textbooks.

**Main promise to keep:** never tell a student to skip something they needed. "Not found" means the words were not found, so always say "not found, check this".

## Status (2026-12-23)
- **Done:** website, test bench, and a first helper extension. Paste a YouTube link and it gets the transcript by itself.
- **Added:** past exam papers, a study plan, "What's next" and notes. Tested with made-up papers only, not real ones.
- **Not built:** a side panel or button on the YouTube page itself.
- **Waiting:** Gemini and YouTube API tests need keys. Your own syllabus and lectures are not tested yet.

### Open the website
It must run from a small local server; double-clicking `index.html` will not work.
```
npm start
```
Run it in the main folder, then open http://localhost:8000 and choose **Study for an exam**. Nothing needs installing except Node.js.

### Install the extension (for testing)
1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Press **Load unpacked** and choose the `extension` folder.
3. Reload http://localhost:8000. Now a YouTube link is enough.

It only works with the website at port 8000. When the site goes online, add its address to `matches` in `extension/manifest.json`. After changing extension files, press the reload arrow on `chrome://extensions`.

**Tested on 11 YouTube links:** 9 had a transcript and all 9 were read, usually in 10 to 20 seconds. One had no transcript and one was a made-up link; both gave a clear message. One long video failed on a second try because the page was slow, so the waiting time was raised.

**Caption language matters.** 4 of those 9 transcripts were not in English letters and found 0 topics. Tamil videos have English words written in Tamil letters ("கிராப்" for graph), and YouTube gave one English lecture garbled Hindi captions. English topic names cannot match these, so the website shows a warning.

### Folders
```
website/syllabus/     the page
  index.html
  css/style.css
  js/                 app.js, components.js, parse.js, matcher.js, plan.js
  vendor/             other people's code: pdfjs/, icons/
syllabus-tracker/
  extension/          the Chrome extension
  tests/              automatic checks
    accuracy/         measures how well topics are found
      data/           test lectures and textbook
```

### What is in each file
| File | What it does |
|---|---|
| `website/syllabus/index.html` | The page: subject bar, topic checklist, and panels to add books and videos |
| `website/shared/tokens.css` | Every colour, text size and spacing rule for the light and dark themes. Change the look here |
| `website/syllabus/css/style.css` | Styles for each part of the page, including phones and tablets |
| `website/syllabus/js/app.js` | Runs the page: reads PDFs, saves progress, shows results |
| `website/syllabus/js/components.js` | The reusable parts: topic row, status badge, progress and syllabus map, unit, resource, dialog, file drop |
| `website/syllabus/js/parse.js` | Reads syllabus text, YouTube links and copied transcripts |
| `website/syllabus/js/matcher.js` | Finds topics in a book or transcript |
| `website/syllabus/js/plan.js` | Counts how often a topic is asked, and decides what to study first and on which day |
| `website/syllabus/vendor/` | pdf.js, which reads PDFs, and the licence for Lucide icons |
| `extension/manifest.json` | Extension name, permissions, and which website it works with |
| `extension/bridge.js` | Passes messages between the website and the extension |
| `extension/background.js` | Opens the YouTube tab, gets the transcript, closes the tab |
| `extension/youtube.js` | Reads the transcript. Fix this file if YouTube changes its page |
| `extension/search.js` | Finds videos for a missing topic |
| `tests/*.test.mjs` | Automatic checks, run with `npm test` |
| `tests/accuracy/truth.mjs` | Test syllabus and the correct answers |
| `tests/accuracy/keyword.mjs` | Measures the keyword matcher, run with `npm run accuracy` |
| `tests/accuracy/gemini.mjs`, `youtube.mjs` | Try Gemini and the YouTube API, once you have keys |
| `tests/accuracy/score.mjs`, `sources.mjs` | Helpers: scoring and loading test data |
| `package.json` | The `npm` commands. The project has no packages to install |


## Is it feasible?
Yes. The free version without AI passed its first test (results below).

| Part | Feasible? | Why |
|---|---|---|
| Syllabus PDF to topic list | Yes | Formats vary, so the student corrects the list |
| Textbook pages | **Yes, easiest part** | Textbooks usually use the same terms as the syllabus. Scanned books have no text and will not work |
| YouTube timestamps | Yes, **only with the extension** | Websites cannot read another site's page, and YouTube is [reported](https://github.com/jdepoix/youtube-transcript-api) to block most cloud servers that request transcripts |
| Videos for missing topics | Yes, direct links with the extension | YouTube's search API [allows about 100 searches a day by default](https://developers.google.com/youtube/v3/determine_quota_cost), shared by all users. A link has no such limit |

**Biggest unknown:** whether it still works on your own lectures, especially with auto-captions or mixed languages.

## Is it useful?
Probably, but not proven yet.
- **For:** one place shows what is covered and what is left, across videos and books. A quick search found no tool that does this from a syllabus.
- **Against:** NotebookLM accepts PDFs and YouTube links and can answer "where is this topic?" with sources. Your edge is a fixed checklist, progress, and working on the YouTube page itself. Compare against it in step 0b.

## First version does
**Website**
1. Upload a syllabus PDF or paste the text, then correct the topic list.
2. Add other names for a topic, e.g. "DFS" for "Depth First Search".
3. Choose a textbook PDF and see the pages for each topic. Click to open that page.
4. Paste a YouTube link to see timestamps. Without the extension, paste the transcript too.
5. See progress per subject, and a **Find videos** link for each missing topic.

**Added after the first version**
1. **Past papers:** add one PDF for each exam. Each topic shows "Asked in 3 of 4 papers", with the question. Papers never count as a place where a topic is taught.
2. **Study plan:** enter the exam date. Unfinished topics are spread from today to the day before the exam, most asked first, then in syllabus order. Today's list stays the same all day; missed topics are spread again the next day. Each subject has its own plan.
3. **What's next:** the next unfinished topic, with links to its pages and times.
4. **Notes:** a text box in each topic. Web links in it can be clicked.

**Extension**
1. On a YouTube video with captions, press **Find topics**.
2. See clickable timestamps, with the transcript line as proof.
3. Results are added to the website's progress.

```
Unit 2: Graphs                        3 of 4 found
● DFS               Video 12:40, 15:05    Book p. 214-219
● BFS               Video 21:10           Book p. 220
◐ Topological sort  mentioned at 34:52    Book p. 231
○ Bipartite graphs  not found, check this   [Find videos]
```

**Not in the first version:** AI (unless option D or E clearly wins), accounts, sync between devices, skip advice, scanned PDFs, videos without captions, getting transcripts automatically on the website, built-in video results.

## How it works
```
WEBSITE    syllabus PDF -> text -> topic list (you edit it) -> saved in the browser
           textbook PDF -> text of each page -> matcher -> page numbers

EXTENSION  reads the topic list from the website
           YouTube transcript -> same matcher -> timestamps -> back to the website
```

**Matcher (shared by both):** ignore capitals and punctuation, treat "graph" and "graphs" as the same, and look for the words of the topic, or of any of its other names, within 10 words of each other.
- Three or more matches close together: **discussed** (●)
- One or two matches: **mentioned** (◐)
- For textbooks, ignore the contents and index pages, or every topic will appear "found" there.

## Tools
| Job | Tool |
|---|---|
| Website | Plain HTML, CSS and JavaScript, no server |
| Hosting | GitHub Pages (free) |
| Read PDFs | pdf.js (`pdfjs-dist`), runs in the browser |
| Storage | The website's `localStorage`; the textbook itself is not saved, only page numbers |
| Extension | Chrome Manifest V3, plain JavaScript, Side Panel API |
| Share data | An extension content script on the website copies topics and results between `localStorage` and `chrome.storage.local` |
| Transcript | Content script that reads YouTube's transcript panel; paste box as fallback |
| Find videos | The extension reads YouTube's search page for `<subject> <topic>` |

Running cost: none. Publishing on the Chrome Web Store needs a one-time developer fee (check the current amount).

## All options and test results
Tested on 2026-12-23 with 3 MIT lectures, 1 free textbook and a 26-topic syllabus. "Found" means the right place was among the first 3 results. A false alarm is a result for a topic that is not there.

### Finding topics
| Option | Lectures: found | Lectures: false alarms | Book: found | Book: false alarms | Needs |
|---|---|---|---|---|---|
| **A. Keywords + other names (best so far)** | **18 of 20** | **1 of 48** | **10 of 10** | 1 of 5 | Nothing |
| A2. Keywords, topic name only | 12 of 20 | 0 of 48 | 7 of 10 | 0 of 5 | Nothing |
| B. Small AI model in the browser | 15 of 20 | 4 of 48 | 7 of 10 | 1 of 5 | A model download, about 25 s of processing for all 4 sources |
| A + B. Keywords, then the model | 19 of 20 | 5 of 48 | 10 of 10 | 2 of 5 | Same as B |
| C. Chrome's built-in AI | Not tested | | | | Chrome offers it on the test laptop, but it needs a large download first |
| D. Gemini, transcript sent as text | **Waiting for a key** | | Not built | | Student's own Gemini key |
| E. Gemini, YouTube link only | **Waiting for a key** | | Not possible | | Student's own Gemini key; [public videos, 8 hours a day free](https://ai.google.dev/gemini-api/docs/video-understanding?hl=en) |

B uses a similarity cut-off of 0.55 with other names. Lower cut-offs find more but raise 14 to 33 false alarms in the lectures.

**What this means**
- Other names matter most: they take keywords from 12 to 18 of 20. The website must make them easy to add.
- B is not worth its download. Added to A, it finds one more lecture topic but raises 4 more false alarms.
- Idea to test: use AI **once per syllabus** to suggest other names, then use A for every video. This needs far fewer AI requests than D or E.

**Limits of this test:** one subject, clear English, and captions written by people. The other names were chosen by the person who labelled the answers, so real students may do worse. Auto-captions, Hindi, Tamil and mixed-language lectures are not tested yet.

### Getting the video's content
| Option | Good | Bad |
|---|---|---|
| Extension reads YouTube's transcript panel | Works beside the video, no key | Must be installed; breaks if YouTube changes its page |
| Gemini reads the YouTube link | Website only, may see the board | Needs a key; quotes cannot be checked against a transcript |
| Student pastes the transcript | Simplest, no key or install | Extra work for every video |
| YouTube API | Official | [Only downloads captions for videos you can edit](https://developers.google.com/youtube/v3/docs/captions/download), so it cannot do this job |

### Videos for missing topics
| Option | Status | Notes |
|---|---|---|
| **Extension lists 5 videos with direct links (used now)** | Works | No key. Can break if YouTube changes its search page |
| Search link | Works | Used when the extension is not installed |
| YouTube API | Script ready, waiting for a key | Shows results inside the site; about 100 searches a day by default |

### What to build
| Option | Good | Bad |
|---|---|---|
| **Website + extension (current plan)** | Free with option A; the textbook part needs no install | Two parts to maintain |
| Website only, with Gemini | One thing to build | Every student needs a key; depends on option E passing |
| Extension only | One thing to build | Textbook part needs an install too |

### If students use their own key
- Store it only on their device, never send it to us, and add a **Remove key** button.
- Tell them the transcript or link goes to Google, and check Google's data terms for the free tier first.
- When we have the transcript, show a result only if its quote is really in it.

### Run the tests
Needs Node.js. In this folder:
```
npm test                                             checks the matcher and the parsers
npm run accuracy                                     options A and A2
node syllabus-tracker/tests/accuracy/gemini.mjs text hash             option D, one lecture (hash, bfs or dfs)
node syllabus-tracker/tests/accuracy/gemini.mjs link hash             option E, one lecture
node syllabus-tracker/tests/accuracy/youtube.mjs "data structures" "Bipartite Graphs"
```
The script for option B was removed after its test, because it needed about 575 MB of packages and did worse than option A.

In PowerShell, set keys first with `$env:GEMINI_API_KEY="..."` and `$env:YOUTUBE_API_KEY="..."`. Never write a key in a file here.

The correct answers are in `tests/accuracy/truth.mjs` and the matcher is `website/syllabus/js/matcher.js`. Test data: [MIT 6.006](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/) (CC BY-NC-SA) and [Open Data Structures](https://opendatastructures.org/) (CC BY). Use it for testing only; do not ship it with the product.

## Plan
| Step | Build | Done when |
|---|---|---|
| 0a | Compare the options on open lectures | **Done for A and B.** D and E need a Gemini key |
| 0b | **Repeat with your own syllabus,** 3 lectures and 1 textbook chapter. Write the correct answers first. Try the same in NotebookLM | At least 8 of 10 taught topics are found, and you still prefer this to NotebookLM |
| 1 | Website: syllabus upload and editable topic list | **Built.** Check it with your own syllabus: Your syllabus comes out correct and survives a restart |
| 2 | Website: textbook pages | **Built, tested with 1 book.** Pages are correct for 10 topics in 2 books |
| 3 | Website: progress and Find videos links | **Built.** 3 classmates use it |
| 4 | Extension: read the transcript | **Built, read 9 videos.** Works on 10 different videos |
| 5 | Extension: timestamps, results sent to the website | Step 0b answers still come out right |
| 6 | 5 classmates use both, then Chrome Web Store | They report wrong results to you |

The website comes first because it is lower risk and useful on its own. Keep the step 0a and 0b answers as an automatic test for the matcher.

## Risks
- **Topics explained in other words** are missed. Other names help; step 0b shows how much.
- **Past papers** often describe a topic without naming it, so the count can be too low. A topic that was never asked still stays in the plan.
- **Common words** such as "Introduction" or "Applications" match everywhere. Ask the student to make these topics specific.
- **Hindi, Tamil or mixed-language lectures** and auto-captions: test these in step 0b.
- **Page numbers:** page 214 of the PDF may be printed as page 190. Show the PDF page and say so.
- **Scanned PDFs** have no text. Detect this and tell the student.
- **Clearing browser data** deletes progress and notes.
- **YouTube page changes** can break the transcript reader. Keep all page selectors in one file.
- **YouTube's terms** restrict automated access. Read them before publishing.
- **Textbook copyright:** the file never leaves the student's device. Do not add uploads to a server or sharing.

## Still to decide
- Which subject, syllabus, lectures and textbook to use for step 0b.
- Whether to offer Gemini at all, once D and E are tested.
