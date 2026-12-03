import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { app } from './app.js';

const server = app.listen(0);

after(() => new Promise<void>((resolve, reject) => {
  server.close((error) => {
    if (error) reject(error);
    else resolve();
  });
}));

test('health check reports the service unavailable when MongoDB is disconnected', async () => {
  const address = server.address();
  assert.ok(address && typeof address !== 'string');

  const response = await fetch(`http://127.0.0.1:${address.port}/health`);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    status: 'error',
    message: 'Eatz API is unavailable because MongoDB is disconnected',
    database: 'disconnected'
  });
});
