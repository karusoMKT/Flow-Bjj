import { describe, expect, it } from "vitest";
import { bindRequestEnvironment, environmentValue, requestEnvironment } from "./request-environment.server";

describe("Google Maps request credentials", () => {
  it("loads gateway authorization from request bindings when process environment is empty", () => {
    const request = new Request("https://example.test/search");
    bindRequestEnvironment(request, { LOVABLE_API_KEY: "test-authorization" });
    expect(environmentValue("LOVABLE_API_KEY", requestEnvironment(request), {})).toBe("test-authorization");
  });

  it("keeps simultaneous request environments isolated", () => {
    const first = new Request("https://example.test/search");
    const second = new Request("https://example.test/search");
    bindRequestEnvironment(first, { GOOGLE_MAPS_API_KEY: "test-first" });
    bindRequestEnvironment(second, { GOOGLE_MAPS_API_KEY: "test-second" });
    expect(environmentValue("GOOGLE_MAPS_API_KEY", requestEnvironment(first))).toBe("test-first");
    expect(environmentValue("GOOGLE_MAPS_API_KEY", requestEnvironment(second))).toBe("test-second");
  });

  it("supports Nitro request runtime bindings", () => {
    const request = Object.assign(new Request("https://example.test/search"), {
      runtime: { cloudflare: { env: { GOOGLE_MAPS_API_KEY: "test-nitro" } } },
    });
    expect(environmentValue("GOOGLE_MAPS_API_KEY", requestEnvironment(request))).toBe("test-nitro");
  });

  it("falls back to process and injected environment without accepting non-string bindings", () => {
    expect(environmentValue("LOVABLE_API_KEY", { LOVABLE_API_KEY: {} }, { LOVABLE_API_KEY: "test-process" })).toBe("test-process");
    expect(environmentValue("LOVABLE_API_KEY", {}, {}, { LOVABLE_API_KEY: "test-injected" })).toBe("test-injected");
    expect(environmentValue("LOVABLE_API_KEY", {}, { LOVABLE_API_KEY: " " })).toBeUndefined();
  });
});