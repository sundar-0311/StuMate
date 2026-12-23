import { searchVideos } from './search.js';

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const job = msg.search ? searchVideos(String(msg.search)).then(videos => ({ videos })) : getTranscript(msg.video, sender.tab);
  job.then(reply, e => reply({ error: e.message }));
  return true; // the answer comes later
});

async function getTranscript(video, from) {
  if (!/^[\w-]{11}$/.test(video)) throw new Error('That is not a YouTube video.');
  // The tab must be in front: Chrome pauses drawing in background tabs, and the transcript may never appear.
  const tab = await chrome.tabs.create({ url: `https://www.youtube.com/watch?v=${video}`, windowId: from.windowId, index: from.index + 1 });
  try {
    await chrome.tabs.update(tab.id, { muted: true });
    const end = Date.now() + 30000;
    while (!((await chrome.tabs.get(tab.id)).url?.startsWith('https://www.youtube.com/'))) {
      if (Date.now() > end) throw new Error('YouTube did not open. Check your internet and try again.');
      await new Promise(r => setTimeout(r, 200));
    }
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['youtube.js'] });
    return result ?? { error: 'Could not read the YouTube page.' };
  } catch (e) {
    throw /No tab with id|was removed|was closed/.test(e.message) ? new Error('The YouTube tab was closed too early. Try again and leave it open.') : e;
  } finally {
    await chrome.tabs.remove(tab.id).catch(() => {});
    await chrome.tabs.update(from.id, { active: true }).catch(() => {});
  }
}
