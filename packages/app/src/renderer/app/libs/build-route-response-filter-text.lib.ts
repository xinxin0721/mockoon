import { RouteResponse, RouteType } from '@mockoon/commons';

/**
 * Build the filter text for a route response entry in the route responses
 * dropdown. The returned string is matched against the user's search input.
 *
 * @param routeType - HTTP, CRUD or WS
 * @param response - the route response
 * @param responseIndex - 0-based index inside the route's responses array
 */
export const buildRouteResponseFilterText = (
  routeType: RouteType,
  response: Pick<RouteResponse, 'statusCode' | 'label' | 'default'>,
  responseIndex: number
): string => {
  const parts: string[] = [];

  if (routeType === RouteType.CRUD && response.default) {
    parts.push('CRUD operations');
  }

  parts.push(
    routeType === RouteType.CRUD
      ? responseIndex.toString()
      : (responseIndex + 1).toString()
  );

  parts.push(response.statusCode.toString());
  parts.push(response.label);

  return parts.join(' ');
};
