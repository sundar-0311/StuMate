// Runs on the YouTube video page. Everything that depends on YouTube's page design is in this file.
(async () => {
  const BUTTON = 'ytd-video-description-transcript-section-renderer button';
  const LINE = 'transcript-segment-view-model, ytd-transcript-segment-renderer'; // new design, old design
  const TIME = '.ytwTranscriptSegmentViewModelTimestamp, .segment-timestamp';
  const TEXT = 'span[role="text"], .segment-text';
  const wait = async (ready, seconds) => {
    for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
      const value = ready();
      if (value) return value;
      await new Promise(r => setTimeout(r, 250));
    }
  };
  const button = await wait(() => document.querySelector(BUTTON), 30);
  if (!button) return { error: 'No transcript found. The video may have no captions, or it may be private or removed.' };
  button.click();
  let before = 0;
  const lines = await wait(() => {
    const now = document.querySelectorAll(LINE), done = now.length && now.length === before;
    before = now.length;
    return done && [...now];
  }, 30);
  if (!lines) return { error: 'YouTube did not show the transcript. Try again, or paste it yourself.' };
  const units = lines.flatMap(l => {
    const time = l.querySelector(TIME)?.textContent.trim(), text = l.querySelector(TEXT)?.textContent.trim();
    return /^[\d:]+$/.test(time) && text ? [{ pos: time.split(':').reduce((s, n) => s * 60 + +n, 0), text }] : [];
  });
  if (!units.length) return { error: 'YouTube has changed its transcript design. Paste the transcript yourself for now.' };
  return { title: document.title.replace(/^\(\d+\) /, '').replace(/ - YouTube$/, ''), units };
})();
