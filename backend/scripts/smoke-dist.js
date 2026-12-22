const http = require('http');
const handler = require('../dist/api/index').default;

const server = http.createServer((req, res) => handler(req, res));
server.listen(3999, '127.0.0.1', async () => {
  const res = await fetch('http://127.0.0.1:3999/dashboard');
  const text = await res.text();
  console.log('GET /dashboard ->', res.status);
  console.log('body:', text.slice(0, 300));

  const pre = await fetch('http://127.0.0.1:3999/dashboard', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://financepro-six-chi.vercel.app',
      'Access-Control-Request-Method': 'GET',
    },
  });
  console.log('OPTIONS ->', pre.status);
  console.log('  access-control-allow-origin:', pre.headers.get('access-control-allow-origin'));
  console.log('  access-control-allow-methods:', pre.headers.get('access-control-allow-methods'));

  server.close();
  process.exit(0);
});
