// Correct answers, labelled by reading the full transcripts and the book BEFORE writing the matcher.
// [from, to] = taught there (minutes for videos, PDF pages for the book).
// 'm' = only mentioned, or arguable: not scored. Missing = not there, so any result is a false alarm.
// `also` = other names a student would plausibly add, NOT wording copied from the lectures.
export const topics = [
  { name: 'Hash Functions', also: ['hashing'], hash: [24, 52], bfs: 'm', dfs: 'm', book: [119, 139] },
  { name: 'Collision Resolution by Chaining', also: ['chaining', 'separate chaining'], hash: [26, 34], book: [119, 126] },
  { name: 'Open Addressing', also: ['linear probing'], hash: [29, 30], book: [126, 133] },
  { name: 'Universal Hashing', also: [], hash: [39, 51], book: 'm' },
  { name: 'Rehashing', also: ['resizing'], hash: [52, 52], bfs: 'm', dfs: 'm', book: 'm' },
  { name: 'Direct Address Tables', also: ['direct addressing'], hash: [15, 23], bfs: 'm' },
  { name: 'Division Method', also: ['modulo'], hash: [34, 35], book: 'm' },
  { name: 'Lower Bound for Searching', also: ['decision tree'], hash: [3, 14], book: 'm' },
  { name: 'Graph Terminology', also: ['vertices and edges', 'directed graph'], bfs: [1, 20], dfs: [0, 4], book: [259, 260] },
  { name: 'Representation of Graphs', also: ['adjacency list'], bfs: [21, 26], dfs: [3, 3], book: [261, 268] },
  { name: 'Adjacency Matrix', also: [], bfs: [25, 26], book: [261, 264] },
  { name: 'Breadth First Traversal', also: ['breadth first search', 'BFS'], bfs: [43, 52], dfs: 'm', book: [268, 270] },
  { name: 'Depth First Traversal', also: ['depth first search', 'DFS'], dfs: [6, 30], book: [270, 273] },
  { name: 'Single Source Shortest Path', also: ['shortest path'], bfs: [26, 52], dfs: 'm', book: 'm' },
  { name: 'Connected Components', also: ['connectivity'], bfs: 'm', dfs: [25, 31], book: 'm' },
  { name: 'Topological Sorting', also: ['topological order'], bfs: 'm', dfs: [34, 46] },
  { name: 'Cycle Detection in Directed Graphs', also: ['detect cycle'], dfs: [44, 52], book: 'm' },
  { name: 'Directed Acyclic Graphs', also: ['DAG'], dfs: [32, 47] },
  { name: 'Minimum Spanning Tree', also: ['MST'], book: 'm' },
  { name: "Dijkstra's Algorithm", also: [], book: 'm' },
  { name: 'Strongly Connected Components', also: ['SCC'], book: 'm' },
  { name: 'AVL Trees', also: ['height balanced tree'], hash: 'm', book: 'm' },
  { name: 'Heap Sort', also: ['heapsort'], book: [245, 247] },
  { name: 'B-Trees', also: [], book: [297, 316] },
  { name: 'Dynamic Programming', also: ['memoization'] },
  { name: 'Bipartite Graphs', also: ['graph colouring'] },
];
export const videos = { hash: 'data/lecture-4-hashing.vtt', bfs: 'data/lecture-9-breadth-first-search.vtt', dfs: 'data/lecture-10-depth-first-search.vtt' };
