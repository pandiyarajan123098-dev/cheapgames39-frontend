require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { createClient } = require("@supabase/supabase-js");
const helmet = require("helmet");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");
const app = express();
const rateLimit = require("express-rate-limit");

// 🔥 Configure trust proxy for reverse proxies / load balancers (Cloudflare, Render, Vercel, Railway, etc.)
app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: false,
  })
);

/* ================= RATE LIMITERS ================= */

const isProd = process.env.NODE_ENV === "production";

// 1. PUBLIC READ APIS: Games, Categories, Platforms, Settings, Batch Reviews (Generous limit for customers)
const publicReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 1500 : 100000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please slow down and try again.",
  },
});

// 2. USER READ APIS: Wishlist GET, Orders GET
const userReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 300 : 100000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please try again later.",
  },
});

// 3. ANALYTICS / TELEMETRY TRACKING
const analyticsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 600 : 100000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many analytics events.",
  },
});

// 4. WISHLIST MUTATIONS (Add/Remove)
const wishlistMutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 60 : 10000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many wishlist updates. Please try again in a moment.",
  },
});

// 5. ORDERS / CHECKOUT (Sensitive purchase endpoint)
const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 30 : 100000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many checkout or order attempts. Please try again in a few minutes.",
  },
});

// 6. CONTACT FORM SUBMISSION
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 10 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many contact attempts. Please try again later.",
  },
});

// 7. REVIEWS SUBMISSION
const reviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 20 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many review attempts. Please try again later.",
  },
});

// 8. ADMIN UPLOADS
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 15 : 10000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many upload attempts. Please try again in a few minutes.",
  },
});

// 9. CAPTCHA / AUTH VERIFICATION
const captchaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 30 : 10000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many verification attempts. Please try again later.",
  },
});

// 10. COUPONS & NEWSLETTER LIMITERS
const couponLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 30 : 10000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many coupon attempts. Please try again later.",
  },
});

const newsletterLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 10 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many subscription attempts. Please try again later.",
  },
});

// 11. GLOBAL SAFETY FALLBACK (Safety net for unmetered routes)
const globalFallbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 2000 : 100000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please try again later.",
  },
});

/* ================= IN-MEMORY CACHE ================= */
const cacheStore = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes cache duration (invalidated on admin writes)
const MAX_CACHE_ENTRIES = 200;

const getCache = (key) => {
  const item = cacheStore.get(key);
  if (!item) return null;
  if (Date.now() > item.expiry) {
    cacheStore.delete(key);
    return null;
  }
  return item.data;
};

const setCache = (key, data, durationMs = CACHE_DURATION) => {
  if (data === null || data === undefined) return;
  if (!cacheStore.has(key) && cacheStore.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cacheStore.keys().next().value;
    if (oldestKey !== undefined) cacheStore.delete(oldestKey);
  }
  cacheStore.set(key, {
    data,
    expiry: Date.now() + durationMs,
  });
};

const clearCache = (prefixOrKey) => {
  if (!prefixOrKey) {
    cacheStore.clear();
    return;
  }
  for (const key of cacheStore.keys()) {
    if (key === prefixOrKey || key.startsWith(`${prefixOrKey}:`) || key.startsWith(prefixOrKey)) {
      cacheStore.delete(key);
    }
  }
};

/* =====================================================
   ================= MIDDLEWARE ========================
===================================================== */

const allowedOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://cheapgames39.shop",
  "https://www.cheapgames39.shop",
  "https://cheapgames39store.shop",
  "https://www.cheapgames39store.shop"
];
if (process.env.CORS_ORIGINS) {
  const envOrigins = process.env.CORS_ORIGINS.split(",").map(o => o.trim().replace(/\/+$/, ""));
  envOrigins.forEach(o => {
    if (o && !allowedOrigins.includes(o)) {
      allowedOrigins.push(o);
    }
  });
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const isLocal = !isProd && (
        origin.startsWith("http://localhost:") ||
        origin.startsWith("http://127.0.0.1:") ||
        /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}(:\d+)?$/.test(origin) ||
        /^http:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?$/.test(origin) ||
        /^http:\/\/172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}(:\d+)?$/.test(origin)
      );
      const isVercelOrigin =
        /^https:\/\/cheapgames39(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin);
      if (isLocal || isVercelOrigin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

// Gzip compression for JSON/text payloads > 1KB
app.use((req, res, next) => {
  const acceptEncoding = req.headers["accept-encoding"] || "";
  if (!acceptEncoding.includes("gzip")) return next();

  const origJson = res.json.bind(res);
  res.json = (body) => {
    const raw = JSON.stringify(body);
    if (!raw || raw.length < 1024 || res.headersSent) {
      return origJson(body);
    }
    zlib.gzip(Buffer.from(raw), (err, compressed) => {
      if (err || res.headersSent) {
        return origJson(body);
      }
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.send(compressed);
    });
  };
  next();
});

app.use("/api/admin/upload", express.json({ limit: "10mb" }));
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* =====================================================
   ================= HEALTH CHECK ======================
===================================================== */
app.get("/api/health", globalFallbackLimiter, (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "CG39 Game Store API",
    timestamp: new Date().toISOString(),
  });
});

/* =====================================================
   ================= SUPABASE CLIENT ===================
===================================================== */

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const initializeStorageBucket = async () => {
  try {
    const { data: buckets, error: listError } = await supabase.storage.listBuckets();
    if (listError) {
      console.error("Error listing storage buckets on startup:", listError.message);
      return;
    }
    const hasAssetsBucket = buckets.some(b => b.name === "cg39-assets");
    if (!hasAssetsBucket) {
      console.log("Creating public storage bucket 'cg39-assets'...");
      const { error: createError } = await supabase.storage.createBucket("cg39-assets", {
        public: true,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
        fileSizeLimit: 5242880
      });
      if (createError) {
        console.error("Failed to create storage bucket:", createError.message);
      } else {
        console.log("Storage bucket 'cg39-assets' created successfully.");
      }
    }
  } catch (err) {
    console.error("Error during storage initialization:", err.message);
  }
};

/* ================= FAILSAFE ORDER COLUMN PACKAGING FALLBACK ================= */
const parseOrderAddressJSON = (addressString) => {
  if (addressString && addressString.startsWith("{")) {
    try {
      const parsed = JSON.parse(addressString);
      if (parsed && typeof parsed === "object") {
        return {
          address: parsed.address || "",
          delivery_details: parsed.delivery_details || null,
          delivery_method: parsed.delivery_method || "WhatsApp",
          admin_notes: parsed.admin_notes || null,
          payment_status: parsed.payment_status || "pending"
        };
      }
    } catch (e) {
      // ignore
    }
  }
  return {
    address: addressString || "",
    delivery_details: null,
    delivery_method: "WhatsApp",
    admin_notes: null,
    payment_status: "pending"
  };
};

const parseOrderFailsafe = (o) => {
  if (!o) return o;
  const copy = { ...o };

  // Set default values for possibly missing columns
  if (copy.payment_status === undefined) copy.payment_status = (copy.status === "completed" || copy.status === "delivered") ? "paid" : "pending";
  if (copy.delivery_method === undefined) copy.delivery_method = "WhatsApp";
  if (copy.delivery_details === undefined) copy.delivery_details = null;
  if (copy.admin_notes === undefined) copy.admin_notes = null;

  if (copy.billing_address && copy.billing_address.startsWith("{")) {
    try {
      const parsed = JSON.parse(copy.billing_address);
      if (parsed && typeof parsed === "object") {
        copy.billing_address = parsed.address || "";
        if (parsed.delivery_details !== undefined) copy.delivery_details = parsed.delivery_details;
        if (parsed.delivery_method !== undefined) copy.delivery_method = parsed.delivery_method;
        if (parsed.admin_notes !== undefined) copy.admin_notes = parsed.admin_notes;
        if (parsed.payment_status !== undefined) {
          copy.payment_status = parsed.payment_status;
        } else {
          if (copy.status === "completed" || copy.status === "delivered") {
            copy.payment_status = "paid";
          }
        }
      }
    } catch (e) {
      // not a json package, leave as is
    }
  }
  return copy;
};

/* =====================================================
   ================= AUTH MIDDLEWARE ===================
===================================================== */

const verifyUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: "Invalid token" });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error("Auth error:", err.message);
    return res.status(401).json({ error: "Authentication failed" });
  }
};

const ADMIN_EMAILS = new Set([
  "pandiyarajan007123@gmail.com",
  "ff6869178@gmail.com",
]);

const verifyAdmin = async (req, res, next) => {
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", req.user.id)
      .maybeSingle();

    const isAdmin = (profile && profile.role === "admin") || 
      (req.user.email && ADMIN_EMAILS.has(req.user.email.toLowerCase()));

    if (!isAdmin) {
      return res.status(403).json({
        error: "Admin access required",
      });
    }

    next();
  } catch (err) {
    return res.status(403).json({
      error: "Access denied",
    });
  }
};


/* =====================================================
   ================= SHARED HELPERS ====================
===================================================== */

const MAX_QUANTITY_PER_ITEM = 10;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidUUID(str) {
  return typeof str === "string" && UUID_REGEX.test(str);
}

function sanitizePostgrestTerm(val, maxLen = 100) {
  if (typeof val !== "string") return "";
  return val
    .trim()
    .slice(0, maxLen)
    .replace(/[,()"\\*%_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isSafeImageUrl(url) {
  if (!url) return true;
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function scrubCustomerOrder(order) {
  const copy = parseOrderFailsafe(order);
  if (!copy) return copy;
  delete copy.admin_notes;
  if (copy.status !== "delivered" && copy.status !== "completed") {
    delete copy.delivery_details;
  }
  return copy;
}

const validateUTR = (utr) => {
  if (!utr || typeof utr !== "string") return false;
  const trimmed = utr.trim();
  const regex = /^[a-zA-Z0-9]{8,35}$/;
  return regex.test(trimmed);
};

const validateImage = (buffer) => {
  if (!buffer || buffer.length < 12) {
    return { valid: false, error: "Empty or too small file" };
  }

  // 1. Check magic bytes / signatures
  // JPEG: FF D8 FF
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    // Check end of image marker (FF D9) in the last 128 bytes
    const lastBytes = buffer.subarray(Math.max(0, buffer.length - 128));
    let hasEoi = false;
    for (let i = 0; i < lastBytes.length - 1; i++) {
      if (lastBytes[i] === 0xFF && lastBytes[i + 1] === 0xD9) {
        hasEoi = true;
        break;
      }
    }
    if (!hasEoi) {
      return { valid: false, error: "Corrupted JPEG (missing end marker)" };
    }
    return { valid: true, mimeType: "image/jpeg", ext: ".jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47 &&
    buffer[4] === 0x0D && buffer[5] === 0x0A && buffer[6] === 0x1A && buffer[7] === 0x0A
  ) {
    // Check PNG end marker IEND (49 45 4E 44 AE 42 60 82) in the last 16 bytes
    const lastBytes = buffer.subarray(Math.max(0, buffer.length - 16));
    let hasIend = false;
    for (let i = 0; i < lastBytes.length - 7; i++) {
      if (
        lastBytes[i] === 0x49 && lastBytes[i+1] === 0x45 &&
        lastBytes[i+2] === 0x4E && lastBytes[i+3] === 0x44 &&
        lastBytes[i+4] === 0xAE && lastBytes[i+5] === 0x42 &&
        lastBytes[i+6] === 0x60 && lastBytes[i+7] === 0x82
      ) {
        hasIend = true;
        break;
      }
    }
    if (!hasIend) {
      return { valid: false, error: "Corrupted PNG (missing IEND chunk)" };
    }
    return { valid: true, mimeType: "image/png", ext: ".png" };
  }

  // WebP: RIFF (52 49 46 46) at 0-3, WEBP (57 45 42 50) at 8-11
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    // Check WebP size matches
    const size = buffer.readUInt32LE(4);
    if (Math.abs((size + 8) - buffer.length) > 1024) {
      return { valid: false, error: "Corrupted WebP (size mismatch)" };
    }
    return { valid: true, mimeType: "image/webp", ext: ".webp" };
  }

  return { valid: false, error: "Unsupported image format or invalid signature" };
};

const logAdminAction = async ({
  adminUserId,
  action,
  resourceType,
  resourceId,
  description,
  metadata
}) => {
  try {
    const { error } = await supabase
      .from("activity_logs")
      .insert({
        admin_user_id: adminUserId,
        action,
        resource_type: resourceType,
        resource_id: resourceId,
        description,
        metadata: metadata || {}
      });

    if (error) {
      console.error("Audit log insertion failed:", error.message);
    }
  } catch (err) {
    console.error("Failed to write audit log:", err.message);
  }
};

/* =====================================================
   ================= HEALTH CHECK ======================
===================================================== */

app.get("/", (req, res) => {
  res.status(200).json({ message: "Backend Running" });
});

/* =====================================================
   ================= RECAPTCHA VERIFY ==================
===================================================== */

app.post("/api/verify-captcha", captchaLimiter, async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ success: false, error: "Missing captcha token." });
    }

    const secretKey = process.env.RECAPTCHA_SECRET_KEY;
    if (!secretKey) {
      console.error("RECAPTCHA_SECRET_KEY is not set in environment.");
      return res.status(500).json({ success: false, error: "Server captcha configuration error." });
    }

    // Google reCAPTCHA v2 verification
    const params = new URLSearchParams();
    params.append("secret", secretKey);
    params.append("response", token);
    if (req.ip) params.append("remoteip", req.ip);

    const googleRes = await fetch(
      `https://www.google.com/recaptcha/api/siteverify`,
      {
        method: "POST",
        body: params,
      }
    );

    const data = await googleRes.json();

    if (data.success) {
      return res.status(200).json({ success: true });
    } else {
      console.warn("reCAPTCHA verification failed:", data["error-codes"]);
      return res.status(400).json({
        success: false,
        error: "Captcha verification failed. Please try again.",
        codes: data["error-codes"],
      });
    }
  } catch (err) {
    console.error("verify-captcha error:", err.message);
    return res.status(500).json({ success: false, error: "Internal server error during captcha verification." });
  }
});

/* =====================================================
   ===================== GAMES =========================
===================================================== */

const ALLOWED_GAMES_QUERY_KEYS = [
  "page",
  "limit",
  "search",
  "category",
  "platform",
  "product_type",
  "maxPrice",
  "minSteamPrice",
  "sortBy",
  "is_new",
  "is_bundle",
  "include_banners",
  "include_locked",
  "fields",
];

const getGamesCacheKey = (query) => {
  const serialized = ALLOWED_GAMES_QUERY_KEYS
    .filter(k => query && query[k] !== undefined && query[k] !== "" && typeof query[k] === "string")
    .map(k => `${k}=${query[k].trim().toLowerCase()}`)
    .join("&");
  return `games:${serialized || "default"}`;
};

const CONFIRMED_ORDER_STATUSES = new Set([
  "processing",
  "delivery",
  "delivered",
  "completed",
  "paid",
]);

/**
 * Aggregates all-time and 30-day confirmed customer purchase counts and revenue per game.
 */
const getGamePurchaseMetrics = async () => {
  const cached = getCache("games:purchase_metrics");
  if (cached) return cached;

  try {
    const { data, error } = await supabase
      .from("order_items")
      .select("game_id, quantity, price, orders!inner(status, payment_status, created_at)");

    if (error) {
      console.warn("Purchase metrics query error:", error.message);
      return {};
    }

    const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const metrics = {};

    (data || []).forEach((item) => {
      if (!item?.game_id || !item?.orders) return;
      const status = (item.orders.status || "").toLowerCase();
      const payStatus = (item.orders.payment_status || "").toLowerCase();
      if (status === "cancelled" || payStatus === "rejected") return;
      const confirmed =
        CONFIRMED_ORDER_STATUSES.has(status) ||
        payStatus === "paid" ||
        payStatus === "verified";
      if (!confirmed) return;

      const qty = Math.max(1, Number(item.quantity) || 1);
      const rev = (Number(item.price) || 0) * qty;
      const createdMs = new Date(item.orders.created_at || 0).getTime();

      if (!metrics[item.game_id]) {
        metrics[item.game_id] = { sales_count: 0, recent_sales_count: 0, sales_revenue: 0 };
      }
      metrics[item.game_id].sales_count += qty;
      metrics[item.game_id].sales_revenue += rev;
      if (createdMs >= thirtyDaysAgoMs) {
        metrics[item.game_id].recent_sales_count += qty;
      }
    });

    setCache("games:purchase_metrics", metrics, CACHE_DURATION);
    return metrics;
  } catch (err) {
    console.warn("Purchase metrics error:", err.message);
    return {};
  }
};

app.get("/api/games", publicReadLimiter, async (req, res) => {
  try {
    const { page, limit, search, category, platform, product_type, maxPrice, minSteamPrice, sortBy, is_new, is_bundle, include_banners, include_locked, fields } = req.query;
    const isSummaryMode = fields === "summary";

    const cacheKey = getGamesCacheKey(req.query);
    const cached = getCache(cacheKey);
    if (cached) {
      res.setHeader("Cache-Control", "public, max-age=10, s-maxage=30, stale-while-revalidate=60");
      return res.status(200).json(cached);
    }

    // Parallelize banner category, unlocked platform lookups, and purchase metrics
    const cachedBannerCats = getCache("categories:banners");
    const cachedUnlocked = include_locked !== "true" ? getCache("platforms:unlocked") : null;
    const [bannerCatsRes, unlockedPlatsRes, purchaseMetrics] = await Promise.all([
      cachedBannerCats
        ? Promise.resolve({ data: cachedBannerCats, error: null })
        : supabase.from("categories").select("id").in("name", ["Banners", "Promo Banners"]),
      include_locked !== "true" && !cachedUnlocked
        ? supabase.from("platforms").select("*").eq("is_active", true).eq("is_locked", false)
        : Promise.resolve({ data: cachedUnlocked, error: null }),
      getGamePurchaseMetrics(),
    ]);

    if (bannerCatsRes.error) throw bannerCatsRes.error;
    if (unlockedPlatsRes.error) throw unlockedPlatsRes.error;

    if (!cachedBannerCats && Array.isArray(bannerCatsRes.data)) {
      setCache("categories:banners", bannerCatsRes.data, CACHE_DURATION);
    }
    if (include_locked !== "true" && !cachedUnlocked && Array.isArray(unlockedPlatsRes.data) && unlockedPlatsRes.data.length > 0) {
      setCache("platforms:unlocked", unlockedPlatsRes.data, CACHE_DURATION);
    }

    const bannerIds = (bannerCatsRes.data || []).map(c => c.id);
    const unlockedPlatformIds = include_locked !== "true"
      ? (unlockedPlatsRes.data || []).map(p => p.id)
      : [];

    const isPaginated = page !== undefined || limit !== undefined;
    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const pageVal = Number.isFinite(parsedPage) ? Math.max(0, Math.min(10000, parsedPage)) : 0;
    const limitVal = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(100, parsedLimit)) : 12;

    const selectClause = isSummaryMode
      ? `id, title, price, steam_price, image_url, category_id, platform, platform_id, is_new, is_bundle, in_stock, display_order, created_at, categories(name), platforms(id, name, slug, account_type_label, is_locked)`
      : `*, categories(name), platforms(*)`;

    let query = supabase.from("games").select(selectClause, isPaginated ? { count: "exact" } : {});

    if (include_banners !== "true" && bannerIds.length > 0) {
      query = query.not("category_id", "in", `(${bannerIds.join(",")})`);
    }

    if (include_locked !== "true") {
      if (unlockedPlatformIds.length > 0) {
        query = query.in("platform_id", unlockedPlatformIds);
      } else {
        const emptyResult = isPaginated
          ? { games: [], total: 0, page: 0, limit: limitVal }
          : [];
        res.setHeader("Cache-Control", "no-store");
        return res.status(200).json(emptyResult);
      }
    }

    // Apply category filter (supports both UUID and name)
    if (typeof category === "string" && category.trim()) {
      if (isValidUUID(category)) {
        query = query.eq("category_id", category);
      } else {
        const catClean = sanitizePostgrestTerm(category, 80);
        if (catClean.length > 0) {
          const { data: catDataList } = await supabase
            .from("categories")
            .select("id")
            .ilike("name", catClean)
            .limit(1);
          const catData = catDataList && catDataList.length > 0 ? catDataList[0] : null;
          if (catData) {
            query = query.eq("category_id", catData.id);
          } else {
            query = query.eq("category_id", "00000000-0000-0000-0000-000000000000");
          }
        }
      }
    }

    // Apply platform filter (database-driven lookup)
    if (typeof platform === "string" && platform.trim()) {
      if (isValidUUID(platform)) {
        query = query.eq("platform_id", platform);
      } else {
        const platClean = sanitizePostgrestTerm(platform, 80);
        if (platClean.length > 0) {
          const { data: platDataList } = await supabase
            .from("platforms")
            .select("id, is_locked, is_active")
            .or(`slug.ilike.${platClean},name.ilike.${platClean}`)
            .limit(1);

          const platData = platDataList && platDataList.length > 0 ? platDataList[0] : null;

          if (platData) {
            if (include_locked !== "true" && platData.is_locked) {
              // Requested platform is locked
              const emptyResult = isPaginated
                ? { games: [], total: 0, page: pageVal, limit: limitVal }
                : [];
              setCache(cacheKey, emptyResult, CACHE_DURATION);
              res.setHeader("Cache-Control", "public, max-age=10, s-maxage=30, stale-while-revalidate=60");
              return res.status(200).json(emptyResult);
            }
            query = query.eq("platform_id", platData.id);
          } else {
            query = query.ilike("platform", platClean);
          }
        }
      }
    }

    // Apply maxPrice filter
    if (maxPrice) {
      const priceNum = parseFloat(maxPrice);
      if (!isNaN(priceNum)) {
        query = query.lte("price", priceNum);
      }
    }

    // Apply minSteamPrice filter
    if (minSteamPrice) {
      const steamNum = parseFloat(minSteamPrice);
      if (!isNaN(steamNum)) {
        query = query.gte("steam_price", steamNum);
      }
    }

    // Apply product_type filter
    if (product_type) {
      const pt = String(product_type).toLowerCase();
      if (pt === "game") {
        query = query.is("is_bundle", false)
          .not("title", "ilike", "%account%")
          .not("title", "ilike", "%dlc%");
      } else if (pt === "account") {
        query = query.ilike("title", "%account%");
      } else if (pt === "dlc") {
        query = query.or("title.ilike.%dlc%,title.ilike.%expansion%");
      }
    }

    // Apply latest / combo filters
    if (is_new === "true") {
      query = query.eq("is_new", true);
    }
    if (is_bundle === "true") {
      const { data: bundleCat } = await supabase
        .from("categories")
        .select("id")
        .ilike("name", "Bundle games")
        .limit(1)
        .maybeSingle();
      if (bundleCat?.id) {
        query = query.or(`is_bundle.eq.true,category_id.eq.${bundleCat.id}`);
      } else {
        query = query.eq("is_bundle", true);
      }
    }

    // Apply search query (sanitized against PostgREST operator characters and wildcards)
    if (typeof search === "string" && search.trim()) {
      const q = sanitizePostgrestTerm(search, 100);
      if (q.length > 0) {
        query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
      }
    }

    // Apply sorting
    if (sortBy === "price_asc") {
      query = query.order("price", { ascending: true });
    } else if (sortBy === "price_desc") {
      query = query.order("price", { ascending: false });
    } else if (sortBy === "newest") {
      query = query.order("created_at", { ascending: false });
    } else if (sortBy === "discount") {
      query = query.order("price", { ascending: true });
    } else {
      query = query.order("display_order", { ascending: true });
    }

    const shapeSummaryRows = (rows) => {
      if (!Array.isArray(rows)) return [];
      return rows.map((row) => {
        const m = purchaseMetrics[row.id] || { sales_count: 0, recent_sales_count: 0, sales_revenue: 0 };
        const enriched = {
          ...row,
          sales_count: m.sales_count,
          recent_sales_count: m.recent_sales_count,
          sales_revenue: Math.round(m.sales_revenue * 100) / 100,
        };
        if (!isSummaryMode) return enriched;
        const catName = enriched.categories?.name?.toLowerCase();
        const keepDescription = Boolean(enriched.is_bundle || catName === "banners");
        if (keepDescription) return enriched;
        const { description, ...rest } = enriched;
        return rest;
      });
    };

    if (isPaginated) {
      const from = pageVal * limitVal;
      const to = from + limitVal - 1;
      query = query.range(from, to);

      const { data, count, error } = await query;
      if (error) throw error;

      const shapedData = shapeSummaryRows(data);
      const responsePayload = {
        games: shapedData,
        total: count !== null && count !== undefined ? count : shapedData.length,
        page: pageVal,
        limit: limitVal,
      };

      const hasFilters = Boolean(search || category || platform || product_type || maxPrice || minSteamPrice || is_new || is_bundle);
      if (shapedData.length > 0 || hasFilters) {
        setCache(cacheKey, responsePayload, CACHE_DURATION);
      }
      res.setHeader("Cache-Control", "public, max-age=10, s-maxage=30, stale-while-revalidate=60");
      return res.status(200).json(responsePayload);
    } else {
      const { data, error } = await query;
      if (error) throw error;

      const responsePayload = shapeSummaryRows(data);
      const hasFilters = Boolean(search || category || platform || product_type || maxPrice || minSteamPrice || is_new || is_bundle);
      if (responsePayload.length > 0 || hasFilters) {
        setCache(cacheKey, responsePayload, CACHE_DURATION);
      }
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
      return res.status(200).json(responsePayload);
    }
  } catch (err) {
    console.error("Fetch games error:", err);
    res.status(500).json({ error: "Failed to fetch games" });
  }
});

app.get("/api/games/:id", publicReadLimiter, async (req, res) => {
  try {
    if (!isValidUUID(req.params.id)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }
    const cacheKey = `game:${req.params.id}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.setHeader("Cache-Control", "public, max-age=30, s-maxage=120, stale-while-revalidate=300");
      return res.status(200).json(cached);
    }

    const { data, error } = await supabase
      .from("games")
      .select(`*, categories(name), platforms(*)`)
      .eq("id", req.params.id)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: "Game not found" });
    }

    // If game's platform is locked, mark is_platform_locked
    const payload = (data.platforms && data.platforms.is_locked)
      ? {
          ...data,
          is_platform_locked: true,
          locked_platform_name: data.platforms.name || data.platform
        }
      : data;

    setCache(cacheKey, payload, CACHE_DURATION);
    res.setHeader("Cache-Control", "public, max-age=30, s-maxage=120, stale-while-revalidate=300");
    res.status(200).json(payload);
  } catch (err) {
    console.error("Fetch game error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

/* =====================================================
   ===================== CATEGORIES ====================
===================================================== */

app.get("/api/categories", publicReadLimiter, async (req, res) => {
  try {
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    const cached = getCache("categories");
    if (cached) {
      return res.status(200).json(cached);
    }
    const { data, error } = await supabase
      .from("categories")
      .select("*");

    if (error) throw error;

    setCache("categories", data, CACHE_DURATION);
    res.status(200).json(data);
  } catch (err) {
    console.error("Category fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

/* =====================================================
   ===================== WISHLIST ======================
===================================================== */

app.get("/api/wishlist", userReadLimiter, verifyUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("wishlist")
      .select(`id, game_id, user_id, created_at, games(*, categories(id, name), platforms(*))`)
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    // Filter out rows where game might have been deleted or is null
    const validData = (data || []).filter((item) => item && item.games);

    res.status(200).json(validData);
  } catch (err) {
    console.error("Wishlist fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch wishlist" });
  }
});

app.post("/api/wishlist/:gameId", wishlistMutationLimiter, verifyUser, async (req, res) => {
  try {
    const { gameId } = req.params;
    if (!isValidUUID(gameId)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }
const { data: existing, error: existingError } = await supabase
  .from("wishlist")
  .select("id")
  .eq("user_id", req.user.id)
  .eq("game_id", gameId)
  .maybeSingle();

if (existing) {
  return res.status(400).json({
    error: "Already in wishlist"
  });
}
    const { error } = await supabase
      .from("wishlist")
      .insert([{ user_id: req.user.id, game_id: gameId }]);

    if (error) throw error;

    clearCache("reviews");
    res.status(201).json({ success: true });
  } catch (err) {
    console.error("Wishlist insert error:", err.message);
    res.status(500).json({ error: "Failed to add to wishlist" });
  }
});

app.delete("/api/wishlist/:gameId", wishlistMutationLimiter, verifyUser, async (req, res) => {
  try {
    const { gameId } = req.params;
    if (!isValidUUID(gameId)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }

    const { error } = await supabase
      .from("wishlist")
      .delete()
      .eq("user_id", req.user.id)
      .eq("game_id", gameId);

    if (error) throw error;

    res.status(200).json({ success: true });
  } catch (err) {
    console.error("Wishlist delete error:", err.message);
    res.status(500).json({ error: "Failed to remove from wishlist" });
  }
});

/* =====================================================
   ===================== REVIEWS =======================
===================================================== */

/* ================= STORE REVIEWS SUMMARY ENDPOINT ================= */
app.get("/api/reviews/summary", publicReadLimiter, async (req, res) => {
  try {
    const cachedSummary = getCache("reviews:summary");
    if (cachedSummary) {
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
      return res.status(200).json(cachedSummary);
    }

    const { data: reviews, error: reviewErr } = await supabase
      .from("reviews")
      .select("id, game_id, user_id, rating, comment, status, created_at")
      .or("status.eq.approved,status.is.null")
      .order("created_at", { ascending: false });

    if (reviewErr) throw reviewErr;

    const visibleReviews = reviews || [];

    const totalReviews = visibleReviews.length;
    if (totalReviews === 0) {
      const emptySummary = {
        averageRating: 0,
        totalReviews: 0,
        distribution: [0, 0, 0, 0, 0],
        recentReviews: [],
      };
      setCache("reviews:summary", emptySummary, CACHE_DURATION);
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
      return res.status(200).json(emptySummary);
    }

    const distribution = [0, 0, 0, 0, 0];
    let ratingSum = 0;
    visibleReviews.forEach((r) => {
      const rating = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
      ratingSum += Number(r.rating) || 0;
      distribution[rating - 1] += 1;
    });

    const averageRating = Number((ratingSum / totalReviews).toFixed(1));
    const topReviews = visibleReviews.slice(0, 12);

    const userIds = [...new Set(topReviews.map((r) => r.user_id).filter(Boolean))];
    const gameIds = [...new Set(topReviews.map((r) => r.game_id).filter(Boolean))];

    const [profilesRes, gamesRes] = await Promise.all([
      userIds.length > 0
        ? supabase.from("profiles").select("id, full_name").in("id", userIds)
        : Promise.resolve({ data: [] }),
      gameIds.length > 0
        ? supabase.from("games").select("id, title").in("id", gameIds)
        : Promise.resolve({ data: [] }),
    ]);

    const profilesMap = {};
    (profilesRes.data || []).forEach((p) => {
      profilesMap[p.id] = p.full_name;
    });

    const gamesMap = {};
    (gamesRes.data || []).forEach((g) => {
      gamesMap[g.id] = g.title;
    });

    const recentReviews = topReviews.map(({ user_id, ...rest }) => ({
      ...rest,
      is_verified: true,
      game_title: gamesMap[rest.game_id] || "Store Purchase",
      profiles: {
        full_name: profilesMap[user_id] || "Verified Customer",
      },
    }));

    const summaryPayload = {
      averageRating,
      totalReviews,
      distribution,
      recentReviews,
    };
    setCache("reviews:summary", summaryPayload, CACHE_DURATION);
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    res.status(200).json(summaryPayload);
  } catch (err) {
    console.error("Reviews summary fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch reviews summary" });
  }
});

/* ================= BATCH REVIEWS ENDPOINT ================= */
app.get("/api/reviews/batch", publicReadLimiter, async (req, res) => {
  try {
    const { gameIds } = req.query;
    if (!gameIds || typeof gameIds !== "string") {
      return res.status(200).json([]);
    }
    const ids = gameIds.split(",");
    const validIds = [...new Set(ids.filter(isValidUUID))].slice(0, 50);
    if (validIds.length === 0) {
      return res.status(200).json([]);
    }

    const { data: reviews, error: reviewErr } = await supabase
      .from("reviews")
      .select("id, game_id, user_id, rating, comment, status, created_at")
      .in("game_id", validIds)
      .order("created_at", { ascending: false });

    if (reviewErr) throw reviewErr;

    if (!reviews || reviews.length === 0) {
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
      return res.status(200).json([]);
    }

    const userIds = [...new Set(reviews.map(r => r.user_id).filter(Boolean))];
    let profilesMap = {};
    
    if (userIds.length > 0) {
      const { data: profiles, error: profileErr } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", userIds);
        
      if (!profileErr && profiles) {
        profiles.forEach(p => {
          profilesMap[p.id] = p.full_name;
        });
      }
    }

    // Filter reviews using strict visibility rules:
    // - "approved" / null / undefined -> public
    const visibleReviews = reviews
      .filter(r => r.status === "approved" || r.status === null || r.status === undefined)
      .map(({ user_id, ...rest }) => ({
        ...rest,
        is_verified: true,
        profiles: {
          full_name: profilesMap[user_id] || "Verified Customer"
        }
      }));

    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    res.status(200).json(visibleReviews);
  } catch (err) {
    console.error("Batch review fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch batch reviews" });
  }
});

app.get("/api/reviews/:gameId", publicReadLimiter, async (req, res) => {
  try {
    if (!isValidUUID(req.params.gameId)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }
    const { data: reviews, error: reviewErr } = await supabase
      .from("reviews")
      .select("id, game_id, user_id, rating, comment, status, created_at")
      .eq("game_id", req.params.gameId)
      .order("created_at", { ascending: false });

    if (reviewErr) throw reviewErr;

    if (!reviews || reviews.length === 0) {
      res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
      return res.status(200).json([]);
    }

    const userIds = [...new Set(reviews.map(r => r.user_id).filter(Boolean))];
    let profilesMap = {};
    const verifiedUsers = new Set();
    
    if (userIds.length > 0) {
      const [profilesRes, ordersRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", userIds),
        supabase
          .from("orders")
          .select("user_id, order_items!inner(game_id)")
          .in("user_id", userIds)
          .in("status", ["completed", "delivered", "paid"])
          .eq("order_items.game_id", req.params.gameId),
      ]);

      if (!profilesRes.error && profilesRes.data) {
        profilesRes.data.forEach(p => {
          profilesMap[p.id] = p.full_name;
        });
      }

      if (!ordersRes.error && ordersRes.data) {
        ordersRes.data.forEach(o => {
          if (o.user_id) verifiedUsers.add(o.user_id);
        });
      }
    }

    // Optionally check if a user is logged in (to let them see their own pending/rejected reviews)
    let loggedInUserId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) {
        try {
          const { data: { user: authUser } } = await supabase.auth.getUser(token);
          if (authUser) loggedInUserId = authUser.id;
        } catch {
          // Ignore invalid token, fallback to guest
        }
      }
    }

    // Filter reviews using strict visibility rules and strip user_id from public response
    const visibleReviews = reviews
      .filter(r => {
        if (r.status === "approved" || r.status === null || r.status === undefined) {
          return true;
        }
        return loggedInUserId && String(r.user_id) === String(loggedInUserId);
      })
      .map(({ user_id, ...rest }) => ({
        ...rest,
        is_verified: verifiedUsers.has(user_id),
        profiles: {
          full_name: profilesMap[user_id] || "Verified Customer"
        }
      }));

    res.setHeader(
      "Cache-Control",
      loggedInUserId ? "private, no-store" : "public, max-age=30, stale-while-revalidate=120"
    );
    res.status(200).json(visibleReviews);
  } catch (err) {
    console.error("Review fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch reviews" });
  }
});

app.get("/api/reviews/eligible/:gameId", userReadLimiter, verifyUser, async (req, res) => {
  try {
    const { gameId } = req.params;
    if (!isValidUUID(gameId)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }

    // Check if user already reviewed
    const { data: existingReview, error: revErr } = await supabase
      .from("reviews")
      .select("id, rating, comment, status")
      .eq("user_id", req.user.id)
      .eq("game_id", gameId)
      .maybeSingle();

    if (revErr) throw revErr;

    // Check if user purchased in a valid order
    const { data: purchaseCheck, error: purchErr } = await supabase
      .from("orders")
      .select("id, order_items!inner(game_id)")
      .eq("user_id", req.user.id)
      .in("status", ["paid", "completed", "delivered"])
      .eq("order_items.game_id", gameId)
      .limit(1);

    if (purchErr) throw purchErr;

    const hasPurchased = purchaseCheck && purchaseCheck.length > 0;
    const hasActiveReview = existingReview && (existingReview.status === "pending" || existingReview.status === "approved");

    res.status(200).json({
      eligible: hasPurchased && (!existingReview || existingReview.status === "rejected"),
      hasPurchased,
      alreadyReviewed: !!hasActiveReview,
      reviewStatus: existingReview ? existingReview.status : null,
      existingReview
    });
  } catch (err) {
    console.error("Eligibility check error:", err.message);
    res.status(500).json({ error: "Failed to check eligibility" });
  }
});

// P4: Reviews — require purchase verification before allowing a review
app.post("/api/reviews", reviewLimiter, verifyUser, async (req, res) => {
  try {
    const { game_id, rating, comment } = req.body;

    // Input validation
    if (!game_id || !isValidUUID(String(game_id))) {
      return res.status(400).json({ error: "Valid Game ID required" });
    }

    const ratingNum = Number(rating);
    if (isNaN(ratingNum) || !Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ error: "Rating must be an integer between 1 and 5" });
    }

    const trimmedComment = comment ? comment.trim() : "";
    if (!trimmedComment || trimmedComment.length < 5 || trimmedComment.length > 1000) {
      return res.status(400).json({ error: "Comment must be between 5 and 1000 characters" });
    }

    // Verify duplicate review check (1 review per product)
    const { data: existingReview, error: dupError } = await supabase
      .from("reviews")
      .select("id, status")
      .eq("user_id", req.user.id)
      .eq("game_id", game_id)
      .maybeSingle();

    if (dupError) {
      console.error("Review duplicate check error:", dupError.message);
      return res.status(500).json({ error: "Failed to verify review status" });
    }

    if (existingReview && (existingReview.status === "pending" || existingReview.status === "approved")) {
      return res.status(400).json({ error: "You have already reviewed this game" });
    }

    // P4: Verify the user has a paid/completed order containing this game
    const { data: purchaseCheck, error: purchaseError } = await supabase
      .from("orders")
      .select("id, order_items!inner(game_id)")
      .eq("user_id", req.user.id)
      .in("status", ["paid", "completed", "delivered"])
      .eq("order_items.game_id", game_id)
      .limit(1);

    if (purchaseError) {
      console.error("Review purchase check error:", purchaseError.message);
      return res.status(500).json({ error: "Failed to verify purchase" });
    }

    if (!purchaseCheck || purchaseCheck.length === 0) {
      return res.status(403).json({ error: "You must purchase this game before submitting a review" });
    }

    // If there is an existing rejected review, delete it first to free the unique constraint
    if (existingReview && existingReview.status === "rejected") {
      const { error: delErr } = await supabase
        .from("reviews")
        .delete()
        .eq("id", existingReview.id);
      if (delErr) {
        console.error("Failed to delete rejected review:", delErr.message);
        return res.status(500).json({ error: "Failed to process review update" });
      }
    }

    // Insert the review with status default 'pending'
    const { error } = await supabase.from("reviews").insert([
      {
        user_id: req.user.id,
        game_id,
        rating: ratingNum,
        comment: trimmedComment,
        status: "pending"
      },
    ]);

    if (error) throw error;

    clearCache("reviews");
    res.status(201).json({ success: true });
  } catch (err) {
    console.error("Review insert error:", err.message);
    res.status(500).json({ error: "Failed to submit review" });
  }
});

/* =====================================================
   ===================== ORDERS ========================
===================================================== */

// ================= CREATE ORDER (P1: SERVER-SIDE PRICE CALCULATION) =================

app.post("/api/orders", orderLimiter, verifyUser, async (req, res) => {
  try {
    const {
      billing_name,
      billing_email,
      billing_address,
      billing_city,
      billing_zip,
      items,           // array of { game_id, quantity } — prices are IGNORED from client
      idempotency_key, // optional: UUID generated by frontend per checkout session
    } = req.body;

    // --- Billing Validation ---
    if (!billing_name || typeof billing_name !== "string" || billing_name.trim().length < 2) {
      return res.status(400).json({ error: "Invalid name" });
    }
    if (!billing_email || typeof billing_email !== "string" || !billing_email.includes("@") || billing_email.length > 254) {
      return res.status(400).json({ error: "Invalid email" });
    }
    // Part 3: Phone is optional but validated if provided
    const billing_phone = req.body.billing_phone;
    if (billing_phone && (typeof billing_phone !== "string" || billing_phone.trim().length > 20)) {
      return res.status(400).json({ error: "Invalid phone number" });
    }
    if (billing_address && (typeof billing_address !== "string" || billing_address.length > 300)) {
      return res.status(400).json({ error: "Address too long" });
    }
    if (billing_city && (typeof billing_city !== "string" || billing_city.length > 100)) {
      return res.status(400).json({ error: "City name too long" });
    }
    if (billing_zip && (typeof billing_zip !== "string" || billing_zip.length > 20)) {
      return res.status(400).json({ error: "ZIP code too long" });
    }

    // --- Items Validation & Aggregation ---
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "Order must contain at least one item" });
    }
    if (items.length > 50) {
      return res.status(400).json({ error: "Too many items in order" });
    }
    const aggregatedQuantities = new Map();
    for (const item of items) {
      if (!item || !item.game_id || !isValidUUID(String(item.game_id))) {
        return res.status(400).json({ error: "Invalid game ID in order" });
      }
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QUANTITY_PER_ITEM) {
        return res.status(400).json({ error: `Quantity must be between 1 and ${MAX_QUANTITY_PER_ITEM}` });
      }
      const key = String(item.game_id);
      const totalQty = (aggregatedQuantities.get(key) || 0) + qty;
      if (totalQty > MAX_QUANTITY_PER_ITEM) {
        return res.status(400).json({ error: `Total quantity per game cannot exceed ${MAX_QUANTITY_PER_ITEM}` });
      }
      aggregatedQuantities.set(key, totalQty);
    }

    // --- P1: SERVER-SIDE PRICE CALCULATION ---
    const gameIds = [...aggregatedQuantities.keys()];

    // Query actual prices from database — never trust client prices
    const { data: gamesFromDb, error: gamesError } = await supabase
      .from("games")
      .select("id, title, price, in_stock, platforms(id, name, is_locked)")
      .in("id", gameIds);

    if (gamesError) {
      console.error("Order: games fetch error:", gamesError.message);
      return res.status(500).json({ error: "Failed to validate order items" });
    }

    const gameMap = {};
    for (const g of (gamesFromDb || [])) {
      gameMap[g.id] = g;
    }

    const validatedItems = [];
    let serverTotal = 0;

    for (const [gameId, qty] of aggregatedQuantities.entries()) {
      const game = gameMap[gameId];

      if (!game) {
        return res.status(400).json({ error: `Game not found: ${gameId}` });
      }

      if (game.platforms && game.platforms.is_locked) {
        return res.status(400).json({
          error: `The product "${game.title}" is currently unavailable because the ${game.platforms.name} platform is temporarily locked. Please remove it from your cart to proceed.`
        });
      }

      if (game.in_stock === false) {
        return res.status(400).json({ error: `Game is out of stock: ${game.title}` });
      }

      if (!game.price || game.price <= 0) {
        return res.status(400).json({ error: `Invalid price configuration for: ${game.title}` });
      }

      const trustedPrice = Number(game.price);
      const lineTotal = trustedPrice * qty;

      validatedItems.push({
        game_id: gameId,
        quantity: qty,
        price: trustedPrice,
      });

      serverTotal += lineTotal;
    }

    serverTotal = Math.round(serverTotal * 100) / 100;

    if (serverTotal <= 0) {
      return res.status(400).json({ error: "Order total must be greater than zero" });
    }

    const safeIdempotencyKey = idempotency_key && isValidUUID(idempotency_key) ? idempotency_key : null;

    const { data: orderData, error: orderError } = await supabase.rpc("create_order_atomic", {
      p_user_id: req.user.id,
      p_billing_name: billing_name.trim(),
      p_billing_email: billing_email.trim().toLowerCase(),
      p_billing_phone: billing_phone ? billing_phone.trim() : null,
      p_billing_address: billing_address ? billing_address.trim() : null,
      p_billing_city: billing_city ? billing_city.trim() : null,
      p_billing_zip: billing_zip ? billing_zip.trim() : null,
      p_idempotency_key: safeIdempotencyKey,
      p_items: validatedItems,
    });

    if (orderError) {
      if (safeIdempotencyKey && (orderError.code === "23505" || (orderError.message && orderError.message.includes("idempotency_key")))) {
        const { data: existingOrder, error: fetchErr } = await supabase
          .from("orders")
          .select(`
            *,
            order_items (
              *,
              games (
                id,
                title,
                price,
                image_url
              )
            )
          `)
          .eq("idempotency_key", safeIdempotencyKey)
          .eq("user_id", req.user.id)
          .maybeSingle();

        if (!fetchErr && existingOrder) {
          return res.status(200).json(scrubCustomerOrder(existingOrder));
        }
      }
      console.error("Order creation RPC error:", orderError.message);
      return res.status(400).json({ error: "Failed to create order" });
    }

    if (orderData && orderData.user_id && orderData.user_id !== req.user.id) {
      return res.status(409).json({ error: "Idempotency key conflict. Please retry checkout." });
    }

    res.status(201).json(scrubCustomerOrder(orderData));
  } catch (err) {
    console.error("Order create error:", err.message);
    res.status(500).json({ error: "Failed to create order" });
  }
});

// P12: Payment submission — auth + ownership verified, transaction ID validated
app.put("/api/orders/:id", orderLimiter, verifyUser, async (req, res) => {
  try {
    const orderId = req.params.id;

    if (!isValidUUID(orderId)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ORDER_ID",
        message: "Invalid order ID"
      });
    }

    const { transaction_id } = req.body;

    // Check UTR validation
    if (!transaction_id || typeof transaction_id !== "string" || !validateUTR(transaction_id)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_TRANSACTION_ID",
        message: "Please enter a valid payment reference."
      });
    }

    const normalizedUtr = transaction_id.trim();

    // Verify the order belongs to this user
    const { data: existingOrder, error: fetchError } = await supabase
      .from("orders")
      .select("id, user_id, status, payment_status")
      .eq("id", orderId)
      .maybeSingle();

    if (fetchError || !existingOrder) {
      return res.status(404).json({
        success: false,
        code: "ORDER_NOT_FOUND",
        message: "Order not found."
      });
    }

    // P12: Ownership check — cannot submit payment for another user's order
    if (existingOrder.user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        code: "ORDER_ACCESS_DENIED",
        message: "You are not authorized to update this order."
      });
    }

    // Enforce payment state machine eligibility
    const isEligible = 
      (existingOrder.payment_status === "pending" || existingOrder.payment_status === "rejected") &&
      (existingOrder.status === "created" || existingOrder.status === "pending_payment");

    if (!isEligible) {
      return res.status(400).json({
        success: false,
        code: "ORDER_NOT_ELIGIBLE",
        message: "This order is not currently accepting payment details."
      });
    }

    // Case-insensitive duplicate UTR check
    const { data: duplicateOrder, error: dupError } = await supabase
      .from("orders")
      .select("id")
      .neq("id", orderId)
      .ilike("transaction_id", normalizedUtr)
      .maybeSingle();

    if (dupError) throw dupError;

    if (duplicateOrder) {
      return res.status(400).json({
        success: false,
        code: "DUPLICATE_TRANSACTION_ID",
        message: "This payment reference has already been submitted."
      });
    }

    const { data, error } = await supabase
      .from("orders")
      .update({
        transaction_id: normalizedUtr,
        payment_status: "verification_pending",
      })
      .eq("id", orderId)
      .eq("user_id", req.user.id) // Double-check ownership at DB level
      .select(`
        *,
        order_items (
          *,
          games (
            id,
            title,
            price,
            image_url
          )
        )
      `)
      .single();

    if (error) {
      if (error.code === "23505" || error.message.includes("transaction_id")) {
        return res.status(400).json({
          success: false,
          code: "DUPLICATE_TRANSACTION_ID",
          message: "This payment reference has already been submitted."
        });
      }
      throw error;
    }

    res.status(200).json(scrubCustomerOrder(data));
  } catch (err) {
    console.error("Order update error:", err.message);
    res.status(500).json({
      success: false,
      code: "SERVER_ERROR",
      message: "Unable to submit your payment reference right now. Please try again."
    });
  }
});

/* ================= P3: CUSTOMER HISTORY (must be BEFORE /:id) ================= */
app.get("/api/orders/user", userReadLimiter, verifyUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("orders")
      .select(`
        *,
        order_items (
          *,
          games (
            id,
            title,
            price,
            steam_price,
            image_url
          )
        )
      `)
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const scrubbedData = (data || []).map(scrubCustomerOrder);

    res.status(200).json(scrubbedData);
  } catch (err) {
    console.error("Fetch user orders error:", err.message);
    res.status(500).json({ error: "Failed to fetch user orders" });
  }
});

/* ================= P2: ORDER DETAILS — AUTH + OWNERSHIP REQUIRED ================= */
app.get("/api/orders/:id", userReadLimiter, verifyUser, async (req, res) => {
  try {
    const orderId = req.params.id;

    if (!isValidUUID(orderId)) {
      return res.status(400).json({ error: "Invalid order ID" });
    }

    const { data, error } = await supabase
      .from("orders")
      .select(`
        *,
        order_items (
          *,
          games (
            id,
            title,
            price,
            steam_price,
            image_url
          )
        )
      `)
      .eq("id", orderId)
      .maybeSingle();

    if (error) {
      console.error("Fetch order details error:", error.message);
      return res.status(500).json({ error: "Failed to fetch order details" });
    }

    if (!data) {
      // Return 404 regardless of whether it belongs to someone else — don't leak existence
      return res.status(404).json({ error: "Order not found" });
    }

    // P2: Ownership check — customer can only view their own orders
    // Admins are handled separately via /api/admin/orders
    if (data.user_id !== req.user.id) {
      // Return 404 to avoid leaking that the order exists
      return res.status(404).json({ error: "Order not found" });
    }

    const parsedData = scrubCustomerOrder(data);

    res.status(200).json(parsedData);
  } catch (err) {
    console.error("Fetch order details error:", err.message);
    res.status(500).json({ error: "Failed to fetch order details" });
  }
});

/* ================= ADMIN ORDER MANAGEMENT & STATS ================= */
app.get("/api/admin/orders", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { data: orders, error } = await supabase
      .from("orders")
      .select(`
        *,
        order_items (
          *,
          games (
            title,
            image_url
          )
        )
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!orders || orders.length === 0) {
      return res.status(200).json([]);
    }

    const userIds = [...new Set(orders.map(o => o.user_id).filter(Boolean))];
    let profilesMap = {};

    if (userIds.length > 0) {
      const { data: profiles, error: profileErr } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", userIds);

      if (!profileErr && profiles) {
        profiles.forEach(p => {
          profilesMap[p.id] = {
            full_name: p.full_name,
            email: p.email
          };
        });
      }
    }

    const ordersWithProfiles = orders.map(o => {
      const parsed = parseOrderFailsafe(o);
      return {
        ...parsed,
        profiles: profilesMap[parsed.user_id] || {
          full_name: "Verified Customer",
          email: parsed.billing_email || ""
        }
      };
    });

    res.status(200).json(ordersWithProfiles);
  } catch (err) {
    console.error("Admin fetch orders error:", err.message);
    res.status(500).json({ error: "Failed to fetch all orders" });
  }
});

app.put("/api/admin/orders/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const orderId = req.params.id;
    if (!isValidUUID(orderId)) {
      return res.status(400).json({ error: "Invalid order ID" });
    }

    const { 
      status, 
      payment_status, 
      transaction_id, 
      delivery_method, 
      delivery_details, 
      admin_notes 
    } = req.body;

    // Fetch existing order to verify existence
    const { data: existing, error: fetchErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();

    if (fetchErr || !existing) {
      return res.status(404).json({ error: "Order not found" });
    }

    const updates = {};

    // Define terminal/final statuses
    const terminalStatuses = ["cancelled", "completed", "delivered"];

    // 1. Payment status & mapped status
    if (payment_status !== undefined && payment_status !== null) {
      let newPaymentStatus = String(payment_status).trim().toLowerCase();
      // Backwards compatibility mapping
      if (newPaymentStatus === "paid") newPaymentStatus = "verified";
      if (newPaymentStatus === "failed") newPaymentStatus = "rejected";

      if (terminalStatuses.includes(existing.status)) {
        return res.status(400).json({ error: `Cannot update payment status of a ${existing.status} order` });
      }
      updates.payment_status = newPaymentStatus;
      if (newPaymentStatus === "verified") {
        updates.status = "processing";
        updates.verified_at = new Date().toISOString();
      } else if (newPaymentStatus === "rejected") {
        updates.status = "created";
      }
    }

    // 2. Explicit order status
    if (status !== undefined && status !== null) {
      let validStatus = String(status).trim().toLowerCase();
      // Backwards compatibility mapping
      if (validStatus === "pending_payment") validStatus = "created";
      if (validStatus === "submitted") validStatus = "created";
      if (validStatus === "delivered") validStatus = "delivery";

      if (existing.status !== validStatus) {
        if (terminalStatuses.includes(existing.status)) {
          return res.status(400).json({ error: `Cannot transition order status from terminal state: ${existing.status}` });
        }
        updates.status = validStatus;
        if (validStatus === "completed") {
          updates.completed_at = new Date().toISOString();
          updates.delivered_at = new Date().toISOString();
        } else if (validStatus === "cancelled") {
          updates.cancelled_at = new Date().toISOString();
        }
      }
    }

    // 3. Transaction ID
    if (transaction_id !== undefined && transaction_id !== null) {
      const normalizedUtr = String(transaction_id).trim();
      if (normalizedUtr !== "") {
        // Validate UTR format
        if (!validateUTR(normalizedUtr)) {
          return res.status(400).json({
            success: false,
            code: "INVALID_TRANSACTION_ID",
            message: "Please enter a valid payment reference."
          });
        }
        // Check for duplicates
        const { data: duplicateOrder, error: dupError } = await supabase
          .from("orders")
          .select("id")
          .neq("id", orderId)
          .ilike("transaction_id", normalizedUtr)
          .maybeSingle();

        if (dupError) throw dupError;

        if (duplicateOrder) {
          return res.status(400).json({
            success: false,
            code: "DUPLICATE_TRANSACTION_ID",
            message: "This payment reference has already been submitted."
          });
        }
        updates.transaction_id = normalizedUtr;
      } else {
        updates.transaction_id = null;
      }
    } else if (transaction_id === null) {
      updates.transaction_id = null;
    }

    // 4. Delivery Method
    if (delivery_method !== undefined) {
      updates.delivery_method = delivery_method ? String(delivery_method).trim() : "WhatsApp";
    }

    // 5. Delivery Details (credentials / message)
    if (delivery_details !== undefined) {
      updates.delivery_details = delivery_details ? String(delivery_details).trim() : null;
    }

    // 6. Admin Notes (private internal comments)
    if (admin_notes !== undefined) {
      updates.admin_notes = admin_notes ? String(admin_notes).trim() : null;
    }

    // If nothing to update, return existing
    if (Object.keys(updates).length === 0) {
      return res.status(200).json(existing);
    }

    let updateRes = await supabase
      .from("orders")
      .update(updates)
      .eq("id", orderId)
      .select(`
        *,
        order_items (
          *,
          games (
            id,
            title,
            price,
            image_url
          )
        )
      `)
      .single();

    // Fallback if optional schema columns (e.g. admin_notes/delivery_details) are not yet migrated in Supabase
    if (updateRes.error && updateRes.error.message && updateRes.error.message.includes("column")) {
      console.warn("Retrying admin order update with base status columns:", updateRes.error.message);
      const safeUpdates = {};
      if (updates.status !== undefined) safeUpdates.status = updates.status;
      if (updates.transaction_id !== undefined) safeUpdates.transaction_id = updates.transaction_id;

      // Pack delivery/notes fields inside billing_address
      const parsedAddressObj = parseOrderAddressJSON(existing.billing_address);
      const newAddress = updates.billing_address !== undefined ? updates.billing_address : parsedAddressObj.address;
      const newDetails = updates.delivery_details !== undefined ? updates.delivery_details : parsedAddressObj.delivery_details;
      const newMethod = updates.delivery_method !== undefined ? updates.delivery_method : parsedAddressObj.delivery_method;
      const newNotes = updates.admin_notes !== undefined ? updates.admin_notes : parsedAddressObj.admin_notes;
      const newPaymentStatus = updates.payment_status !== undefined ? updates.payment_status : parsedAddressObj.payment_status;

      safeUpdates.billing_address = JSON.stringify({
        address: newAddress,
        delivery_details: newDetails,
        delivery_method: newMethod,
        admin_notes: newNotes,
        payment_status: newPaymentStatus
      });

      updateRes = await supabase
        .from("orders")
        .update(safeUpdates)
        .eq("id", orderId)
        .select(`
          *,
          order_items (
            *,
            games (
              id,
              title,
              price,
              image_url
            )
          )
        `)
        .single();
    }

    if (updateRes.error) {
      if (updateRes.error.code === "23505" || (updateRes.error.message && updateRes.error.message.includes("transaction_id"))) {
        return res.status(400).json({
          success: false,
          code: "DUPLICATE_TRANSACTION_ID",
          message: "This payment reference has already been submitted."
        });
      }
      console.error("Admin order update DB error:", updateRes.error.message);
      return res.status(500).json({ error: "Failed to update order" });
    }

    // Log administrative action (Audit Logging)
    try {
      const logMetadata = { changes: {} };
      let actionType = null;
      let logDesc = "";

      // Check payment status changes
      if (updates.payment_status !== undefined && existing.payment_status !== updates.payment_status) {
        logMetadata.changes.payment_status = { previous: existing.payment_status, new: updates.payment_status };
        if (updates.payment_status === "verified") {
          actionType = "PAYMENT_VERIFIED";
          logDesc = `Payment verified for Order #${orderId.slice(0, 8)}`;
        } else if (updates.payment_status === "rejected") {
          actionType = "PAYMENT_REJECTED";
          logDesc = `Payment rejected for Order #${orderId.slice(0, 8)}`;
        } else {
          actionType = "PAYMENT_STATUS_CHANGED";
          logDesc = `Payment status changed to ${updates.payment_status} for Order #${orderId.slice(0, 8)}`;
        }
      }

      // Check order status changes
      if (updates.status !== undefined && existing.status !== updates.status) {
        logMetadata.changes.status = { previous: existing.status, new: updates.status };
        if (updates.status === "cancelled") {
          actionType = "ORDER_CANCELLED";
          logDesc = `Order #${orderId.slice(0, 8)} cancelled`;
        } else {
          actionType = "ORDER_STATUS_CHANGED";
          logDesc = `Order #${orderId.slice(0, 8)} status changed to ${updates.status}`;
        }
      }

      // Check delivery details updates (avoid saving secrets/passwords!)
      if (updates.delivery_details !== undefined && existing.delivery_details !== updates.delivery_details) {
        actionType = "DELIVERY_DETAILS_UPDATED";
        logDesc = `Delivery details updated for Order #${orderId.slice(0, 8)}`;
        logMetadata.changes.delivery_details = { updated: true };
      }

      // Check admin notes updates
      if (updates.admin_notes !== undefined && existing.admin_notes !== updates.admin_notes) {
        actionType = "ORDER_NOTES_CHANGED";
        logDesc = `Admin notes updated for Order #${orderId.slice(0, 8)}`;
        logMetadata.changes.admin_notes = { previous: existing.admin_notes, new: updates.admin_notes };
      }

      if (actionType) {
        await logAdminAction({
          adminUserId: req.user.id,
          action: actionType,
          resourceType: "ORDERS",
          resourceId: orderId,
          description: logDesc,
          metadata: logMetadata
        });
      }
    } catch (logErr) {
      console.error("Failed to log order edit audit:", logErr.message);
    }

    // Return the updated order with applied memory fields merged in case columns were pending migration
    clearCache("games");
    const parsedResult = parseOrderFailsafe(updateRes.error ? null : updateRes.data);
    res.status(200).json(parsedResult);
  } catch (err) {
    console.error("Admin order update error:", err.message);
    res.status(500).json({ error: "Failed to update order details" });
  }
});

/* =====================================================
   ================= ADMIN CATEGORIES ==================
   ===================================================== */

app.post("/api/admin/categories", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ error: "Invalid category name" });
    }

    const { data, error } = await supabase
      .from("categories")
      .insert([{ name: name.trim() }])
      .select()
      .single();

    if (error) {
      if (error.code === "23505") { // Unique key constraint
        return res.status(400).json({ error: "Category name already exists" });
      }
      throw error;
    }

    // Log administrative action
    try {
      await logAdminAction({
        adminUserId: req.user.id,
        action: "CATEGORY_CREATED",
        resourceType: "CATEGORIES",
        resourceId: data.id,
        description: `Category created: ${name.trim()}`,
        metadata: { name: name.trim() }
      });
    } catch (logErr) {
      console.error("Failed to log category creation audit:", logErr.message);
    }

    clearCache("categories");
    clearCache("games");
    res.status(201).json(data);
  } catch (err) {
    console.error("Admin create category error:", err.message);
    res.status(500).json({ error: "Failed to create category" });
  }
});

app.put("/api/admin/categories/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const catId = req.params.id;
    if (!isValidUUID(catId)) {
      return res.status(400).json({ error: "Invalid category ID" });
    }
    const { name } = req.body;
    
    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ error: "Invalid category name" });
    }

    // Fetch existing category before update
    const { data: existingCat } = await supabase
      .from("categories")
      .select("name")
      .eq("id", catId)
      .maybeSingle();

    const { data, error } = await supabase
      .from("categories")
      .update({ name: name.trim() })
      .eq("id", catId)
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return res.status(400).json({ error: "Category name already exists" });
      }
      throw error;
    }

    // Log administrative action
    try {
      if (existingCat) {
        await logAdminAction({
          adminUserId: req.user.id,
          action: "CATEGORY_RENAMED",
          resourceType: "CATEGORIES",
          resourceId: catId,
          description: `Category renamed from '${existingCat.name}' to '${name.trim()}'`,
          metadata: {
            previous_name: existingCat.name,
            new_name: name.trim()
          }
        });
      }
    } catch (logErr) {
      console.error("Failed to log category rename audit:", logErr.message);
    }

    clearCache("categories");
    clearCache("games");
    res.status(200).json(data);
  } catch (err) {
    console.error("Admin update category error:", err.message);
    res.status(500).json({ error: "Failed to update category" });
  }
});

app.delete("/api/admin/categories/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const catId = req.params.id;
    if (!isValidUUID(catId)) {
      return res.status(400).json({ error: "Invalid category ID" });
    }

    // Check if there are games referencing this category
    const { count, error: gameCountErr } = await supabase
      .from("games")
      .select("id", { count: "exact", head: true })
      .eq("category_id", catId);

    if (gameCountErr) throw gameCountErr;

    if (count > 0) {
      return res.status(400).json({ 
        error: "Cannot delete category because it contains games. Move or delete the games first." 
      });
    }

    // Fetch category name before delete to capture name
    const { data: existingCat } = await supabase
      .from("categories")
      .select("name")
      .eq("id", catId)
      .maybeSingle();

    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", catId);

    if (error) throw error;

    // Log administrative action
    try {
      if (existingCat) {
        await logAdminAction({
          adminUserId: req.user.id,
          action: "CATEGORY_DELETED",
          resourceType: "CATEGORIES",
          resourceId: catId,
          description: `Category deleted: ${existingCat.name}`,
          metadata: { name: existingCat.name }
        });
      }
    } catch (logErr) {
      console.error("Failed to log category deletion audit:", logErr.message);
    }

    clearCache("categories");
    clearCache("games");
    res.status(200).json({ success: true });
  } catch (err) {
    console.error("Admin delete category error:", err.message);
    res.status(500).json({ error: "Failed to delete category" });
  }
});

/* =====================================================
   ================= ADMIN CUSTOMERS ===================
   ===================================================== */

app.get("/api/admin/users", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { data: profiles, error: profErr } = await supabase
      .from("profiles")
      .select("*");

    if (profErr) throw profErr;

    // Fetch all orders to compute stats
    const { data: orders, error: ordErr } = await supabase
      .from("orders")
      .select("user_id, total_price, status");

    if (ordErr) throw ordErr;

    const userStats = {};
    orders.forEach(o => {
      if (!o.user_id) return;
      if (!userStats[o.user_id]) {
        userStats[o.user_id] = { count: 0, spent: 0 };
      }
      userStats[o.user_id].count += 1;
      if (["completed", "paid", "delivered", "processing"].includes(o.status)) {
        userStats[o.user_id].spent += (o.total_price || 0);
      }
    });

    const profilesWithStats = profiles.map(p => ({
      ...p,
      orders_count: userStats[p.id]?.count || 0,
      total_spent: userStats[p.id]?.spent || 0
    }));

    res.status(200).json(profilesWithStats);
  } catch (err) {
    console.error("Admin fetch users error:", err.message);
    res.status(500).json({ error: "Failed to fetch store users" });
  }
});

/* =====================================================
   ================= ADMIN SUPPORT =====================
   ===================================================== */

app.get("/api/admin/contacts", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("contact_message")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    res.status(200).json(data || []);
  } catch (err) {
    console.error("Admin fetch contact messages error:", err.message);
    res.status(500).json({ error: "Failed to fetch support messages" });
  }
});

/* =====================================================
   ================= ADMIN REVIEWS =====================
===================================================== */

app.get("/api/admin/reviews", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { data: reviews, error } = await supabase
      .from("reviews")
      .select(`
        *,
        games (
          title
        )
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!reviews || reviews.length === 0) {
      return res.status(200).json([]);
    }

    const userIds = [...new Set(reviews.map(r => r.user_id).filter(Boolean))];
    let profilesMap = {};

    if (userIds.length > 0) {
      const { data: profiles, error: profileErr } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", userIds);

      if (!profileErr && profiles) {
        profiles.forEach(p => {
          profilesMap[p.id] = {
            full_name: p.full_name,
            email: p.email
          };
        });
      }
    }

    // Check purchase history for all reviews to calculate verified status and load order info
    const verifiedUsersByGame = new Map();
    const { data: orders, error: orderErr } = await supabase
      .from("orders")
      .select(`
        id,
        user_id,
        status,
        order_items (
          game_id
        )
      `)
      .in("user_id", userIds)
      .in("status", ["completed", "delivered", "paid"]);

    if (!orderErr && orders) {
      orders.forEach(o => {
        if (o.order_items) {
          o.order_items.forEach(item => {
            verifiedUsersByGame.set(`${o.user_id}-${item.game_id}`, {
              order_id: o.id,
              status: o.status
            });
          });
        }
      });
    }

    const reviewsWithProfiles = reviews.map(r => {
      const orderInfo = verifiedUsersByGame.get(`${r.user_id}-${r.game_id}`);
      return {
        ...r,
        is_verified: !!orderInfo,
        purchase_info: orderInfo ? {
          order_id: orderInfo.order_id,
          status: orderInfo.status
        } : null,
        profiles: profilesMap[r.user_id] || {
          full_name: "Verified Customer",
          email: ""
        }
      };
    });

    res.status(200).json(reviewsWithProfiles);
  } catch (err) {
    console.error("Admin fetch reviews error:", err.message);
    res.status(500).json({ error: "Failed to fetch all reviews" });
  }
});

app.put("/api/admin/reviews/:id/status", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: "Invalid review ID" });
    }
    const { status } = req.body;
    if (!status || !["approved", "pending", "rejected"].includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }
    // Fetch existing review before update
    const { data: existingReview } = await supabase
      .from("reviews")
      .select("rating, comment, game_id, user_id, status")
      .eq("id", id)
      .maybeSingle();

    const { data, error } = await supabase
      .from("reviews")
      .update({ status })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    // Log administrative action
    try {
      if (existingReview) {
        const actionType = status === "approved" ? "REVIEW_APPROVED" : (status === "rejected" ? "REVIEW_REJECTED" : "REVIEW_STATUS_CHANGED");
        const desc = `Review for game ID ${existingReview.game_id} was ${status}`;
        await logAdminAction({
          adminUserId: req.user.id,
          action: actionType,
          resourceType: "REVIEWS",
          resourceId: id,
          description: desc,
          metadata: {
            previous_status: existingReview.status,
            new_status: status,
            rating: existingReview.rating
          }
        });
      }
    } catch (logErr) {
      console.error("Failed to log review update audit:", logErr.message);
    }

    clearCache("reviews");
    res.status(200).json(data);
  } catch (err) {
    console.error("Admin review status update error:", err.message);
    res.status(500).json({ error: "Failed to update review status" });
  }
});

app.delete("/api/admin/reviews/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: "Invalid review ID" });
    }
    // Fetch existing review details before deleting
    const { data: existingReview } = await supabase
      .from("reviews")
      .select("rating, game_id")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase
      .from("reviews")
      .delete()
      .eq("id", id);

    if (error) throw error;

    // Log administrative action
    try {
      if (existingReview) {
        await logAdminAction({
          adminUserId: req.user.id,
          action: "REVIEW_DELETED",
          resourceType: "REVIEWS",
          resourceId: id,
          description: `Review for game ID ${existingReview.game_id} deleted`,
          metadata: { rating: existingReview.rating }
        });
      }
    } catch (logErr) {
      console.error("Failed to log review deletion audit:", logErr.message);
    }

    clearCache("reviews");
    res.status(200).json({ success: true });
  } catch (err) {
    console.error("Admin review delete error:", err.message);
    res.status(500).json({ error: "Failed to delete review" });
  }
});

app.get("/api/admin/stats", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const [
      { count: productsCount },
      { count: usersCount },
      { data: allOrders, error: ordErr },
      { data: recentReviews },
    ] = await Promise.all([
      supabase.from("games").select("id", { count: "exact", head: true }),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("orders").select("total_price, status"),
      supabase.from("reviews").select("rating").limit(10),
    ]);

    if (ordErr) throw ordErr;

    const ordersCount = (allOrders || []).length;
    const completedOrders = (allOrders || []).filter(o => o.status === "completed" || o.status === "paid" || o.status === "delivered");
    const totalRevenue = completedOrders.reduce((sum, o) => sum + (o.total_price || 0), 0);

    const avgRating = recentReviews && recentReviews.length ? (recentReviews.reduce((sum, r) => sum + r.rating, 0) / recentReviews.length).toFixed(1) : 4.8;

    res.status(200).json({
      revenue: totalRevenue,
      orders: ordersCount,
      products: productsCount || 0,
      users: usersCount || 0,
      rating: parseFloat(avgRating)
    });
  } catch (err) {
    console.error("Admin stats fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch admin stats" });
  }
});

/* =====================================================
   ================= CONTACT ===========================
===================================================== */

app.post("/api/contact", contactLimiter, async (req, res) => {
  try {
    const { name, email, message } = req.body;

    if (!email || typeof email !== "string" || email.length > 254 || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (!message || typeof message !== "string" || message.trim().length < 5 || message.trim().length > 2000) {
      return res.status(400).json({ error: "Please enter a message between 5 and 2000 characters." });
    }
    if (name !== undefined && name !== null && (typeof name !== "string" || name.trim().length > 100)) {
      return res.status(400).json({ error: "Name must be 100 characters or fewer." });
    }

    const { error } = await supabase
      .from("contact_message")
      .insert([{
        name: (name && typeof name === "string" ? name : "Guest").trim() || "Guest",
        email: email.trim().toLowerCase(),
        message: message.trim()
      }]);

    if (error) {
      console.error("Contact DB insert error:", error.message);
      return res.status(500).json({ error: "Failed to send message. Please try again." });
    }

    return res.status(200).json({ success: true, message: "Your message has been sent successfully!" });
  } catch (err) {
    console.error("Contact form error:", err.message);
    return res.status(500).json({ error: "Failed to send message. Please try again." });
  }
});

app.post("/api/feedback", contactLimiter, async (req, res) => {
  try {
    const { type, category, rating, game_title, name, email, message } = req.body;

    const cleanType = type === "suggestion" ? "Suggestion" : "Feedback";
    const cleanCategory = typeof category === "string" ? category.trim().slice(0, 60) : "";
    const cleanGameTitle = typeof game_title === "string" ? game_title.trim().slice(0, 120) : "";
    const parsedRating = rating !== undefined && rating !== null && rating !== ""
      ? Math.max(1, Math.min(5, parseInt(rating, 10) || 0))
      : 0;

    if (!email || typeof email !== "string" || email.length > 254 || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (!message || typeof message !== "string" || message.trim().length < 5 || message.trim().length > 2000) {
      return res.status(400).json({ error: "Please enter at least 5 characters (max 2000)." });
    }
    if (name !== undefined && name !== null && (typeof name !== "string" || name.trim().length > 100)) {
      return res.status(400).json({ error: "Name must be 100 characters or fewer." });
    }

    const headerTags = [cleanType];
    if (cleanCategory) headerTags.push(cleanCategory);
    if (cleanType === "Feedback" && parsedRating >= 1 && parsedRating <= 5) {
      headerTags.push(`Rating: ${parsedRating}/5`);
    }

    const gameLine = cleanGameTitle ? `Requested Game: ${cleanGameTitle}\n` : "";
    const formattedMessage = `[${headerTags.join(" · ")}]\n${gameLine}${message.trim()}`;

    const { error } = await supabase
      .from("contact_message")
      .insert([{
        name: (name && typeof name === "string" ? name : "Guest").trim() || "Guest",
        email: email.trim().toLowerCase(),
        message: formattedMessage
      }]);

    if (error) {
      console.error("Feedback DB insert error:", error.message);
      return res.status(500).json({ error: "Failed to submit feedback. Please try again." });
    }

    return res.status(200).json({
      success: true,
      message: cleanType === "Suggestion"
        ? "Thank you! Your suggestion has been received."
        : "Thank you! Your feedback has been received."
    });
  } catch (err) {
    console.error("Feedback form error:", err.message);
    return res.status(500).json({ error: "Failed to submit feedback. Please try again." });
  }
});

/* =====================================================
   ================= SERVER START ======================
===================================================== */

const PORT = process.env.PORT || 5000;

app.post("/api/games", verifyUser, verifyAdmin, async (req, res) => {
  try {
  const {
    title,
    description,
    steam_price,
    price,
    category_id,
    image_url,
    is_new,
    is_bundle,
    in_stock,
    display_order,
    platform,
    platform_id
  } = req.body;

    if (!title || typeof title !== "string" || title.trim().length < 2 || title.trim().length > 200) {
      return res.status(400).json({ error: "Invalid title" });
    }

    if (!category_id || !isValidUUID(category_id)) {
      return res.status(400).json({ error: "Valid category ID required" });
    }

    if (image_url && !isSafeImageUrl(image_url)) {
      return res.status(400).json({ error: "Invalid image URL" });
    }

    // Check if category is a banner/promo banner category
    const { data: catRecord } = await supabase
      .from("categories")
      .select("name")
      .eq("id", category_id)
      .maybeSingle();

    const isBannerCategory = catRecord && (
      catRecord.name.toLowerCase() === "banners" || 
      catRecord.name.toLowerCase() === "promo banners"
    );

    const hasSteamPrice =
      steam_price !== undefined &&
      steam_price !== null &&
      String(steam_price).trim() !== "";

    if (!isBannerCategory) {
      if (!price || Number.isNaN(parseFloat(price)) || parseFloat(price) <= 0) {
        return res.status(400).json({ error: "Invalid price" });
      }
      if (hasSteamPrice) {
        const parsedSteam = parseFloat(steam_price);
        if (Number.isNaN(parsedSteam) || parsedSteam <= 0) {
          return res.status(400).json({ error: "Invalid steam price" });
        }
      }
    }

    // Validate platform_id or default to Steam
    let selectedPlatformId = platform_id;
    let selectedPlatformName = platform ? String(platform).trim() : "Steam";

    if (selectedPlatformId && isValidUUID(selectedPlatformId)) {
      const { data: plat } = await supabase
        .from("platforms")
        .select("id, name")
        .eq("id", selectedPlatformId)
        .maybeSingle();
      if (!plat) {
        return res.status(400).json({ error: "Invalid platform ID" });
      }
      selectedPlatformName = plat.name;
    } else {
      const { data: steamPlat } = await supabase
        .from("platforms")
        .select("id, name")
        .eq("slug", "steam")
        .maybeSingle();
      if (steamPlat) {
        selectedPlatformId = steamPlat.id;
        selectedPlatformName = steamPlat.name;
      }
    }

    const insertPayload = {
      title: title.trim(),
      description: description ? description.trim() : null,
      steam_price: isBannerCategory ? null : (hasSteamPrice ? parseFloat(steam_price) : null),
      price: isBannerCategory ? 0 : parseFloat(price),
      category_id: category_id,
      image_url: image_url ? image_url.trim() : null,
      platform: selectedPlatformName,
      platform_id: selectedPlatformId,
      is_new: !!is_new,
      is_bundle: !!is_bundle,
      in_stock: in_stock !== undefined ? !!in_stock : true,
      display_order: display_order ? parseInt(display_order) : 0,
    };

    let insertRes = await supabase
      .from("games")
      .insert([insertPayload])
      .select(`*, categories(name), platforms(*)`)
      .single();

    // Fallback if platform column is pending in Supabase schema
    if (insertRes.error && insertRes.error.message && insertRes.error.message.includes("column")) {
      console.warn("Retrying game create without platform column:", insertRes.error.message);
      const fallbackPayload = { ...insertPayload };
      delete fallbackPayload.platform;
      insertRes = await supabase
        .from("games")
        .insert([fallbackPayload])
        .select(`*, categories(name), platforms(*)`)
        .single();
    }

    if (insertRes.error) throw insertRes.error;

    // Log administrative action
    await logAdminAction({
      adminUserId: req.user.id,
      action: isBannerCategory ? "BANNER_CREATED" : "GAME_CREATED",
      resourceType: isBannerCategory ? "BANNERS" : "GAMES",
      resourceId: insertRes.data.id,
      description: `${isBannerCategory ? "Banner" : "Game"} created: ${title.trim()}`,
      metadata: { title: title.trim() }
    });

    clearCache("games");
    clearCache("game:");
    res.status(201).json({
      ...insertRes.data,
      platform: insertRes.data.platform || selectedPlatformName
    });

  } catch (err) {
    console.error("Create game error:", err);
    res.status(500).json({ error: "Failed to create game" });
  }
});

app.put("/api/games/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }

    // Fetch existing game before update to capture changes
    const { data: existingGame } = await supabase
      .from("games")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    const {
      title,
      description,
      steam_price,
      price,
      category_id,
      image_url,
      is_new,
      is_bundle,
      in_stock,
      display_order,
      platform,
      platform_id
    } = req.body;

    if (!title || typeof title !== "string" || title.trim().length < 2 || title.trim().length > 200) {
      return res.status(400).json({ error: "Invalid title" });
    }

    if (!category_id || !isValidUUID(category_id)) {
      return res.status(400).json({ error: "Valid category ID required" });
    }

    if (image_url && !isSafeImageUrl(image_url)) {
      return res.status(400).json({ error: "Invalid image URL" });
    }

    // Check if category is a banner/promo banner category
    const { data: catRecord } = await supabase
      .from("categories")
      .select("name")
      .eq("id", category_id)
      .maybeSingle();

    const isBannerCategory = catRecord && (
      catRecord.name.toLowerCase() === "banners" || 
      catRecord.name.toLowerCase() === "promo banners"
    );

    const hasSteamPrice =
      steam_price !== undefined &&
      steam_price !== null &&
      String(steam_price).trim() !== "";

    if (!isBannerCategory) {
      if (!price || Number.isNaN(parseFloat(price)) || parseFloat(price) <= 0) {
        return res.status(400).json({ error: "Invalid price" });
      }
      if (hasSteamPrice) {
        const parsedSteam = parseFloat(steam_price);
        if (Number.isNaN(parsedSteam) || parsedSteam <= 0) {
          return res.status(400).json({ error: "Invalid steam price" });
        }
      }
    }

    // Validate platform_id or default to Steam
    let selectedPlatformId = platform_id;
    let selectedPlatformName = platform ? String(platform).trim() : "Steam";

    if (selectedPlatformId && isValidUUID(selectedPlatformId)) {
      const { data: plat } = await supabase
        .from("platforms")
        .select("id, name")
        .eq("id", selectedPlatformId)
        .maybeSingle();
      if (!plat) {
        return res.status(400).json({ error: "Invalid platform ID" });
      }
      selectedPlatformName = plat.name;
    } else {
      const { data: steamPlat } = await supabase
        .from("platforms")
        .select("id, name")
        .eq("slug", "steam")
        .maybeSingle();
      if (steamPlat) {
        selectedPlatformId = steamPlat.id;
        selectedPlatformName = steamPlat.name;
      }
    }

    const updatePayload = {
      title: title.trim(),
      description: description ? description.trim() : null,
      steam_price: isBannerCategory ? null : (hasSteamPrice ? parseFloat(steam_price) : null),
      price: isBannerCategory ? 0 : parseFloat(price),
      category_id: category_id,
      image_url: image_url ? image_url.trim() : null,
      platform: selectedPlatformName,
      platform_id: selectedPlatformId,
      is_new: !!is_new,
      is_bundle: !!is_bundle,
      in_stock: in_stock !== undefined ? !!in_stock : true,
      display_order: display_order ? parseInt(display_order) : 0,
    };

    let updateRes = await supabase
      .from("games")
      .update(updatePayload)
      .eq("id", req.params.id)
      .select(`*, categories(name), platforms(*)`)
      .single();

    // Fallback if platform column is pending in Supabase schema
    if (updateRes.error && updateRes.error.message && updateRes.error.message.includes("column")) {
      console.warn("Retrying game update without platform column:", updateRes.error.message);
      const fallbackPayload = { ...updatePayload };
      delete fallbackPayload.platform;
      updateRes = await supabase
        .from("games")
        .update(fallbackPayload)
        .eq("id", req.params.id)
        .select(`*, categories(name), platforms(*)`)
        .single();
    }

    if (updateRes.error) throw updateRes.error;

    // Log administrative action with safe changes metadata
    try {
      if (existingGame) {
        const changes = {};
        let actionType = isBannerCategory ? "BANNER_UPDATED" : "GAME_UPDATED";
        let desc = `${isBannerCategory ? "Banner" : "Game"} updated: ${title.trim()}`;

        if (parseFloat(existingGame.price) !== parseFloat(updatePayload.price)) {
          changes.price = { previous: parseFloat(existingGame.price), new: parseFloat(updatePayload.price) };
          actionType = "GAME_PRICE_UPDATED";
          desc = `Game price updated for ${title.trim()}: previous: ₹${existingGame.price}, new: ₹${updatePayload.price}`;
        }
        if (!!existingGame.in_stock !== !!updatePayload.in_stock) {
          changes.in_stock = { previous: !!existingGame.in_stock, new: !!updatePayload.in_stock };
          actionType = "GAME_STOCK_UPDATED";
          desc = `Game stock changed for ${title.trim()} to ${updatePayload.in_stock ? "In Stock" : "Out of Stock"}`;
        }

        await logAdminAction({
          adminUserId: req.user.id,
          action: actionType,
          resourceType: isBannerCategory ? "BANNERS" : "GAMES",
          resourceId: id,
          description: desc,
          metadata: {
            title: title.trim(),
            changes: Object.keys(changes).length > 0 ? changes : undefined
          }
        });
      }
    } catch (logErr) {
      console.error("Failed to log game update audit:", logErr.message);
    }

    clearCache("games");
    clearCache(`game:${id}`);
    res.json({
      ...updateRes.data,
      platform: updateRes.data.platform || selectedPlatformName
    });

  } catch (err) {
    console.error("Update game error:", err);
    res.status(500).json({ error: "Failed to update game" });
  }
});

app.delete("/api/games/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    if (!isValidUUID(req.params.id)) {
      return res.status(400).json({
        error: "Invalid Game ID"
      });
    }

    // Fetch existing game details before deleting to capture title
    const { data: existingGame } = await supabase
      .from("games")
      .select("title, category_id")
      .eq("id", req.params.id)
      .maybeSingle();

    const { error } = await supabase
      .from("games")
      .delete()
      .eq("id", req.params.id);

    if (error) throw error;

    // Log administrative action
    try {
      if (existingGame) {
        const { data: catRecord } = await supabase
          .from("categories")
          .select("name")
          .eq("id", existingGame.category_id)
          .maybeSingle();

        const isBannerCategory = catRecord && (
          catRecord.name.toLowerCase() === "banners" || 
          catRecord.name.toLowerCase() === "promo banners"
        );

        await logAdminAction({
          adminUserId: req.user.id,
          action: isBannerCategory ? "BANNER_DELETED" : "GAME_DELETED",
          resourceType: isBannerCategory ? "BANNERS" : "GAMES",
          resourceId: req.params.id,
          description: `${isBannerCategory ? "Banner" : "Game"} deleted: ${existingGame.title}`,
          metadata: { title: existingGame.title }
        });
      }
    } catch (logErr) {
      console.error("Failed to log game deletion audit:", logErr.message);
    }

    clearCache("games");
    clearCache(`game:${req.params.id}`);
    res.json({ success: true });

  } catch (err) {
    console.error("Delete game error:", err);
    res.status(500).json({ error: "Failed to delete game" });
  }
});

app.patch("/api/games/:id/flags", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }

    const { is_new, is_bundle } = req.body;
    const updates = {};
    if (typeof is_new === "boolean") updates.is_new = is_new;
    if (typeof is_bundle === "boolean") updates.is_bundle = is_bundle;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No valid flag updates provided" });
    }

    const { data: updated, error } = await supabase
      .from("games")
      .update(updates)
      .eq("id", id)
      .select(`*, categories(name), platforms(*)`)
      .single();

    if (error || !updated) {
      return res.status(404).json({ error: "Game not found or failed to update" });
    }

    try {
      await logAdminAction({
        adminUserId: req.user.id,
        action: "GAME_FLAGS_UPDATED",
        resourceType: "GAMES",
        resourceId: id,
        description: `Updated flags for ${updated.title}`,
        metadata: updates
      });
    } catch (logErr) {
      console.error("Failed to log game flag update:", logErr.message);
    }

    clearCache("games");
    clearCache(`game:${id}`);
    res.status(200).json(updated);
  } catch (err) {
    console.error("Update game flags error:", err);
    res.status(500).json({ error: "Failed to update game flags" });
  }
});

/* =====================================================
   ================= PLATFORMS ENDPOINTS ===============
   ===================================================== */
app.get("/api/platforms", publicReadLimiter, async (req, res) => {
  try {
    const { include_locked } = req.query;
    const cacheKey = `platforms:${include_locked === "true" ? "all" : "unlocked"}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
      return res.status(200).json(cached);
    }

    let query = supabase
      .from("platforms")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true });

    if (include_locked !== "true") {
      query = query.eq("is_locked", false);
    }

    const { data, error } = await query;
    if (error) throw error;

    const result = data || [];
    setCache(cacheKey, result, CACHE_DURATION);
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    res.status(200).json(result);
  } catch (err) {
    console.error("Fetch platforms error:", err.message);
    res.status(500).json({ error: "Failed to fetch platforms list" });
  }
});

app.get("/api/admin/platforms", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { data: platforms, error: platErr } = await supabase
      .from("platforms")
      .select("*")
      .order("display_order", { ascending: true });

    if (platErr) throw platErr;

    const { data: games, error: gamesErr } = await supabase
      .from("games")
      .select("platform_id");

    if (gamesErr) throw gamesErr;

    const counts = {};
    (games || []).forEach(g => {
      if (g.platform_id) {
        counts[g.platform_id] = (counts[g.platform_id] || 0) + 1;
      }
    });

    const enriched = (platforms || []).map(p => ({
      ...p,
      product_count: counts[p.id] || 0
    }));

    res.status(200).json(enriched);
  } catch (err) {
    console.error("Fetch admin platforms error:", err.message);
    res.status(500).json({ error: "Failed to fetch admin platform configurations" });
  }
});

app.patch("/api/admin/platforms/:id/lock", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: "Invalid platform ID" });
    }
    const { is_locked } = req.body;

    if (typeof is_locked !== "boolean") {
      return res.status(400).json({ error: "is_locked (boolean) is required" });
    }

    const { data: updated, error } = await supabase
      .from("platforms")
      .update({
        is_locked: is_locked,
        status: is_locked ? "locked" : "active"
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    // Invalidate catalog caches
    clearCache();

    await logAdminAction({
      adminUserId: req.user.id,
      action: is_locked ? "PLATFORM_LOCKED" : "PLATFORM_UNLOCKED",
      resourceType: "PLATFORMS",
      resourceId: id,
      description: `Platform ${updated.name} ${is_locked ? "locked from" : "unlocked on"} storefront.`
    });

    res.status(200).json({
      message: `Platform ${updated.name} ${is_locked ? "locked" : "unlocked"} successfully`,
      platform: updated
    });
  } catch (err) {
    console.error("Toggle platform lock error:", err.message);
    res.status(500).json({ error: "Failed to update platform lock state" });
  }
});


/* =====================================================
   ================= COUPONS VALIDATION ================
===================================================== */
app.post("/api/coupons/validate", couponLimiter, async (req, res) => {
  try {
    const { code, cart_total } = req.body;
    if (!code || typeof code !== "string" || code.trim().length > 64) {
      return res.status(400).json({ error: "Coupon code is required" });
    }
    const numericCartTotal = Number(cart_total);
    if (cart_total !== undefined && (!Number.isFinite(numericCartTotal) || numericCartTotal < 0)) {
      return res.status(400).json({ error: "Invalid cart total" });
    }

    const { data: coupon, error } = await supabase
      .from("coupons")
      .select("*")
      .eq("code", code.trim().toUpperCase())
      .eq("is_active", true)
      .maybeSingle();

    if (error || !coupon) {
      return res.status(404).json({ error: "Invalid coupon code" });
    }

    const now = new Date();
    if (coupon.starts_at && new Date(coupon.starts_at) > now) {
      return res.status(400).json({ error: "Coupon is not active yet" });
    }
    if (coupon.expires_at && new Date(coupon.expires_at) < now) {
      return res.status(400).json({ error: "Coupon has expired" });
    }

    const minVal = parseFloat(coupon.minimum_order_value) || 0;
    if ((Number.isFinite(numericCartTotal) ? numericCartTotal : 0) < minVal) {
      return res.status(400).json({ error: `Minimum order value to apply this coupon is ₹${minVal}` });
    }

    res.status(200).json({
      success: true,
      coupon: {
        code: coupon.code,
        discount_type: coupon.discount_type,
        discount_value: parseFloat(coupon.discount_value),
        maximum_discount: coupon.maximum_discount ? parseFloat(coupon.maximum_discount) : null
      }
    });
  } catch (err) {
    console.error("Coupon validation error:", err.message);
    res.status(500).json({ error: "Failed to validate coupon" });
  }
});

/* =====================================================
   ================= LIGHTWEIGHT TRACKING ==============
===================================================== */
app.post("/api/analytics/track", analyticsLimiter, async (req, res) => {
  try {
    const { event_name, metadata } = req.body;
    if (!event_name || typeof event_name !== "string" || event_name.trim().length === 0 || event_name.trim().length > 100) {
      return res.status(400).json({ error: "Valid event name is required" });
    }

    const cleanMetadata = metadata && typeof metadata === "object" && !Array.isArray(metadata) ? metadata : {};
    if (JSON.stringify(cleanMetadata).length > 8192) {
      return res.status(400).json({ error: "Metadata payload too large" });
    }

    // Security check: Scrub any potential sensitive fields from metadata
    const scrubbedMetadata = { ...cleanMetadata };
    const sensitiveKeys = [
      "password", "confirmPassword", "pass", "pwd", "secret", "token",
      "upi", "phone", "email", "credentials", "notes", "admin_notes", "delivery_details"
    ];
    sensitiveKeys.forEach(k => {
      delete scrubbedMetadata[k];
      Object.keys(scrubbedMetadata).forEach(mk => {
        if (mk.toLowerCase().includes(k)) {
          delete scrubbedMetadata[mk];
        }
      });
    });

    // Check if user is logged in
    let resolvedUserId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) {
        const { data: { user: authUser } } = await supabase.auth.getUser(token);
        if (authUser) {
          resolvedUserId = authUser.id;
        }
      }
    }

    const { error } = await supabase
      .from("analytics_events")
      .insert([{
        user_id: resolvedUserId,
        event_name: event_name.trim(),
        metadata: scrubbedMetadata
      }]);

    if (error) {
      // Don't fail the request, just log it internally
      console.warn("Analytics insertion warning:", error.message);
    }

    res.status(200).json({ success: true });
  } catch (err) {
    // Return 200/success even on analytics catch blocks to avoid breaking client journeys
    console.error("Analytics crash warning:", err.message);
    res.status(200).json({ success: true });
  }
});

/* ================= NEWSLETTER & CONTACT ENDPOINTS ================= */
app.post("/api/newsletter", newsletterLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== "string" || email.length > 254 || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check if already subscribed in contact_message
    const { data: existing } = await supabase
      .from("contact_message")
      .select("id")
      .eq("email", cleanEmail)
      .limit(1);

    if (existing && existing.length > 0) {
      return res.status(200).json({ success: true, message: "You are already subscribed to CG39 updates!" });
    }

    const { error } = await supabase
      .from("contact_message")
      .insert([{
        name: "Newsletter Subscriber",
        email: cleanEmail,
        message: "Newsletter subscription request from footer."
      }]);

    if (error) {
      console.error("Newsletter DB insert error:", error.message);
      return res.status(500).json({ error: "Unable to complete subscription. Please try again." });
    }

    return res.status(200).json({ success: true, message: "Thank you for subscribing to CG39 deals!" });
  } catch (err) {
    console.error("Newsletter error:", err.message);
    return res.status(500).json({ error: "Subscription failed. Please try again." });
  }
});

/* =====================================================
   ================= STORE CONFIGURATIONS ==============
   ===================================================== */

app.get("/api/settings", publicReadLimiter, async (req, res) => {
  const defaults = {
    store_name: "CG39 Game Store",
    whatsapp_support: "+91 6379490178",
    upi_id: "pandiyarajan39@ptyes",
    upi_qr_url: null
  };

  try {
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    const cached = getCache("settings");
    if (cached) {
      return res.status(200).json(cached);
    }
    const { data, error } = await supabase
      .from("store_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      console.warn("Store settings query failed (table may not exist yet):", error.message);
      return res.status(200).json(defaults);
    }

    const result = data || defaults;
    setCache("settings", result, CACHE_DURATION);
    res.status(200).json(result);
  } catch (err) {
    console.warn("Fetch settings error, returning defaults:", err.message);
    res.status(200).json(defaults);
  }
});

app.put("/api/admin/settings", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { store_name, whatsapp_support, upi_id, upi_qr_url } = req.body;

    // Fetch existing settings before update to capture changes
    const { data: existingSettings } = await supabase
      .from("store_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    const { data, error } = await supabase
      .from("store_settings")
      .upsert({
        id: 1,
        store_name: store_name || "CG39 Game Store",
        whatsapp_support: whatsapp_support || "+91 6379490178",
        upi_id: upi_id || "pandiyarajan39@ptyes",
        upi_qr_url: upi_qr_url || null,
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) throw error;

    // Log administrative action
    try {
      if (existingSettings) {
        const changes = {};
        if (existingSettings.store_name !== store_name) {
          changes.store_name = { previous: existingSettings.store_name, new: store_name };
        }
        if (existingSettings.whatsapp_support !== whatsapp_support) {
          changes.whatsapp_support = { previous: existingSettings.whatsapp_support, new: whatsapp_support };
        }
        if (existingSettings.upi_id !== upi_id) {
          changes.upi_id = { previous: existingSettings.upi_id, new: upi_id };
        }
        // Note: upi_qr_url has raw base64, so avoid saving full new/old values to prevent logs bloating
        if (existingSettings.upi_qr_url !== upi_qr_url) {
          changes.upi_qr_url = { updated: true };
        }

        await logAdminAction({
          adminUserId: req.user.id,
          action: "SETTINGS_UPDATED",
          resourceType: "SETTINGS",
          resourceId: "1",
          description: "Store settings updated",
          metadata: { changes }
        });
      }
    } catch (logErr) {
      console.error("Failed to log settings update audit:", logErr.message);
    }

    clearCache("settings");
    res.status(200).json(data);
  } catch (err) {
    console.error("Update settings error:", err.message);
    res.status(500).json({ error: "Failed to update store settings" });
  }
});

app.post("/api/admin/upload", uploadLimiter, verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { base64Data, fileName, folder } = req.body;
    if (!base64Data || typeof base64Data !== "string" || !fileName || typeof fileName !== "string") {
      return res.status(400).json({ error: "Missing base64Data or fileName" });
    }

    // Extract base64 content
    const matches = base64Data.match(/^data:([A-Za-z0-9.+\/-]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ error: "Invalid base64 string format" });
    }

    const declaredMime = matches[1].toLowerCase();
    const dataBuffer = Buffer.from(matches[2], "base64");
    
    // Check size (5MB max)
    if (dataBuffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: "File size exceeds 5MB limit" });
    }

    // Validate mime-type and magic bytes
    const validation = validateImage(dataBuffer);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }
    if (declaredMime !== validation.mimeType && !(declaredMime === "image/jpg" && validation.mimeType === "image/jpeg")) {
      return res.status(400).json({ error: "Declared image type does not match file signature" });
    }

    // Generate safe unique filename using UUID
    const uniqueFileName = `${crypto.randomUUID()}${validation.ext}`;

    // Logical folders grouping
    let subfolder = "games";
    if (folder && ["games", "banners", "categories", "other-store-assets"].includes(folder)) {
      subfolder = folder;
    }
    const storagePath = `${subfolder}/${uniqueFileName}`;

    // Upload directly to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from("cg39-assets")
      .upload(storagePath, dataBuffer, {
        contentType: validation.mimeType,
        upsert: true
      });

    if (uploadError) {
      console.error("Storage upload failed:", uploadError.message);
      return res.status(500).json({ error: "Failed to upload image file to cloud storage" });
    }

    // Get public asset URL
    const { data: urlData } = supabase.storage
      .from("cg39-assets")
      .getPublicUrl(storagePath);

    res.status(200).json({ success: true, url: urlData.publicUrl });
  } catch (err) {
    console.error("File upload error:", err.message);
    res.status(500).json({ error: "Failed to upload image file" });
  }
});

/* =====================================================
   ================= AUDIT LOGS ENDPOINTS ==============
   ===================================================== */

app.get("/api/admin/activity-logs", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const parsedPage = parseInt(req.query.page, 10);
    const parsedLimit = parseInt(req.query.limit, 10);
    const page = Number.isFinite(parsedPage) ? Math.max(1, Math.min(10000, parsedPage)) : 1;
    const limit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(100, parsedLimit)) : 25;
    const action = typeof req.query.action === "string" ? req.query.action.trim() : "";
    const resourceType = typeof req.query.resource_type === "string" ? req.query.resource_type.trim() : "";
    const adminUserId = typeof req.query.admin_user_id === "string" ? req.query.admin_user_id.trim() : "";
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const fromDate = typeof req.query.from === "string" ? req.query.from.trim() : "";
    const toDate = typeof req.query.to === "string" ? req.query.to.trim() : "";

    if (adminUserId && !isValidUUID(adminUserId)) {
      return res.status(400).json({ error: "Invalid admin user ID" });
    }

    const offset = (page - 1) * limit;

    let query = supabase
      .from("activity_logs")
      .select(`
        id,
        admin_user_id,
        action,
        resource_type,
        resource_id,
        description,
        metadata,
        created_at,
        profiles!admin_user_id(full_name, email)
      `, { count: "exact" });

    if (action) {
      query = query.eq("action", action);
    }

    if (resourceType) {
      query = query.eq("resource_type", resourceType);
    }

    if (adminUserId) {
      query = query.eq("admin_user_id", adminUserId);
    }

    if (fromDate) {
      query = query.gte("created_at", fromDate);
    }
    if (toDate) {
      query = query.lte("created_at", toDate);
    }

    const cleanSearch = sanitizePostgrestTerm(search, 100);
    if (cleanSearch.length > 0) {
      const searchPattern = `%${cleanSearch}%`;
      query = query.or(`action.ilike.${searchPattern},resource_type.ilike.${searchPattern},description.ilike.${searchPattern}`);
    }

    const { data: logs, count, error } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    const totalPages = Math.ceil(count / limit);

    const formattedLogs = logs.map(log => {
      const profile = log.profiles;
      const operatorEmail = profile?.email || "Admin";
      const operatorName = profile?.full_name || operatorEmail.split("@")[0];
      return {
        id: log.id,
        action: log.action,
        target: log.description || `${log.resource_type} #${log.resource_id}`,
        user: operatorName,
        timestamp: log.created_at,
        type: log.action.includes("REJECTED") || log.action.includes("CANCELLED") || log.action.includes("DELETED")
          ? "warning"
          : (log.action.includes("VERIFIED") || log.action.includes("CREATED") || log.action.includes("SUCCESS") || log.action.includes("LOGIN")
             ? "success"
             : "info"),
        metadata: log.metadata || {}
      };
    });

    res.status(200).json({
      logs: formattedLogs,
      pagination: {
        total: count,
        page,
        limit,
        totalPages
      }
    });

  } catch (err) {
    console.error("Fetch activity logs error:", err.message);
    res.status(500).json({ error: "Failed to fetch activity logs" });
  }
});

app.post("/api/admin/activity-logs", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { action, description, metadata } = req.body;
    if (!action) {
      return res.status(400).json({ error: "Action is required" });
    }

    const allowedClientActions = ["ADMIN_LOGIN", "ADMIN_LOGOUT"];
    if (!allowedClientActions.includes(action)) {
      return res.status(400).json({ error: "Unauthorized client action" });
    }

    await logAdminAction({
      adminUserId: req.user.id,
      action,
      resourceType: "AUTHENTICATION",
      resourceId: null,
      description: description || `Admin ${action === "ADMIN_LOGIN" ? "logged in" : "logged out"}`,
      metadata: metadata || {}
    });

    res.status(201).json({ success: true });
  } catch (err) {
    console.error("Client log error:", err.message);
    res.status(500).json({ error: "Failed to record log" });
  }
});


// P13: Global error handler — never expose stack traces or internal details in production
app.use((err, req, res, next) => {
  if (err && err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed" });
  }
  if (isProd) {
    console.error("Unhandled error:", err.message);
    return res.status(500).json({ error: "Internal server error" });
  }
  // In development, provide more detail
  console.error(err.stack);
  return res.status(500).json({ error: err.message || "Something went wrong" });
});

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});


const server = app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  await initializeStorageBucket();
  // Pre-warm platforms/categories first, then primary public catalog caches sequentially
  try {
    const base = `http://127.0.0.1:${PORT}`;
    await Promise.allSettled([
      fetch(`${base}/api/categories`),
      fetch(`${base}/api/platforms`),
    ]);
    await Promise.allSettled([
      fetch(`${base}/api/games?include_banners=true&fields=summary`),
      fetch(`${base}/api/games?page=0&limit=12&fields=summary`),
    ]);
  } catch (_) {
    // Non-blocking warm-up
  }
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Stop the existing process on port ${PORT} and restart.`);
    process.exit(1);
  }
  console.error("Server error:", err.message);
});

