import { Environment } from '../models/environment.model';
import { Route, RouteResponse } from '../models/route.model';
import { environmentHasRoute, isRouteDuplicates } from '../utils/utils';

export type OpenApiReimportDiff = {
  routesToAdd: Route[];
  counts: {
    newRoutes: number;
    newResponses: number;
    skippedRoutes: number;
  };
  responsesToAdd: {
    existingRouteUuid: string;
    method: string;
    endpoint: string;
    newResponses: RouteResponse[];
  }[];
};

/**
 * Compute the diff between an environment's existing routes and a set of
 * imported routes (typically from an OpenAPI spec conversion).
 *
 * This is a pure function with no side effects. It returns which routes are
 * new, which existing routes have new responses, and summary counts.
 *
 * @param targetEnvironment - the existing environment to diff against
 * @param importedRoutes - routes produced by the OpenAPI converter
 * @returns the diff describing what would change on reimport
 */
export const computeOpenApiReimportDiff = (
  targetEnvironment: Environment,
  importedRoutes: Route[]
): OpenApiReimportDiff => {
  const routesToAdd = importedRoutes.filter(
    (route) => !environmentHasRoute(targetEnvironment, route)
  );

  let newResponsesCount = 0;

  const responsesToAdd = importedRoutes
    .filter((route) => environmentHasRoute(targetEnvironment, route))
    .flatMap((importedRoute) => {
      const existingRoute = targetEnvironment.routes.find((envRoute) =>
        isRouteDuplicates(envRoute, importedRoute)
      );

      if (!existingRoute) {
        return [];
      }

      const existingStatusCodes = new Set(
        existingRoute.responses.map((r) => r.statusCode)
      );
      const newResponses = importedRoute.responses.filter(
        (r) => !existingStatusCodes.has(r.statusCode)
      );

      if (newResponses.length === 0) {
        return [];
      }

      newResponsesCount += newResponses.length;

      return [
        {
          existingRouteUuid: existingRoute.uuid,
          method: existingRoute.method,
          endpoint: existingRoute.endpoint,
          newResponses
        }
      ];
    });

  return {
    routesToAdd,
    counts: {
      newRoutes: routesToAdd.length,
      newResponses: newResponsesCount,
      skippedRoutes: importedRoutes.length - routesToAdd.length
    },
    responsesToAdd
  };
};
