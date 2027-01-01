import { AddressData } from "@/components/MapPicker";
import { BaseApiResponse } from "@/lib/axios";

interface MapboxContextItem {
  name?: string;
  region_code?: string;
}

interface MapboxFeature {
  properties: {
    feature_type: string;
    name?: string;
    full_address?: string;
    context?: Partial<
      Record<"address" | "street" | "postcode" | "locality" | "place" | "district" | "region" | "country", MapboxContextItem>
    >;
  };
}

function errorResponse(message: string, status: number) {
  return Response.json({ success: false, message, data: null, timestamp: new Date() } as BaseApiResponse<null>, {
    status,
  });
}

function toAddressData(feature: MapboxFeature, latitude: number, longitude: number): AddressData {
  const { feature_type, name, full_address, context = {} } = feature.properties;
  const isStreetLevel = feature_type === "address" || feature_type === "street";

  const street = context.address?.name || (isStreetLevel ? name : context.street?.name) || full_address?.split(",")[0]?.trim();
  const city = context.place?.name || context.locality?.name || context.district?.name || "";
  const parsedPostal = context.postcode?.name ? parseInt(context.postcode.name, 10) : NaN;

  return {
    street: street || "Location",
    city,
    country: context.country?.name || "",
    coordinates: [longitude, latitude], // [longitude, latitude] format
    postalCode: !isNaN(parsedPostal) ? parsedPostal : undefined,
    state: context.region?.region_code || context.region?.name || undefined,
  };
}

/**
 * Reverse geocoding API route
 * Converts coordinates (latitude, longitude) to address using the Mapbox Geocoding API v6
 *
 * POST /api/geocode/reverse
 * Body: { latitude: number, longitude: number }
 */
export async function POST(request: Request) {
  try {
    const { latitude, longitude } = await request.json();

    if (typeof latitude !== "number" || typeof longitude !== "number") {
      return errorResponse("Invalid request. Latitude and longitude must be numbers.", 400);
    }

    const accessToken = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
    if (!accessToken) {
      console.error("Mapbox access token not configured on server");
      return errorResponse("Geocoding service not configured.", 500);
    }

    const params = new URLSearchParams({
      longitude: String(longitude),
      latitude: String(latitude),
      access_token: accessToken,
    });
    const response = await fetch(`https://api.mapbox.com/search/geocode/v6/reverse?${params}`);

    if (response.status === 401 || response.status === 403) {
      console.error("Mapbox geocoding request denied. Check the access token and its URL restrictions.");
      return errorResponse("Geocoding service access denied.", 403);
    }
    if (response.status === 429) {
      console.error("Mapbox geocoding rate limit exceeded.");
      return errorResponse("Geocoding service quota exceeded.", 429);
    }
    if (response.status === 422) {
      return errorResponse("Invalid geocoding request. Check coordinates format.", 400);
    }
    if (!response.ok) {
      console.error(`Mapbox geocoding HTTP error: ${response.status} ${response.statusText}`);
      return errorResponse("Failed to geocode location.", response.status);
    }

    const { features = [] } = (await response.json()) as { features?: MapboxFeature[] };
    if (features.length === 0) {
      return errorResponse("No address found for the provided coordinates.", 404);
    }

    // Prefer the most specific street-level result
    const feature =
      features.find((f) => f.properties.feature_type === "address") ??
      features.find((f) => f.properties.feature_type === "street") ??
      features[0];

    return Response.json({
      success: true,
      message: "Address geocoded successfully",
      data: toAddressData(feature, latitude, longitude),
      timestamp: new Date(),
    } as BaseApiResponse<AddressData>);
  } catch (error) {
    console.error("Error in reverse geocoding API route:", error);
    return errorResponse(error instanceof Error ? error.message : "An unexpected error occurred during geocoding.", 500);
  }
}
