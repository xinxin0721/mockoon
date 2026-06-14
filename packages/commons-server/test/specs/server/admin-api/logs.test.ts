import { Environment } from '@mockoon/commons';
import { strictEqual } from 'node:assert';
import { after, before, describe, it } from 'node:test';
import { MockoonServer } from '../../../../src';
import { getEnvironment } from '../../../libs/environment';

describe('Admin API: logs', () => {
  let environment: Environment;
  let server: MockoonServer;
  const port = 3010;
  const url = `http://localhost:${port}`;

  before(async () => {
    environment = await getEnvironment('test');
    environment.port = port;
    server = new MockoonServer(environment);
    await new Promise((resolve, reject) => {
      server.on('started', () => {
        resolve(true);
      });
      server.on('error', (error) => {
        reject(error);
      });
      server.start();
    });
  });

  after(() => {
    server.stop();
  });

  it('should set call and verify logs length', async () => {
    await fetch(`${url}/test`);
    await fetch(`${url}/test`);
    await fetch(`${url}/test`);

    const logs = await (await fetch(`${url}/mockoon-admin/logs`)).json();

    strictEqual(logs.length, 3);
  });

  it('should test pagination', async () => {
    const logs = await (
      await fetch(`${url}/mockoon-admin/logs?page=1&limit=2`)
    ).json();

    strictEqual(logs.length, 2);

    const logs2 = await (
      await fetch(`${url}/mockoon-admin/logs?page=2&limit=2`)
    ).json();

    strictEqual(logs2.length, 1);

    const logs3 = await (
      await fetch(`${url}/mockoon-admin/logs?page=3&limit=2`)
    ).json();

    strictEqual(logs3.length, 0);
  });

  it('should clamp invalid page values to page 1', async () => {
    // page=0 should behave as page=1 (all 3 logs, default limit 10)
    const logsPage0 = await (
      await fetch(`${url}/mockoon-admin/logs?page=0`)
    ).json();

    strictEqual(logsPage0.length, 3);

    // page=-1 should behave as page=1
    const logsPageNeg = await (
      await fetch(`${url}/mockoon-admin/logs?page=-1`)
    ).json();

    strictEqual(logsPageNeg.length, 3);

    // page=abc (non-numeric) should behave as page=1
    const logsPageNaN = await (
      await fetch(`${url}/mockoon-admin/logs?page=abc`)
    ).json();

    strictEqual(logsPageNaN.length, 3);

    // page=0 with explicit limit should still return first page
    const logsPage0Limit2 = await (
      await fetch(`${url}/mockoon-admin/logs?page=0&limit=2`)
    ).json();

    strictEqual(logsPage0Limit2.length, 2);
  });

  it('should clamp invalid limit values to default 10', async () => {
    // limit=0 should behave as limit=10 (return all 3 logs)
    const logsLimit0 = await (
      await fetch(`${url}/mockoon-admin/logs?limit=0`)
    ).json();

    strictEqual(logsLimit0.length, 3);

    // limit=-5 should behave as limit=10
    const logsLimitNeg = await (
      await fetch(`${url}/mockoon-admin/logs?limit=-5`)
    ).json();

    strictEqual(logsLimitNeg.length, 3);

    // limit=abc (non-numeric) should behave as limit=10
    const logsLimitNaN = await (
      await fetch(`${url}/mockoon-admin/logs?limit=abc`)
    ).json();

    strictEqual(logsLimitNaN.length, 3);
  });

  it('should purge logs and verify length', async () => {
    const purgeRes = await (
      await fetch(`${url}/mockoon-admin/logs`, { method: 'PURGE' })
    ).json();

    strictEqual(purgeRes.message, 'Logs have been purged');

    const logs = await (await fetch(`${url}/mockoon-admin/logs`)).json();

    strictEqual(logs.length, 0);
  });
});
