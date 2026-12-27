import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { server } from './server.mjs';
server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  for (const name of ['Payment', 'Exchange', 'Soroban', 'Review', 'Merchant']) {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/report?sample=' + name);
    if (!res.ok) throw new Error(name + ' export failed');
    await writeFile('dist/pages/' + name + '.json', await res.text());
  }
  await writeFile('dist/pages/.nojekyll', '');
} finally {
  server.close();
}
