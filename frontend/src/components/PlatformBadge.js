import React from "react";
import steamLogo from "../assets/platforms/steam.png";
import epicLogo from "../assets/platforms/epic.png";
import rockstarLogo from "../assets/platforms/rockstar.png";
import eaLogo from "../assets/platforms/ea.png";
import ubisoftLogo from "../assets/platforms/ubisoft.png";
import gogLogo from "../assets/platforms/gog.png";
import battlenetLogo from "../assets/platforms/battlenet.png";
import playstationLogo from "../assets/platforms/playstation.png";
import xboxLogo from "../assets/platforms/xbox.png";
import nintendoLogo from "../assets/platforms/nintendo.png";

export const PLATFORM_CONFIGS = [
  { name: "Steam", slug: "steam", logo: steamLogo, accountType: "Steam Account", launcher: "Steam" },
  { name: "Rockstar Games", slug: "rockstar-games", logo: rockstarLogo, accountType: "Rockstar Account", launcher: "Rockstar Games Launcher" },
  { name: "EA", slug: "ea", logo: eaLogo, accountType: "EA Account", launcher: "EA App" },
  { name: "Ubisoft", slug: "ubisoft", logo: ubisoftLogo, accountType: "Ubisoft Account", launcher: "Ubisoft Connect" },
  { name: "Epic Games", slug: "epic-games", logo: epicLogo, accountType: "Epic Games Account", launcher: "Epic Games Launcher" },
  { name: "GOG", slug: "gog", logo: gogLogo, accountType: "GOG Account", launcher: "GOG Galaxy" },
  { name: "Battle.net", slug: "battle-net", logo: battlenetLogo, accountType: "Battle.net Account", launcher: "Battle.net Desktop App" },
  { name: "PlayStation", slug: "playstation", logo: playstationLogo, accountType: "PlayStation Account", launcher: "PlayStation Network" },
  { name: "Xbox", slug: "xbox", logo: xboxLogo, accountType: "Xbox Account", launcher: "Xbox Console / App" },
  { name: "Nintendo", slug: "nintendo", logo: nintendoLogo, accountType: "Nintendo Account", launcher: "Nintendo eShop" },
];

export const getPlatformLogo = (platformName) => {
  if (!platformName) return steamLogo;
  const name = String(platformName).toLowerCase();
  if (name.includes("steam")) return steamLogo;
  if (name.includes("rockstar")) return rockstarLogo;
  if (name.includes("ea")) return eaLogo;
  if (name.includes("ubisoft")) return ubisoftLogo;
  if (name.includes("epic")) return epicLogo;
  if (name.includes("gog")) return gogLogo;
  if (name.includes("battle.net") || name.includes("battlenet")) return battlenetLogo;
  if (name.includes("playstation")) return playstationLogo;
  if (name.includes("xbox")) return xboxLogo;
  if (name.includes("nintendo")) return nintendoLogo;
  return steamLogo;
};

export const getPlatformAccountType = (platformName) => {
  if (!platformName) return "Account";
  const name = String(platformName).toLowerCase();
  if (name.includes("steam")) return "Steam Account";
  if (name.includes("rockstar")) return "Rockstar Account";
  if (name.includes("ea")) return "EA Account";
  if (name.includes("ubisoft")) return "Ubisoft Account";
  if (name.includes("epic")) return "Epic Games Account";
  if (name.includes("gog")) return "GOG Account";
  if (name.includes("battle.net") || name.includes("battlenet")) return "Battle.net Account";
  if (name.includes("playstation")) return "PlayStation Account";
  if (name.includes("xbox")) return "Xbox Account";
  if (name.includes("nintendo")) return "Nintendo Account";
  if (name.includes("review") || name.includes("test")) return "Account (Review)";
  return `${platformName} Account`;
};

export const PlatformBadge = ({ platform, showName = true, className = "", imgSize = "w-4 h-4" }) => {
  const logo = getPlatformLogo(platform);
  const name = platform || "Steam";

  return (
    <div className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      <img src={logo} alt={`${name} Logo`} className={`${imgSize} object-contain shrink-0`} />
      {showName && (
        <span className="text-xs font-semibold">{name}</span>
      )}
    </div>
  );
};
