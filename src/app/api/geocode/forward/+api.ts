import { BaseApiResponse } from "@/lib/axios";

interface MapboxFeature {
  geometry: { coordinates: [number, number] }; // [longitude, latitude]
}

function errorResponse(message: string, status: number) {
  return Response.json({ success: false, message, data: null, timestamp: new Date() } as BaseApiResponse<null>, {
    status,
  });
}

/**
 * Forward geocoding API route
 * Converts address to coordinates (latitude, longitude) using the Mapbox Geocoding API v6
 *
 * POST /api/geocode/forward
 * Body: { address: string }
 */
export async function POST(request: Request) {
  try {
    const { address } = await request.json();

    if (typeof address !== "string" || !address.trim()) {
      return errorResponse("Invalid request. Address must be a non-empty string.", 400);
    }

    const accessToken = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
    if (!accessToken) {
      console.error("Mapbox access token not configured on server");
      return errorResponse("Geocoding service not configured.", 500);
    }

    const params = new URLSearchParams({ q: address, limit: "1", access_token: accessToken });
    const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`);

    if (response.status === 401 || response.status === 403) {
      console.error("Mapbox geocoding request denied. Check the access token and its URL restrictions.");
      return errorResponse("Geocoding service access denied.", 403);
    }
    if (response.status === 429) {
      console.error("Mapbox geocoding rate limit exceeded.");
      return errorResponse("Geocoding service quota exceeded.", 429);
    }
    if (response.status === 422) {
      return errorResponse("Invalid geocoding request. Check address format.", 400);
    }
    if (!response.ok) {
      console.error(`Mapbox geocoding HTTP error: ${response.status} ${response.statusText}`);
      return errorResponse("Failed to geocode address.", response.status);
    }

    const { features = [] } = (await response.json()) as { features?: MapboxFeature[] };
    if (features.length === 0) {
      return errorResponse("No coordinates found for the provided address.", 404);
    }

    const [longitude, latitude] = features[0].geometry.coordinates;

    return Response.json({
      success: true,
      message: "Address geocoded successfully",
      data: { latitude, longitude },
      timestamp: new Date(),
    } as BaseApiResponse<{ latitude: number; longitude: number }>);
  } catch (error) {
    console.error("Error in forward geocoding API route:", error);
    return errorResponse(error instanceof Error ? error.message : "An unexpected error occurred during geocoding.", 500);
  }
}
