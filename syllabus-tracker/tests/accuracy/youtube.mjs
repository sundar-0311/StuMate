// Usage: YOUTUBE_API_KEY=... node youtube.mjs "data structures" "Bipartite Graphs"
// Prints the no-key search link, then the API's top 3 videos. Each API call uses one of about 100 daily searches.
const [subject, topic] = process.argv.slice(2), key = process.env.YOUTUBE_API_KEY;
if (!topic) { console.error('Usage: node youtube.mjs "<subject>" "<topic>"'); process.exit(1); }
const q = `${subject} ${topic}`;
console.log('Link (no key):', 'https://www.youtube.com/results?' + new URLSearchParams({ search_query: q }));
if (!key) { console.error('Set YOUTUBE_API_KEY to test the API too'); process.exit(1); }
const r = await fetch('https://www.googleapis.com/youtube/v3/search?' + new URLSearchParams({ part: 'snippet', type: 'video', videoCaption: 'closedCaption', maxResults: 3, q, key }));
const body = await r.json();
if (!r.ok) { console.error(`YouTube ${r.status}: ${body.error?.message}`); process.exit(1); }
for (const v of body.items) console.log(`${v.snippet.title} | ${v.snippet.channelTitle} | https://youtu.be/${v.id.videoId}`);
