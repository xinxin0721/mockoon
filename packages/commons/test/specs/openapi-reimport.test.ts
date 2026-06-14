import { deepStrictEqual, strictEqual } from 'node:assert';
import { describe, it } from 'node:test';
import {
  BuildHTTPRoute,
  BuildRouteResponse,
  computeOpenApiReimportDiff
} from '../../src';

const buildRoute = (
  method: string,
  endpoint: string,
  statusCodes: number[]
) => {
  const route = BuildHTTPRoute(false, { endpoint, body: '' });
  route.method = method as any;
  route.responses = statusCodes.map((code) => ({
    ...BuildRouteResponse(),
    statusCode: code,
    label: `${code}`
  }));

  return route;
};

describe('computeOpenApiReimportDiff', () => {
  it('should detect a brand-new route', () => {
    const existing = [buildRoute('get', 'items', [200])];
    const imported = [
      buildRoute('get', 'items', [200]),
      buildRoute('post', 'items', [201])
    ];

    const diff = computeOpenApiReimportDiff(existing, imported);

    strictEqual(diff.counts.newRoutes, 1);
    strictEqual(diff.counts.skippedRoutes, 1);
    strictEqual(diff.counts.newResponses, 0);
    strictEqual(diff.routesToAdd.length, 1);
    strictEqual(diff.routesToAdd[0].method, 'post');
    strictEqual(diff.routesToAdd[0].endpoint, 'items');
    deepStrictEqual(diff.responsesToAdd, []);
  });

  it('should detect a new 404 response on an existing route', () => {
    const existing = [buildRoute('get', 'items', [200])];
    const imported = [buildRoute('get', 'items', [200, 404])];

    const diff = computeOpenApiReimportDiff(existing, imported);

    strictEqual(diff.counts.newRoutes, 0);
    strictEqual(diff.counts.skippedRoutes, 1);
    strictEqual(diff.counts.newResponses, 1);
    deepStrictEqual(diff.routesToAdd, []);
    strictEqual(diff.responsesToAdd.length, 1);
    strictEqual(diff.responsesToAdd[0].endpoint, 'items');
    strictEqual(diff.responsesToAdd[0].method, 'get');
    strictEqual(diff.responsesToAdd[0].newResponses.length, 1);
    strictEqual(diff.responsesToAdd[0].newResponses[0].statusCode, 404);
  });

  it('should return empty diff for a completely duplicate route', () => {
    const existing = [buildRoute('get', 'items', [200])];
    const imported = [buildRoute('get', 'items', [200])];

    const diff = computeOpenApiReimportDiff(existing, imported);

    strictEqual(diff.counts.newRoutes, 0);
    strictEqual(diff.counts.skippedRoutes, 1);
    strictEqual(diff.counts.newResponses, 0);
    deepStrictEqual(diff.routesToAdd, []);
    deepStrictEqual(diff.responsesToAdd, []);
  });
});
