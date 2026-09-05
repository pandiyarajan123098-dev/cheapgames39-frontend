import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlatformIcon, normalizePlatform } from "./PlatformIcon";
import { PlatformBadge, PLATFORM_CONFIGS } from "./PlatformBadge";

describe("PlatformIcon Component", () => {
  const platforms = [
    "Steam",
    "Epic Games",
    "PlayStation",
    "Xbox",
    "Nintendo",
    "EA",
    "Ubisoft",
    "Battle.net",
    "Rockstar Games",
    "GOG",
  ];

  test("normalizes all platforms correctly", () => {
    expect(normalizePlatform("Steam")).toBe("steam");
    expect(normalizePlatform("Epic Games")).toBe("epic");
    expect(normalizePlatform("PlayStation")).toBe("playstation");
    expect(normalizePlatform("Xbox")).toBe("xbox");
    expect(normalizePlatform("Nintendo")).toBe("nintendo");
    expect(normalizePlatform("EA")).toBe("ea");
    expect(normalizePlatform("Ubisoft")).toBe("ubisoft");
    expect(normalizePlatform("Battle.net")).toBe("battle-net");
    expect(normalizePlatform("Rockstar Games")).toBe("rockstar");
    expect(normalizePlatform("GOG")).toBe("gog");
    expect(normalizePlatform("UnknownGameCo")).toBe("fallback");
    expect(normalizePlatform(null)).toBe("fallback");
  });

  platforms.forEach((platform) => {
    test(`renders vector svg icon for ${platform} without error`, () => {
      const html = renderToStaticMarkup(<PlatformIcon platform={platform} size={20} className="test-icon" />);
      expect(html).toContain("<svg");
      expect(html).toContain("test-icon");
    });
  });

  test("renders fallback icon for unknown platform", () => {
    const html = renderToStaticMarkup(<PlatformIcon platform="UnknownPlatform" size={16} />);
    expect(html).toContain("<svg");
  });

  test("renders PlatformBadge with PlatformIcon and text", () => {
    const html = renderToStaticMarkup(<PlatformBadge platform="Steam" showName={true} />);
    expect(html).toContain("Steam");
    expect(html).toContain("<svg");
  });

  test("renders PlatformBadge safely when platform is an object", () => {
    const html = renderToStaticMarkup(<PlatformBadge platform={{ name: "PlayStation", slug: "playstation" }} showName={true} />);
    expect(html).toContain("PlayStation");
    expect(html).toContain("<svg");
  });

  test("PLATFORM_CONFIGS contains all 10 platforms with vector icons", () => {
    expect(PLATFORM_CONFIGS).toHaveLength(10);
    PLATFORM_CONFIGS.forEach((config) => {
      expect(config.icon).toBeDefined();
      expect(typeof config.icon).toBe("function");
    });
  });
});
