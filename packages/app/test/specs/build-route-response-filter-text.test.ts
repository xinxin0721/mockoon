import { strictEqual } from 'node:assert';
import { describe, it } from 'node:test';
import { RouteType } from '@mockoon/commons';
import { buildRouteResponseFilterText } from '../../src/renderer/app/libs/build-route-response-filter-text.lib';

describe('buildRouteResponseFilterText', () => {
  describe('HTTP routes', () => {
    it('should include 1-based index, status code and label', () => {
      const result = buildRouteResponseFilterText(
        RouteType.HTTP,
        { statusCode: 200, label: 'Success', default: false },
        0
      );
      strictEqual(result, '1 200 Success');
    });

    it('should increment index for subsequent responses', () => {
      const result = buildRouteResponseFilterText(
        RouteType.HTTP,
        { statusCode: 404, label: 'Not Found', default: false },
        2
      );
      strictEqual(result, '3 404 Not Found');
    });

    it('should not include CRUD operations text even when default is true', () => {
      const result = buildRouteResponseFilterText(
        RouteType.HTTP,
        { statusCode: 200, label: 'OK', default: true },
        0
      );
      strictEqual(result, '1 200 OK');
    });

    it('should handle empty label', () => {
      const result = buildRouteResponseFilterText(
        RouteType.HTTP,
        { statusCode: 200, label: '', default: false },
        0
      );
      strictEqual(result, '1 200 ');
    });
  });

  describe('CRUD routes', () => {
    it('should include CRUD operations text and 0-based index for default response', () => {
      const result = buildRouteResponseFilterText(
        RouteType.CRUD,
        { statusCode: 200, label: 'Default', default: true },
        0
      );
      strictEqual(result, 'CRUD operations 0 200 Default');
    });

    it('should use 0-based index without CRUD operations text for non-default response', () => {
      const result = buildRouteResponseFilterText(
        RouteType.CRUD,
        { statusCode: 404, label: 'Not Found', default: false },
        1
      );
      strictEqual(result, '1 404 Not Found');
    });

    it('should not include CRUD operations text for non-default response at index 0', () => {
      const result = buildRouteResponseFilterText(
        RouteType.CRUD,
        { statusCode: 500, label: 'Error', default: false },
        0
      );
      strictEqual(result, '0 500 Error');
    });
  });

  describe('WS routes', () => {
    it('should include 1-based index, status code and label', () => {
      const result = buildRouteResponseFilterText(
        RouteType.WS,
        { statusCode: 101, label: 'Switching', default: false },
        0
      );
      strictEqual(result, '1 101 Switching');
    });

    it('should not include CRUD operations text even when default is true', () => {
      const result = buildRouteResponseFilterText(
        RouteType.WS,
        { statusCode: 101, label: 'WS', default: true },
        0
      );
      strictEqual(result, '1 101 WS');
    });
  });

  describe('filter compatibility (404, label, CRUD default)', () => {
    it('should allow filtering by 404 status code', () => {
      const result = buildRouteResponseFilterText(
        RouteType.HTTP,
        { statusCode: 404, label: 'Not Found', default: false },
        1
      );
      strictEqual(result.includes('404'), true);
    });

    it('should allow filtering by response label', () => {
      const result = buildRouteResponseFilterText(
        RouteType.HTTP,
        { statusCode: 200, label: 'My Custom Label', default: false },
        0
      );
      strictEqual(result.includes('My Custom Label'), true);
    });

    it('should allow filtering CRUD default response by "CRUD operations"', () => {
      const result = buildRouteResponseFilterText(
        RouteType.CRUD,
        { statusCode: 200, label: 'Default', default: true },
        0
      );
      strictEqual(result.includes('CRUD operations'), true);
    });
  });
});
