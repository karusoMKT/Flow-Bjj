import { describe, expect, it } from "vitest";
import { mapsTransport } from "./maps-transport.server";

describe("Google Maps hosting configuration", () => {
  it("uses Google directly on Vercel without Lovable authorization", () => {
    const result = mapsTransport("AIza-test-only", undefined);
    expect(result.error).toBeNull();
    expect(result.transport?.placesUrl).toBe("https://places.googleapis.com/v1/places:searchText");
    expect(result.transport?.headers).toEqual({ "X-Goog-Api-Key": "AIza-test-only" });
    expect(result.transport?.geocodingUrl).toBe("https://maps.googleapis.com/maps/api/geocode/json");
    expect(result.transport?.geocodingKey).toBe("AIza-test-only");
  });

  it("keeps a real Google key direct even if Lovable authorization exists", () => {
    const result = mapsTransport("AIza-test-only", "test-authorization");
    expect(result.transport?.headers).toEqual({ "X-Goog-Api-Key": "AIza-test-only" });
    expect(result.transport?.placesUrl).toBe("https://places.googleapis.com/v1/places:searchText");
  });

  it("keeps managed Lovable credentials on the gateway for both APIs", () => {
    const result = mapsTransport("lovc_test-only", "test-authorization");
    expect(result.transport?.placesUrl).toBe("https://connector-gateway.lovable.dev/google_maps/places/v1/places:searchText");
    expect(result.transport?.geocodingUrl).toBe("https://connector-gateway.lovable.dev/google_maps/maps/api/geocode/json");
    expect(result.transport?.headers).toEqual({ Authorization: "Bearer test-authorization", "X-Connection-Api-Key": "lovc_test-only" });
    expect(result.transport?.geocodingKey).toBeNull();
  });

  it("never sends a connector token directly to Google when authorization is missing", () => {
    const result = mapsTransport("lovc_test-only", undefined);
    expect(result.transport).toBeNull();
    expect(result.error).toBeTruthy();
  });

  it("does not search without a Google Maps credential", () => {
    const result = mapsTransport(undefined, "test-authorization");
    expect(result.transport).toBeNull();
    expect(result.error).toBeTruthy();
  });
});