const paths={
  plus:'M12 5v14M5 12h14', panel:'M3 5q0-1 2-1h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2ZM9 4v16',
  chart:'M4 20h16M6 16v-5m6 5V4m6 12V8',
  clipboard:'M8 5H6a2 2 0 0 0-2 2v13h16V7a2 2 0 0 0-2-2h-2M8 3h8v4H8zM8 12h8m-8 4h5',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1m0-14-1 1M6 18l-1 1',
  fan:'M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M11 9q-6-9 2-7 4 1 1 8m1 1q9-6 7 2-1 4-8 1m-1 1q6 9-2 7-4-1-1-8M9 13q-9 6-7-2 1-4 8-1',
  pulse:'M2 12h5l3-8 4 16 3-8h5',
  chat:'M21 12a9 9 0 0 1-13 8l-5 1 1-5a9 9 0 1 1 17-4Z',
  attach:'M21 11 11 21a6 6 0 0 1-8-8L13 3a4 4 0 1 1 6 6l-10 10a2 2 0 1 1-3-3l10-10',
  book:'M12 6q-5-3-10-1v14q6-2 10 1 4-3 10-1V5q-5-2-10 1v14',
  file:'M14 2H5v20h14V7zM14 2v5h5M8 12h8m-8 4h6',
  upload:'M4 16v4h16v-4M12 15V3m-5 5 5-5 5 5',
  stack:'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  send:'M21.5 2.5 2.7 10.2l7.9 3.2 3.2 7.9Z M10.6 13.4 21 3',
  down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6', close:'M6 6l12 12M6 18 18 6',check:'M4 12l5 5L20 6',
  copy:'M9 9h12v12H9ZM15 5V3H3v12h2',
  building:'M4 21V3h11v18m0-12h5v12M2 21h20M8 7h3m-3 4h3m-3 4h3',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  chip:'M5 5h14v14H5ZM9 9h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  stop:'M6 6h12v12H6Z',search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6',
  bolt:'M13 2 4 14h7l-1 8 10-13h-8z'
}
export function icon(key,size=18){
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d="'+paths[key]+'"/></svg>'
}