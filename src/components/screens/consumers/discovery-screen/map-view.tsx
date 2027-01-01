import { GetPublicListingsResponse } from "@/features/listings/services/listings-types";
import { calculateDiscountPercentage } from "@/features/shared";
import { getFormattedDistance } from "@/lib/distance";
import { DEFAULT_CENTER, deltaToZoom, getBounds, LngLat, Mapbox, MAP_STYLES } from "@/lib/mapbox";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MapCards } from "./map-cards";
import { NearMeToggle } from "./near-me-toggle";
import { UserLocationPill } from "./user-location-pill";

interface MapViewListing {
  id: string;
  latitude: number;
  longitude: number;
  restaurantName: string;
  distance: string;
  rating: string;
  reviews: string;
  categories: string[];
  itemName: string;
  currentPrice: string;
  originalPrice: string;
  discount: string;
  timeRange: string;
  itemsLeft: string;
  imageUrl: string;
  isFavorited: boolean;
  isSoldOut: boolean;
}

interface MapViewProps {
  listings: GetPublicListingsResponse[];
  favorites: string[];
  tabBarHeight: number;
  onToggleFavorite: (id: string) => void;
  userLocation?: { latitude: number; longitude: number } | null;
  isLoadingLocation?: boolean;
  showNearMe: boolean;
  onToggleNearMe: () => void;
  hasLocationPermission?: boolean;
}

const DEFAULT_ZOOM = deltaToZoom(0.0421);
// [top, right, bottom, left], leaves room for the location pill and bottom cards
const FIT_PADDING = [100, 50, 200, 50];

export function MapView({
  listings,
  favorites,
  tabBarHeight,
  onToggleFavorite,
  userLocation,
  isLoadingLocation = false,
  showNearMe,
  onToggleNearMe,
  hasLocationPermission,
}: MapViewProps) {
  const cameraRef = useRef<Mapbox.Camera>(null);
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);

  // Transform listings to MapView format
  const mapListings = useMemo<MapViewListing[]>(() => {
    return listings.map((listing) => {
      // Extract coordinates from GeoJSON format [longitude, latitude]
      const [longitude, latitude] = listing.pickup.location.coordinates;
      const discount = calculateDiscountPercentage(listing.originalPrice, listing.discountedPrice);
      const isSoldOut = listing.quantityAvailable === 0;

      // Calculate distance if user location is available
      let distance = "0.0 mi";
      if (userLocation) {
        distance = getFormattedDistance(userLocation.latitude, userLocation.longitude, latitude, longitude, "mi");
      }

      return {
        id: listing.id,
        latitude,
        longitude,
        restaurantName: listing.restaurant.name,
        distance,
        rating: "4.5", // TODO: Add rating to API response
        reviews: "0", // TODO: Add reviews count to API response
        categories: [listing.category],
        itemName: listing.title,
        currentPrice: `$${listing.discountedPrice.toFixed(2)}`,
        originalPrice: `$${listing.originalPrice.toFixed(2)}`,
        discount: `-${discount}%`,
        timeRange: `${new Date(listing.pickup.startTime).toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        })} - ${new Date(listing.pickup.endTime).toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        })}`,
        itemsLeft: listing.quantityAvailable.toString(),
        imageUrl: listing.photoUrls?.[0] || "",
        isFavorited: favorites.includes(listing.id),
        isSoldOut,
      };
    });
  }, [listings, favorites, userLocation]);

  // Center on the user if known, otherwise the default city; fitToContent refines it once loaded
  const initialCenter = useMemo<LngLat>(() => {
    if (userLocation && !isNaN(userLocation.latitude) && !isNaN(userLocation.longitude)) {
      return [userLocation.longitude, userLocation.latitude];
    }
    return DEFAULT_CENTER;
  }, [userLocation]);

  // Fit the camera around every listing plus the user, or center on whichever single point exists
  const fitToContent = useCallback(() => {
    const coordinates: LngLat[] = mapListings
      .filter((l) => !isNaN(l.latitude) && !isNaN(l.longitude))
      .map((l) => [l.longitude, l.latitude]);
    if (userLocation) coordinates.push([userLocation.longitude, userLocation.latitude]);

    if (coordinates.length === 0) return;
    if (coordinates.length === 1) {
      cameraRef.current?.setCamera({ centerCoordinate: coordinates[0], zoomLevel: DEFAULT_ZOOM, animationDuration: 1000 });
      return;
    }

    const { ne, sw } = getBounds(coordinates);
    cameraRef.current?.fitBounds(ne, sw, FIT_PADDING, 1000);
  }, [mapListings, userLocation]);

  useEffect(() => {
    fitToContent();
  }, [fitToContent]);

  const handleMarkerPress = (listingId: string) => {
    setSelectedListingId(listingId);
  };

  return (
    <View style={StyleSheet.absoluteFillObject}>
      <Mapbox.MapView
        style={StyleSheet.absoluteFillObject}
        styleURL={MAP_STYLES.standard}
        scaleBarEnabled={false}
        onDidFinishLoadingMap={fitToContent}
      >
        <Mapbox.Camera
          ref={cameraRef}
          defaultSettings={{ centerCoordinate: initialCenter, zoomLevel: DEFAULT_ZOOM }}
        />

        {userLocation && <Mapbox.LocationPuck puckBearingEnabled={false} />}

        {mapListings.map((listing) => (
          <Mapbox.MarkerView key={listing.id} coordinate={[listing.longitude, listing.latitude]} allowOverlap>
            <Pressable
              onPress={() => handleMarkerPress(listing.id)}
              style={styles.markerContainer}
              accessibilityRole="button"
              accessibilityLabel={`${listing.restaurantName}, ${listing.itemName}`}
            >
              <View style={[styles.markerPin, listing.isSoldOut && styles.markerPinSoldOut]}>
                <Ionicons name={listing.isSoldOut ? "restaurant" : "leaf"} size={18} color="#ffffff" />
              </View>
              {!listing.isSoldOut && (
                <View style={styles.markerBadge}>
                  <Text style={styles.markerBadgeText}>{listing.discount}</Text>
                </View>
              )}
            </Pressable>
          </Mapbox.MarkerView>
        ))}
      </Mapbox.MapView>

      {/* User Location Pill */}
      <UserLocationPill isLoading={isLoadingLocation} hasLocation={!!userLocation} />

      {/* Near Me Toggle - Positioned below location pill */}
      <NearMeToggle
        isEnabled={showNearMe}
        onToggle={onToggleNearMe}
        hasPermission={hasLocationPermission}
        isLoading={isLoadingLocation}
      />

      {/* Bottom Cards Sheet */}
      <MapCards
        listings={mapListings}
        favorites={favorites}
        tabBarHeight={tabBarHeight}
        onToggleFavorite={onToggleFavorite}
        selectedListingId={selectedListingId}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  markerContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  markerPin: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#16a34a",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  markerPinSoldOut: {
    backgroundColor: "#9ca3af",
  },
  markerBadge: {
    position: "absolute",
    top: -8,
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  markerBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#16a34a",
  },
});
