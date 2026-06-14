import { Route, RouteResponse } from '../models/route.model';
import { isRouteDuplicates } from '../utils/utils';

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
 * Compute the diff between existing routes and imported routes from an
 * OpenAPI specification. Returns the new routes to add, new responses
 * for existing routes, and summary counts.
 */
export function computeOpenApiReimportDiff(
  existingRoutes: Route[],
  importedRoutes: Route[]
): OpenApiReimportDiff {
  const routesToAdd = importedRoutes.filter(
    (route) =>
      !existingRoutes.some((envRoute) => isRouteDuplicates(envRoute, route))
  );

  let newResponsesCount = 0;

  const responsesToAdd = importedRoutes
    .filter((route) =>
      existingRoutes.some((envRoute) => isRouteDuplicates(envRoute, route))
    )
    .flatMap((importedRoute) => {
      const existingRoute = existingRoutes.find((envRoute) =>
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

      newResponsesCount = newResponsesCount + newResponses.length;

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
}
