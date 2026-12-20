import fs from 'node:fs';
const file = process.argv[2];
const s = fs.readFileSync(file, 'utf8');
const re = /:("(?:[a-z][a-z0-9-]{2,})"/g;
const m = [...s.matchAll(re)].map((x) => x[1].slice(1, -1));
console.log('count', m.length);
console.log(m.slice(0, 80).join('\n'));
