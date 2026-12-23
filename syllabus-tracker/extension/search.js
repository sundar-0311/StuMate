// Gets the first videos from YouTube's search page. Depends on YouTube's page design, like youtube.js.
export async function searchVideos(query) {
  // omit: search without the student's YouTube account, so it does not touch their search history
  const r = await fetch('https://www.youtube.com/results?' + new URLSearchParams({ search_query: query }), { credentials: 'omit' });
  if (!r.ok) throw new Error(`YouTube search failed (${r.status}). Try again later.`);
  return readResults(await r.text());
}

export function readResults(html) {
  const json = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)?.[1];
  if (!json) throw new Error('YouTube has changed its search page, so videos could not be listed.');
  const found = new Map();
  (function walk(node) {
    if (!node || typeof node !== 'object') return;
    const v = node.videoRenderer;
    // No length means a live stream or an upcoming video.
    if (v?.videoId && v.lengthText?.simpleText && !found.has(v.videoId)) found.set(v.videoId, {
      video: v.videoId, title: v.title?.runs?.map(x => x.text).join('') ?? 'YouTube video',
      channel: v.ownerText?.runs?.[0]?.text ?? '', length: v.lengthText.simpleText,
    });
    Object.values(node).forEach(walk);
  })(JSON.parse(json));
  return [...found.values()].slice(0, 5);
}
