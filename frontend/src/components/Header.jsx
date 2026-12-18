import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";
import logo from "../logo.png";
import {
  ShoppingCart,
  Heart,
  Check,
  MagnifyingGlass as Search,
  User,
  UserPlus,
  List as Menu,
  X,
  SignOut as LogOut,
  CaretRight as ChevronRight,
  ArrowRight,
  Shield,
  SquaresFour as LayoutDashboard,
  Percent as BadgePercent,
  Sword as Swords,
  Compass,
  Car,
  Ghost as Skull,
  Tag,
  House as Home,
  CaretDown as ChevronDown,
  Question as HelpCircle,
  MapTrifold as Map,
  Ghost,
  Sword as Dumbbell,
  Envelope as Mail,
  Tag as Tags,
  PuzzlePiece,
  Package,
  Brain,
  Cpu,
  Trophy,
  Target,
  Flame,
  Users,
  Handshake,
  Sparkle,
  Stairs,
  Crown,
  Cube,
  EyeSlash,
  RocketLaunch,
  Hourglass,
  Smiley,
  Star,
  DiceFive,
  Cards,
  Buildings,
  Sun,
  BookOpen,
  MusicNotes,
  Briefcase,
  Anchor,
  Key,
  Globe,
  ShieldCheck
} from "@phosphor-icons/react";
import { FaWhatsapp } from "react-icons/fa";
import { GameIcon as Gamepad2 } from "./PlatformBadge";
import { PlatformIcon } from "./PlatformIcon";
import axios from "axios";
import { cachedGet } from "../utils/apiCache";

export const Header = () => {
  const { user, logout, logoutLoading } = useAuth();
  const { cartCount } = useCart();
  const { wishlistCount } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();

  const headerRef = useRef(null);

  useEffect(() => {
    const measureHeader = () => {
      if (headerRef.current) {
        const height = headerRef.current.offsetHeight;
        document.documentElement.style.setProperty('--header-height', `${height}px`);
      }
    };
    
    measureHeader();
    window.addEventListener("resize", measureHeader);
    
    let resizeObserver;
    if (headerRef.current && window.ResizeObserver) {
      resizeObserver = new ResizeObserver(measureHeader);
      resizeObserver.observe(headerRef.current);
    }

    return () => {
      window.removeEventListener("resize", measureHeader);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, []);

  const [isCartPulsing, setIsCartPulsing] = useState(false);
  const [showCartCheck, setShowCartCheck] = useState(false);

  useEffect(() => {
    const handleCartAdded = () => {
      setIsCartPulsing(true);
      setShowCartCheck(true);
      
      const timerCheck = setTimeout(() => {
        setShowCartCheck(false);
      }, 1500);
      
      const timerPulse = setTimeout(() => {
        setIsCartPulsing(false);
      }, 600);

      return () => {
        clearTimeout(timerCheck);
        clearTimeout(timerPulse);
      };
    };

    window.addEventListener("cart-item-added", handleCartAdded);
    return () => {
      window.removeEventListener("cart-item-added", handleCartAdded);
    };
  }, []);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const dropdownRef = useRef();

  // Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [categories, setCategories] = useState([]);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  // Fetch categories dynamically on mount (shared deduplicated cache)
  useEffect(() => {
    let active = true;
    cachedGet(`${process.env.REACT_APP_BACKEND_URL || "http://localhost:5000"}/api/categories`)
      .then((data) => {
        if (active) setCategories(data || []);
      })
      .catch((err) => {
        console.error("Header categories loading error:", err);
      });
    return () => { active = false; };
  }, []);

  // Scroll Lock & Escape listener for mobile menu drawer
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    if (mobileMenuOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  // Fetch search suggestions from backend when user types (debounced)
  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      const q = searchQuery.trim();
      if (!q) {
        setSearchResults([]);
        setSelectedIndex(-1);
        return;
      }
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_BACKEND_URL || "http://localhost:5000"}/api/games?search=${encodeURIComponent(
            q
          )}&limit=5&page=0`
        );
        setSearchResults(res.data?.games || []);
        setSelectedIndex(-1);
      } catch (err) {
        console.error("Search suggestions fetch error:", err);
      }
    }, 300); // 300ms debounce

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  // Handle escape key to close search suggestions
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setSearchFocused(false);
        setSelectedIndex(-1);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (selectedIndex >= 0 && searchResults[selectedIndex]) {
      navigate(`/games/${searchResults[selectedIndex].id}`);
      setSearchQuery("");
      setSearchFocused(false);
      setSelectedIndex(-1);
    } else if (searchQuery.trim()) {
      navigate(`/games?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchFocused(false);
      setSelectedIndex(-1);
    }
  };

  const handleSearchKeyDown = (e) => {
    if (!searchFocused || !searchResults.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex(i => Math.min(i + 1, searchResults.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex(i => Math.max(i - 1, -1));
    }
  };

  const isItemActive = (path) => {
    if (path === "/") {
      return location.pathname === "/";
    }
    if (path === "/games") {
      return location.pathname === "/games" && !location.search;
    }
    if (path.includes("?")) {
      const [basePath, searchStr] = path.split("?");
      const searchParams = new URLSearchParams(searchStr);
      const currentParams = new URLSearchParams(location.search);
      if (location.pathname !== basePath) return false;
      for (const [key, val] of searchParams.entries()) {
        if (currentParams.get(key) !== val) return false;
      }
      return true;
    }
    return location.pathname === path;
  };

  const DEALS_ITEMS = [
    { label: "Today's Deals", path: "/offers", icon: BadgePercent },
    { label: "Under ₹49", path: "/games?maxPrice=49", icon: Flame },
    { label: "Under ₹99", path: "/games?maxPrice=99", icon: Sparkle },
    { label: "Under ₹199", path: "/games?maxPrice=199", icon: Tags },
    { label: "Premium Deals", path: "/games?minSteamPrice=1500", icon: Crown },
  ];

  // Map category names to appropriate Phosphor icons
  const categoryIconMap = {
    "bundle": Package,
    "action": Swords,
    "adventure": Compass,
    "rpg": Shield,
    "strategy": Brain,
    "simulation": Cpu,
    "sports": Trophy,
    "racing": Car,
    "fps": Target,
    "tps": Target,
    "horror": Ghost,
    "open world": Map,
    "survival": Flame,
    "multiplayer": Users,
    "co-op": Handshake,
    "indie": Sparkle,
    "platformer": Stairs,
    "puzzle": PuzzlePiece,
    "fighting": Dumbbell,
    "battle royale": Crown,
    "sandbox": Cube,
    "stealth": EyeSlash,
    "sci-fi": RocketLaunch,
    "fantasy": Sparkle,
    "historical": Hourglass,
    "vr": Gamepad2,
    "casual": Smiley,
    "anime": Star,
    "roguelike": DiceFive,
    "mmorpg": ShieldCheck,
    "card": Cards,
    "turn based": Hourglass,
    "city builder": Buildings,
    "military": Swords,
    "cyberpunk": Cpu,
    "western": Sun,
    "educational": BookOpen,
    "music": MusicNotes,
    "driving": Car,
    "management": Briefcase,
    "detective": Gamepad2,
    "zombie": Skull,
    "space": Globe,
    "naval": Anchor,
    "hack and slash": Swords,
    "metroidvania": Key,
    "soulslike": Flame,
    "steam": Gamepad2,
    "pc": Gamepad2,
  };

  const getCategoryIcon = (name) => {
    const key = name.toLowerCase();
    for (const [pattern, icon] of Object.entries(categoryIconMap)) {
      if (key.includes(pattern)) return icon;
    }
    return Gamepad2;
  };

  const renderMenuItem = ({ label, path, icon: Icon, onClick }) => {
    const active = path !== "#logout" && !path.startsWith("http") && isItemActive(path);
    return (
      <Link
        to={path}
        onClick={(e) => {
          if (path === "#logout") e.preventDefault();
          setMobileMenuOpen(false);
          if (onClick) onClick();
        }}
        className={`h-12 flex items-center justify-between px-4 transition-colors duration-150 select-none ${
          active
            ? "bg-[#F3F3F3] text-[#111111] font-bold"
            : "bg-white text-[#222222] hover:bg-[#FAFAFA] font-medium"
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-5 h-5 flex items-center justify-center shrink-0">
            {Icon && (
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${active ? "text-[#111111]" : "text-[#666666]"}`}
                weight="regular"
              />
            )}
          </div>
          <span className="text-[14px] truncate">{label}</span>
        </div>
        <ChevronRight className={`w-4 h-4 shrink-0 ${active ? "text-[#111111]" : "text-[#B4B4B4]"}`} />
      </Link>
    );
  };

  const renderDropdownItem = ({ label, path, icon: Icon, platform, onClick }) => {
    const active = isItemActive(path);
    const itemHeight = "h-11";
    const textSize = "text-sm";
    const iconSize = "w-[18px] h-[18px]";
    const paddingLeft = active ? "pl-[14px]" : "px-4";
    const borderLeft = active ? "border-l-2 border-[#B50000]" : "";
    const bgClass = active ? "bg-[#F8F8F8]" : "bg-transparent hover:bg-[#F8F8F8]";
    const textClass = active ? "text-[#222222] font-semibold" : "text-[#555555] hover:text-[#222222] font-medium";
    const iconColor = active ? "text-[#B50000]" : "text-[#666666]";

    const content = (
      <div className="flex items-center gap-3">
        {platform ? (
          <div className="w-5 h-5 flex items-center justify-center shrink-0">
            <PlatformIcon platform={platform} size={18} className={`${iconColor} transition-colors shrink-0`} />
          </div>
        ) : Icon ? (
          <div className="w-5 h-5 flex items-center justify-center shrink-0">
            <Icon className={`${iconSize} ${iconColor} stroke-[1.8] transition-colors shrink-0`} />
          </div>
        ) : null}
        <span className={textSize}>{label}</span>
      </div>
    );

    if (path.startsWith("http")) {
      return (
        <a
          href={path}
          target="_blank"
          rel="noopener noreferrer"
          className={`${itemHeight} flex items-center justify-between pr-4 rounded-lg ${paddingLeft} ${borderLeft} ${bgClass} ${textClass} transition-all duration-150 select-none cursor-pointer mx-1 my-0.5`}
        >
          {content}
          <ChevronRight className="w-3.5 h-3.5 stroke-[1.8] text-[#999999] opacity-0 group-hover:opacity-100 transition-opacity" />
        </a>
      );
    }

    return (
      <Link
        to={path}
        onClick={() => {
          if (onClick) onClick();
        }}
        className={`${itemHeight} flex items-center justify-between pr-4 rounded-lg ${paddingLeft} ${borderLeft} ${bgClass} ${textClass} transition-all duration-150 select-none mx-1 my-0.5`}
      >
        {content}
        <ChevronRight className="w-3.5 h-3.5 stroke-[1.8] text-[#999999] opacity-0 group-hover:opacity-100 transition-opacity" />
      </Link>
    );
  };

  const renderPlatformsSection = () => {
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

    return (
      <div className="bg-white rounded-2xl border border-[#EAEAEA] p-2 grid grid-cols-2 gap-1">
        {platforms.map((platformName) => {
          const path = `/games?platform=${encodeURIComponent(platformName)}`;
          const active = isItemActive(path);
          return (
            <Link
              key={platformName}
              to={path}
              onClick={() => setMobileMenuOpen(false)}
              className={`h-11 flex items-center gap-2.5 px-3 rounded-xl transition-colors duration-150 select-none ${
                active
                  ? "bg-[#F2F2F2] text-[#111111] font-bold"
                  : "text-[#333333] hover:bg-[#F8F8F8] font-medium"
              }`}
            >
              <PlatformIcon
                platform={platformName}
                size={18}
                className={active ? "text-[#111111]" : "text-[#555555]"}
              />
              <span className="text-[13px] truncate">{platformName}</span>
            </Link>
          );
        })}
      </div>
    );
  };

  const renderDealsSubmenu = () => (
    <div className="bg-white rounded-2xl border border-[#EAEAEA] overflow-hidden">
      {renderMenuItem({ label: "Today's Deals", path: "/offers", icon: BadgePercent })}
    </div>
  );

  const renderAccountSection = () => {
    const isAdmin = user?.email?.toLowerCase() === "pandiyarajan007123@gmail.com" || user?.user_metadata?.role === "admin";
    return (
      <div className="bg-white rounded-2xl border border-[#EAEAEA] overflow-hidden divide-y divide-[#F2F2F2]">
        {user ? (
          <>
            <div className="px-4 py-3 bg-[#FAFAFA]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#888888] m-0">Signed in as</p>
              <p className="text-xs font-bold text-[#111111] truncate mt-0.5 m-0">
                {user.user_metadata?.full_name || user.email}
              </p>
            </div>
            {renderMenuItem({ label: "My Account", path: "/dashboard", icon: User })}
            {isAdmin && renderMenuItem({ label: "Admin Panel", path: "/admin", icon: LayoutDashboard })}
            {renderMenuItem({
              label: "Log Out",
              path: "#logout",
              icon: LogOut,
              onClick: async () => {
                await handleLogout();
              }
            })}
          </>
        ) : (
          <>
            {renderMenuItem({ label: "Sign In", path: "/login", icon: User })}
            {renderMenuItem({ label: "Create Account", path: "/signup", icon: UserPlus })}
          </>
        )}
      </div>
    );
  };

  return (
    <>
      <header ref={headerRef} className="sticky top-0 z-50 bg-white border-b border-[#E5E5E5] h-16 md:h-[70px] shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0" aria-label="CG39 Home">
            <img loading="lazy" decoding="async" src={logo} alt="CG39 Logo" className="w-8 h-8 md:w-9 md:h-9 object-contain" />
            <div className="flex flex-col leading-none">
              <span className="text-lg md:text-xl font-bold tracking-tight text-[#111111] uppercase">
                CG<span className="text-[#E00000]">39</span>
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Menus */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#555555] select-none h-full">
            
            {/* PLATFORMS Dropdown */}
            {(() => {
              const active = ["platform"].some(param => new URLSearchParams(location.search).get(param));
              return (
                <div className="relative group py-4 h-full flex items-center">
                  <button className={`flex items-center gap-1.5 hover:text-[#B50000] transition h-full ${active ? "text-[#222222] font-semibold" : ""}`}>
                    <span>Platforms</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180 ${active ? "text-[#B50000]" : "text-[#999999]"}`} />
                  </button>
                  <div className="absolute left-0 top-full w-56 max-h-[350px] overflow-y-auto bg-white border border-[#E5E5E5] rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.08)] py-1.5 z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 transform translate-y-2 group-hover:translate-y-0 scrollbar-thin">
                    {[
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
                    ].map((platformName) =>
                      renderDropdownItem({
                        key: platformName,
                        label: platformName,
                        path: `/games?platform=${encodeURIComponent(platformName)}`,
                        platform: platformName,
                      })
                    )}
                  </div>
                </div>
              );
            })()}

            {/* CATEGORIES Dropdown */}
            {(() => {
              const active = categories.some(cat => isItemActive(`/games?category=${cat.id}`));
              return (
                <div className="relative group py-4 h-full flex items-center">
                  <button className={`flex items-center gap-1.5 hover:text-[#B50000] transition h-full ${active ? "text-[#222222] font-semibold" : ""}`}>
                    <span>Categories</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180 ${active ? "text-[#B50000]" : "text-[#999999]"}`} />
                  </button>
                  <div className="absolute left-0 top-full w-52 max-h-[300px] overflow-y-auto bg-white border border-[#E5E5E5] rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.08)] py-1.5 z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 transform translate-y-2 group-hover:translate-y-0 scrollbar-thin">
                    {categories.map(cat => 
                      renderDropdownItem({
                        key: cat.id,
                        label: cat.name,
                        path: `/games?category=${cat.id}`,
                        icon: getCategoryIcon(cat.name)
                      })
                    )}
                  </div>
                </div>
              );
            })()}

            {/* DEALS Dropdown */}
            {(() => {
              const active = ["/offers", "/games?maxPrice=49", "/games?maxPrice=99", "/games?maxPrice=199", "/games?minSteamPrice=1500"].some(p => isItemActive(p));
              return (
                <div className="relative group py-4 h-full flex items-center">
                  <button className={`flex items-center gap-1.5 hover:text-[#B50000] transition h-full ${active ? "text-[#222222] font-semibold" : ""}`}>
                    <span>Deals</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180 ${active ? "text-[#B50000]" : "text-[#999999]"}`} />
                  </button>
                  <div className="absolute left-0 top-full w-48 bg-white border border-[#E5E5E5] rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.08)] py-1.5 z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 transform translate-y-2 group-hover:translate-y-0">
                    {DEALS_ITEMS.map((item, idx) =>
                      renderDropdownItem({
                        key: idx,
                        label: item.label,
                        path: item.path,
                        icon: item.icon
                      })
                    )}
                  </div>
                </div>
              );
            })()}

            {/* ALL Games */}
            {(() => {
              const active = isItemActive("/games");
              return (
                <Link to="/games" className={`hover:text-[#B50000] py-4 transition h-full flex items-center ${active ? "text-[#222222] font-semibold" : ""}`}>
                  All Games
                </Link>
              );
            })()}

            {/* SUPPORT Dropdown */}
            {(() => {
              const active = ["/contact", "/faq", "/feedback"].some(p => isItemActive(p));
              return (
                <div className="relative group py-4 h-full flex items-center">
                  <button className={`flex items-center gap-1.5 hover:text-[#B50000] transition h-full ${active ? "text-[#222222] font-semibold" : ""}`}>
                    <span>Support</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180 ${active ? "text-[#B50000]" : "text-[#999999]"}`} />
                  </button>
                  <div className="absolute left-0 top-full w-56 bg-white border border-[#E5E5E5] rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.08)] py-1.5 z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 transform translate-y-2 group-hover:translate-y-0">
                    {renderDropdownItem({
                      label: "WhatsApp Support",
                      path: "https://wa.me/916379490178",
                      icon: FaWhatsapp
                    })}
                    {renderDropdownItem({
                      label: "Contact Us",
                      path: "/contact",
                      icon: Mail
                    })}
                    {renderDropdownItem({
                      label: "Feedback & Suggestions",
                      path: "/feedback",
                      icon: Star
                    })}
                    {renderDropdownItem({
                      label: "FAQ",
                      path: "/faq",
                      icon: HelpCircle
                    })}
                  </div>
                </div>
              );
            })()}

          </nav>

          {/* Search bar desktop */}
          <div ref={searchRef} className="hidden md:block flex-1 max-w-lg relative">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#999999] pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search games..."
                value={searchQuery}
                aria-label="Search games"
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={handleSearchKeyDown}
                className="cg39-search-input"
              />
              {searchQuery && (
                <button 
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                    setSelectedIndex(-1);
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>

            {/* Suggestions Panel */}
            {searchFocused && searchQuery && (
              <div 
                className="cg39-search-dropdown"
                role="listbox"
                aria-label="Search suggestions"
              >
                {searchResults.length > 0 ? (
                  <>
                    {searchResults.map((game, i) => {
                      const disc = game.steam_price && game.steam_price > game.price
                        ? Math.round(((game.steam_price - game.price) / game.steam_price) * 100)
                        : 0;
                      return (
                        <div
                          key={game.id}
                          onClick={() => {
                            navigate(`/games/${game.id}`);
                            setSearchQuery("");
                            setSearchFocused(false);
                            setSelectedIndex(-1);
                          }}
                          onMouseEnter={() => setSelectedIndex(i)}
                          className={`flex items-center gap-3.5 px-4 py-3 cursor-pointer border-b border-[#F0F0F0] last:border-0 transition-all duration-100 ${
                            selectedIndex === i ? "bg-[#F5F5F5]" : "hover:bg-[#F8F8F8]"
                          }`}
                          role="option"
                          aria-selected={selectedIndex === i}
                        >
                          <img
                            src={game.image_url}
                            alt={game.title}
                            loading="lazy"
                            decoding="async"
                            className="w-11 h-11 object-cover rounded-lg bg-black/5 shrink-0"
                          />
                          <div className="flex-grow min-w-0">
                            <p className="text-[#222222] text-[13px] font-bold truncate leading-tight">{game.title}</p>
                            {game.categories?.name && (
                              <p className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider mt-0.5">{game.categories.name}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {disc > 0 && (
                              <span className="text-[9px] bg-[#E10600] text-white font-extrabold px-1.5 py-0.5 rounded">-{disc}%</span>
                            )}
                            <div className="text-right">
                              <span className="text-[#E10600] text-xs font-black block">₹{game.price?.toLocaleString()}</span>
                              {disc > 0 && (
                                <span className="text-[9px] text-zinc-400 line-through">₹{game.steam_price?.toLocaleString()}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <button
                      onClick={() => {
                        navigate(`/games?search=${encodeURIComponent(searchQuery)}`);
                        setSearchFocused(false);
                        setSelectedIndex(-1);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 p-3.5 text-xs text-[#222222] hover:text-[#E10600] bg-[#F9FAF9] hover:bg-[#F3F4F3] cursor-pointer font-bold uppercase tracking-wider transition border-t border-[#E5E5E5]"
                    >
                      View all results
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </>
                ) : (
                  <div className="p-6 text-center flex flex-col items-center justify-center gap-2 select-none">
                    <Search className="w-8 h-8 text-zinc-400 mb-0.5" />
                    <p className="text-sm font-bold text-[#222222]">No games found</p>
                    <p className="text-xs text-zinc-500">Try another game or category</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Header Navigation Icons */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Account Icon Dropdown (desktop only; mobile uses bottom nav) */}
            <div className="relative hidden lg:block" ref={dropdownRef}>
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="p-3 md:p-2 text-[#555555] hover:text-[#111111] transition active:scale-95"
                aria-label="User Menu"
              >
                <User className="w-5 h-5" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-[#E5E5E5] rounded-2xl shadow-xl py-2 z-50 overflow-hidden">
                  {user ? (
                    <>
                      <div className="px-4 py-2.5 border-b border-[#F0F0F0] mb-1.5">
                        <p className="text-[9px] text-[#999999] uppercase tracking-widest font-black">Signed in as</p>
                        <p className="text-[#111111] text-xs font-bold truncate mt-0.5">{user.user_metadata?.full_name || user.email}</p>
                      </div>
                      <Link
                        to="/dashboard"
                        className="flex items-center gap-3 px-4 py-2 text-xs text-[#444444] hover:text-[#111111] hover:bg-[#F5F5F5] font-semibold transition rounded-lg mx-1 w-[calc(100%-8px)]"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <div className="w-4 h-4 flex items-center justify-center shrink-0">
                          <User className="w-3.5 h-3.5 text-[#999999]" />
                        </div>
                        My Account
                      </Link>

                      {(user?.email?.toLowerCase() === "pandiyarajan007123@gmail.com" || user?.user_metadata?.role === "admin") && (
                        <Link
                          to="/admin"
                          className="flex items-center gap-3 px-4 py-2 text-xs text-[#E00000] hover:text-[#E00000] hover:bg-[#F5F5F5] font-semibold transition rounded-lg mx-1 w-[calc(100%-8px)]"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          <div className="w-4 h-4 flex items-center justify-center shrink-0">
                            <LayoutDashboard className="w-3.5 h-3.5 text-[#E00000]" />
                          </div>
                          Admin Panel
                        </Link>
                      )}
                      <button
                        onClick={async () => {
                          setUserMenuOpen(false);
                          await handleLogout();
                        }}
                        disabled={logoutLoading}
                        className="text-left flex items-center gap-3 px-4 py-2 text-xs text-[#444444] hover:text-[#111111] hover:bg-[#F5F5F5] font-semibold transition rounded-lg mx-1 w-[calc(100%-8px)]"
                      >
                        <div className="w-4 h-4 flex items-center justify-center shrink-0">
                          <LogOut className="w-3.5 h-3.5 text-[#999999]" />
                        </div>
                        {logoutLoading ? "Logging out…" : "Log Out"}
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="px-4 py-2.5 border-b border-[#F0F0F0] mb-1.5">
                        <p className="text-[9px] text-[#999999] uppercase tracking-widest font-black">Guest</p>
                        <p className="text-[#555555] text-xs mt-0.5">Sign in to access your account</p>
                      </div>
                      <Link
                        to="/login"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[#444444] hover:text-[#111111] hover:bg-[#F5F5F5] font-semibold transition rounded-lg mx-1"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <User className="w-3.5 h-3.5 text-[#999999]" />
                        Sign In
                      </Link>
                      <Link
                        to="/signup"
                        className="flex items-center gap-2.5 px-4 py-2 text-xs text-[#E00000] hover:bg-[#E00000]/5 font-bold transition rounded-lg mx-1"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <User className="w-3.5 h-3.5" />
                        Create Account
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Wishlist (desktop only; mobile uses bottom nav) */}
            <Link to="/wishlist" aria-label="Wishlist" className="hidden lg:flex relative p-2.5 text-[#555555] hover:text-[#111111] transition active:scale-95 min-w-[44px] min-h-[44px] items-center justify-center">
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute top-1.5 right-1.5 bg-[#E00000] text-white text-[8px] rounded-full w-[14px] h-[14px] flex items-center justify-center font-bold leading-none">
                  {wishlistCount > 9 ? "9+" : wishlistCount}
                </span>
              )}
            </Link>

            {/* Cart (desktop only; mobile uses bottom nav) */}
            <Link
              to="/cart"
              id="header-cart-icon"
              aria-label="Shopping cart"
              className={`hidden lg:flex relative p-2.5 text-[#555555] hover:text-[#111111] transition min-w-[44px] min-h-[44px] items-center justify-center header-cart-btn ${
                isCartPulsing ? "scale-125 text-[#E00000] duration-300 header-cart-pulse" : "active:scale-95 duration-150"
              }`}
            >
              {showCartCheck ? (
                <Check className="w-5 h-5 text-[#E10600]" weight="bold" />
              ) : (
                <ShoppingCart className="w-5 h-5" />
              )}
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1.5 bg-[#E00000] text-white text-[8px] rounded-full w-[14px] h-[14px] flex items-center justify-center font-bold leading-none">
                  {cartCount > 9 ? "9+" : cartCount}
                </span>
              )}
            </Link>

            {/* Hamburger menu button — hidden on desktop, visible on mobile/tablet */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2.5 text-[#555555] hover:text-[#111111] transition active:scale-95 min-w-[44px] min-h-[44px] flex items-center justify-center lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

          </div>
        </div>
      </header>

      {/* MOBILE FULL-SCREEN NAVIGATION MENU */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-[#F8F8F8] flex flex-col font-sans select-none text-[#111111] lg:hidden">
          {/* TOP BAR */}
          <div className="bg-white flex items-center justify-between px-5 py-3.5 border-b border-[#EAEAEA] shrink-0">
            <span className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#111111]">
              Menu
            </span>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="w-9 h-9 rounded-full bg-[#F3F3F3] hover:bg-[#E7E7E7] text-[#111111] flex items-center justify-center transition"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Menu Content */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-5 pb-10 flex flex-col gap-5">
            {/* STORE SECTION */}
            <div>
              <span className="text-[10px] font-extrabold text-[#777777] tracking-[0.12em] uppercase px-1 mb-2 block">
                Store
              </span>
              <div className="bg-white rounded-2xl border border-[#EAEAEA] overflow-hidden divide-y divide-[#F2F2F2]">
                {renderMenuItem({ label: "Home", path: "/", icon: Home })}
                {renderMenuItem({ label: "All Games", path: "/games", icon: Gamepad2 })}
              </div>
            </div>

            {/* PLATFORMS SECTION */}
            <div>
              <span className="text-[10px] font-extrabold text-[#777777] tracking-[0.12em] uppercase px-1 mb-2 block">
                Platforms
              </span>
              {renderPlatformsSection()}
            </div>

            {/* DEALS & OFFERS SECTION */}
            <div>
              <span className="text-[10px] font-extrabold text-[#777777] tracking-[0.12em] uppercase px-1 mb-2 block">
                Deals &amp; Offers
              </span>
              {renderDealsSubmenu()}
            </div>

            {/* ACCOUNT SECTION */}
            <div>
              <span className="text-[10px] font-extrabold text-[#777777] tracking-[0.12em] uppercase px-1 mb-2 block">
                Account
              </span>
              {renderAccountSection()}
            </div>

            {/* SUPPORT SECTION — WHATSAPP ONLY */}
            <div>
              <span className="text-[10px] font-extrabold text-[#777777] tracking-[0.12em] uppercase px-1 mb-2 block">
                Support
              </span>
              <div className="bg-white rounded-2xl border border-[#EAEAEA] overflow-hidden">
                <a
                  href="https://wa.me/916379490178"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                  className="h-12 flex items-center justify-between px-4 bg-white text-[#222222] hover:bg-[#FAFAFA] font-medium transition-colors duration-150 select-none"
                  style={{ textDecoration: "none" }}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-5 h-5 flex items-center justify-center shrink-0">
                      <FaWhatsapp className="w-[18px] h-[18px] shrink-0" style={{ color: "#16A34A" }} />
                    </div>
                    <span className="text-[14px] truncate">WhatsApp Support</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#B4B4B4] shrink-0" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E5E5] h-16 px-2 pb-[env(safe-area-inset-bottom,0px)] grid grid-cols-5 items-center select-none shadow-[0_-4px_16px_rgba(0,0,0,0.05)]"
      >
        {[
          { label: "Home", path: "/", icon: Home },
          { label: "Games", path: "/games", icon: Gamepad2 },
          { label: "Wishlist", path: "/wishlist", icon: Heart, badge: wishlistCount },
          { label: "Cart", path: "/cart", icon: ShoppingCart, badge: cartCount },
          { label: "User", path: user ? "/dashboard" : "/login", icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = tab.path === "/"
            ? location.pathname === "/"
            : tab.path === "/games"
            ? location.pathname === "/games" || location.pathname.startsWith("/game")
            : location.pathname.startsWith(tab.path);
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={`relative flex flex-col items-center justify-center gap-1 h-full transition-colors ${
                active ? "text-[#E10600]" : "text-[#666666] hover:text-[#111111]"
              }`}
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-b-full bg-[#E10600]" />
              )}
              <div className="relative">
                <Icon className="w-5 h-5" weight="regular" />
                {tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-[#E10600] text-white text-[9px] rounded-full min-w-[16px] h-[16px] px-1 flex items-center justify-center font-extrabold leading-none">
                    {tab.badge > 9 ? "9+" : tab.badge}
                  </span>
                )}
              </div>
              <span className={`text-[10px] leading-none ${active ? "font-extrabold" : "font-semibold"}`}>
                {tab.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
};