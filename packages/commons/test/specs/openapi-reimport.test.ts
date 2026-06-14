import { strictEqual } from 'node:assert';
import { describe, it } from 'node:test';
import {
  BuildEnvironment,
  BuildHTTPRoute,
  BuildRouteResponse,
  Methods,
  RouteType,
  computeOpenApiReimportDiff,
  generateUUID
} from '../../src';

describe('computeOpenApiReimportDiff', () => {
  it('should identify a new route that does not exist in the target environment', () => {
    const env = BuildEnvironment({
      hasDefaultRoute: false,
      hasContentTypeHeader: false,
      hasCorsHeaders: false
    });

    const importedRoute = {
      ...BuildHTTPRoute(true, { endpoint: 'new-items', body: '' }),
      uuid: generateUUID()
    };

    const result = computeOpenApiReimportDiff(env, [importedRoute]);

    strictEqual(result.routesToAdd.length, 1);
    strictEqual(result.routesToAdd[0].endpoint, 'new-items');
    strictEqual(result.counts.newRoutes, 1);
    strictEqual(result.counts.newResponses, 0);
    strictEqual(result.counts.skippedRoutes, 0);
    strictEqual(result.responsesToAdd.length, 0);
  });

  it('should identify a new 404 response on an existing route', () => {
    const env = BuildEnvironment({
      hasDefaultRoute: false,
      hasContentTypeHeader: false,
      hasCorsHeaders: false
    });

    // existing route: GET /users with a 200 response
    const existingRoute = {
      ...BuildHTTPRoute(true, { endpoint: 'users', body: '' }),
      uuid: generateUUID()
    };
    existingRoute.responses = [
      { ...BuildRouteResponse(), uuid: generateUUID(), statusCode: 200 }
    ];
    env.routes = [existingRoute];
    env.rootChildren = [{ type: 'route', uuid: existingRoute.uuid }];

    // imported route: same GET /users but with 200 + 404
    const importedRoute = {
      ...BuildHTTPRoute(false, { endpoint: 'users', body: '' }),
      uuid: generateUUID()
    };
    importedRoute.responses = [
      { ...BuildRouteResponse(), uuid: generateUUID(), statusCode: 200 },
      { ...BuildRouteResponse(), uuid: generateUUID(), statusCode: 404 }
    ];

    const result = computeOpenApiReimportDiff(env, [importedRoute]);

    strictEqual(result.routesToAdd.length, 0);
    strictEqual(result.counts.newRoutes, 0);
    strictEqual(result.counts.newResponses, 1);
    strictEqual(result.counts.skippedRoutes, 1);
    strictEqual(result.responsesToAdd.length, 1);
    strictEqual(result.responsesToAdd[0].existingRouteUuid, existingRoute.uuid);
    strictEqual(result.responsesToAdd[0].method, 'get');
    strictEqual(result.responsesToAdd[0].endpoint, 'users');
    strictEqual(result.responsesToAdd[0].newResponses.length, 1);
    strictEqual(result.responsesToAdd[0].newResponses[0].statusCode, 404);
  });

  it('should skip a completely duplicate route (no new routes or responses)', () => {
    const env = BuildEnvironment({
      hasDefaultRoute: false,
      hasContentTypeHeader: false,
      hasCorsHeaders: false
    });

    // existing route: POST /items with a 201 response
    const existingRoute = {
      ...BuildHTTPRoute(true, { endpoint: 'items', body: '' }),
      uuid: generateUUID(),
      method: Methods.post
    };
    existingRoute.responses = [
      { ...BuildRouteResponse(), uuid: generateUUID(), statusCode: 201 }
    ];
    env.routes = [existingRoute];
    env.rootChildren = [{ type: 'route', uuid: existingRoute.uuid }];

    // exact duplicate: POST /items with a 201 response
    const importedRoute = {
      ...BuildHTTPRoute(true, { endpoint: 'items', body: '' }),
      uuid: generateUUID(),
      method: Methods.post
    };
    importedRoute.responses = [
      { ...BuildRouteResponse(), uuid: generateUUID(), statusCode: 201 }
    ];

    const result = computeOpenApiReimportDiff(env, [importedRoute]);

    strictEqual(result.routesToAdd.length, 0);
    strictEqual(result.counts.newRoutes, 0);
    strictEqual(result.counts.newResponses, 0);
    strictEqual(result.counts.skippedRoutes, 1);
    strictEqual(result.responsesToAdd.length, 0);
  });
});
