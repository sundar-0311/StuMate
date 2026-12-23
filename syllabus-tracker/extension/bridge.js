// Runs on the Syllabus Tracker website only. Passes the website's request (a transcript or a video search) to the extension and the answer back.
document.documentElement.dataset.trackerHelper = 'ready';
addEventListener('message', async e => {
  if (e.source !== window || e.data?.type !== 'helper-request') return;
  let reply;
  try { reply = await chrome.runtime.sendMessage(e.data.ask); }
  catch { reply = { error: 'The helper extension was updated or stopped. Reload this page and try again.' }; }
  postMessage({ type: 'helper-reply', id: e.data.id, ...reply }, location.origin);
});
