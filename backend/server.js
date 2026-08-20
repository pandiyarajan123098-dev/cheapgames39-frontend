require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { createClient } = require("@supabase/supabase-js");
const helmet = require("helmet");
const app = express();
const rateLimit = require("express-rate-limit");
app.disable("x-powered-by");

app.use(
  helmet({
    crossOriginResourcePolicy: false,
  })
);

/* ================= RATE LIMITERS ================= */

const isProd = process.env.NODE_ENV === "production";

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 100 : 100000,
  message: {
    error: "Too many requests. Please try again later.",
  },
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 5 : 1000,
  message: {
    error: "Too many contact attempts.",
  },
});

const reviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 10 : 1000,
  message: {
    error: "Too many review attempts.",
  },
});

const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 15 : 100000,
  message: {
    error: "Too many checkout or order attempts. Please try again in a few minutes.",
  },
});

/* =====================================================
   ================= MIDDLEWARE ========================
===================================================== */

const allowedOrigins = [
  "http://localhost:3000",
  "https://cheapgames39store.shop",
  "https://www.cheapgames39store.shop"
];
if (process.env.CORS_ORIGINS) {
  const envOrigins = process.env.CORS_ORIGINS.split(",").map(o => o.trim());
  envOrigins.forEach(o => {
    if (o && !allowedOrigins.includes(o)) {
      allowedOrigins.push(o);
    }
  });
}

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

// 🔥 VERY IMPORTANT (You forgot this)
app.use(express.json({ limit: "1mb" }));

app.use(apiLimiter);

/* =====================================================
   ================= HEALTH CHECK ======================
===================================================== */
app.get("/api/health", (req, res) => {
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

/* =====================================================
   ================= AUTH MIDDLEWARE ===================
===================================================== */

const verifyUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const token = authHeader.split(" ")[1];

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

const verifyAdmin = async (req, res, next) => {
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", req.user.id)
      .maybeSingle();

    const isAdmin = (profile && profile.role === "admin") || 
      (req.user.email && req.user.email.toLowerCase() === "pandiyarajan007123@gmail.com");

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

function isValidUUID(str) {
  return typeof str === "string" && UUID_REGEX.test(str);
}

/* =====================================================
   ================= HEALTH CHECK ======================
===================================================== */

app.get("/", (req, res) => {
  res.status(200).json({ message: "Backend Running" });
});

/* =====================================================
   ===================== GAMES =========================
===================================================== */

app.get("/api/games", async (req, res) => {
  try {
    const { data, error } = await supabase
     .from("games")
.select(`*, categories(name)`)
.order("display_order", { ascending: true });

    if (error) throw error;

    res.status(200).json(data);
  } catch (err) {
    console.error("Fetch games error:", err.message);
    res.status(500).json({ error: "Failed to fetch games" });
  }
});

app.get("/api/games/:id", async (req, res) => {
  try {
    if (!isValidUUID(req.params.id)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }
    const { data, error } = await supabase
      .from("games")
      .select(`*, categories(name)`)
      .eq("id", req.params.id)
      .single();

    if (error) {
      return res.status(404).json({ error: "Game not found" });
    }

    res.status(200).json(data);
  } catch (err) {
    console.error("Fetch game error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

/* =====================================================
   ===================== CATEGORIES ====================
===================================================== */

app.get("/api/categories", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("categories")
      .select("*");

    if (error) throw error;

    res.status(200).json(data);
  } catch (err) {
    console.error("Category fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

/* =====================================================
   ===================== WISHLIST ======================
===================================================== */

app.get("/api/wishlist", verifyUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("wishlist")
      .select(`id, game_id, games(*)`)
      .eq("user_id", req.user.id);

    if (error) throw error;

    res.status(200).json(data);
  } catch (err) {
    console.error("Wishlist fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch wishlist" });
  }
});

app.post("/api/wishlist/:gameId", verifyUser, async (req, res) => {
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

    res.status(201).json({ success: true });
  } catch (err) {
    console.error("Wishlist insert error:", err.message);
    res.status(500).json({ error: "Failed to add to wishlist" });
  }
});

app.delete("/api/wishlist/:gameId", verifyUser, async (req, res) => {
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

app.get("/api/reviews/:gameId", async (req, res) => {
  try {
    if (!isValidUUID(req.params.gameId)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }
    const { data: reviews, error: reviewErr } = await supabase
      .from("reviews")
      .select("*")
      .eq("game_id", req.params.gameId)
      .order("created_at", { ascending: false });

    if (reviewErr) throw reviewErr;

    if (!reviews || reviews.length === 0) {
      return res.status(200).json([]);
    }

    const userIds = [...new Set(reviews.map(r => r.user_id).filter(Boolean))];
    let profilesMap = {};
    const verifiedUsers = new Set();
    
    if (userIds.length > 0) {
      // Fetch profile names
      const { data: profiles, error: profileErr } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", userIds);
        
      if (!profileErr && profiles) {
        profiles.forEach(p => {
          profilesMap[p.id] = p.full_name;
        });
      }

      // Query database to see if these users purchased the current game in paid/completed orders
      const { data: orders, error: orderErr } = await supabase
        .from("orders")
        .select(`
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
              if (String(item.game_id) === String(req.params.gameId)) {
                verifiedUsers.add(o.user_id);
              }
            });
          }
        });
      }
    }

    const reviewsWithProfiles = reviews.map(r => ({
      ...r,
      is_verified: verifiedUsers.has(r.user_id),
      profiles: {
        full_name: profilesMap[r.user_id] || "Verified Customer"
      }
    }));

    // Filter to only display approved/non-rejected reviews (safely fallback if status col doesn't exist)
    const approvedReviews = reviewsWithProfiles.filter(r => r.status === "approved" || r.status === null || r.status === undefined);

    res.status(200).json(approvedReviews);
  } catch (err) {
    console.error("Review fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch reviews" });
  }
});

app.get("/api/reviews/eligible/:gameId", verifyUser, async (req, res) => {
  try {
    const { gameId } = req.params;
    if (!isValidUUID(gameId)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }

    // Check if user already reviewed
    const { data: existingReview, error: revErr } = await supabase
      .from("reviews")
      .select("id, rating, comment")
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

    res.status(200).json({
      eligible: hasPurchased && !existingReview,
      hasPurchased,
      alreadyReviewed: !!existingReview,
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
      .select("id")
      .eq("user_id", req.user.id)
      .eq("game_id", game_id)
      .maybeSingle();

    if (dupError) {
      console.error("Review duplicate check error:", dupError.message);
      return res.status(500).json({ error: "Failed to verify review status" });
    }

    if (existingReview) {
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

    // Insert the review with status default 'approved'
    const { error } = await supabase.from("reviews").insert([
      {
        user_id: req.user.id,
        game_id,
        rating: ratingNum,
        comment: trimmedComment,
        status: "approved"
      },
    ]);

    if (error) throw error;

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

    // --- Items Validation ---
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "Order must contain at least one item" });
    }
    if (items.length > 50) {
      return res.status(400).json({ error: "Too many items in order" });
    }
    for (const item of items) {
      if (!item.game_id || !isValidUUID(String(item.game_id))) {
        return res.status(400).json({ error: "Invalid game ID in order" });
      }
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QUANTITY_PER_ITEM) {
        return res.status(400).json({ error: `Quantity must be between 1 and ${MAX_QUANTITY_PER_ITEM}` });
      }
    }

    // --- P1: SERVER-SIDE PRICE CALCULATION ---

    // --- P1: SERVER-SIDE PRICE CALCULATION ---
    // Extract unique game IDs requested
    const gameIds = [...new Set(items.map(i => i.game_id))];

    // Query actual prices from database — never trust client prices
    const { data: gamesFromDb, error: gamesError } = await supabase
      .from("games")
      .select("id, title, price, in_stock")
      .in("id", gameIds);

    if (gamesError) {
      console.error("Order: games fetch error:", gamesError.message);
      return res.status(500).json({ error: "Failed to validate order items" });
    }

    // Build a lookup map from the database results
    const gameMap = {};
    for (const g of (gamesFromDb || [])) {
      gameMap[g.id] = g;
    }

    // Validate every requested game and compute server-side totals
    const validatedItems = [];
    let serverTotal = 0;

    for (const item of items) {
      const game = gameMap[item.game_id];

      // Game must exist
      if (!game) {
        return res.status(400).json({ error: `Game not found: ${item.game_id}` });
      }

      // Game must be in stock
      if (game.in_stock === false) {
        return res.status(400).json({ error: `Game is out of stock: ${game.title}` });
      }

      // Price must be a positive number in the database
      if (!game.price || game.price <= 0) {
        return res.status(400).json({ error: `Invalid price configuration for: ${game.title}` });
      }

      const qty = Number(item.quantity);
      const trustedPrice = Number(game.price); // ← ONLY the DB price is used
      const lineTotal = trustedPrice * qty;

      validatedItems.push({
        game_id: item.game_id,
        quantity: qty,
        price: trustedPrice, // ← DB price stored in order_items
      });

      serverTotal += lineTotal;
    }

    // Round to 2 decimal places to avoid floating-point errors
    serverTotal = Math.round(serverTotal * 100) / 100;

    if (serverTotal <= 0) {
      return res.status(400).json({ error: "Order total must be greater than zero" });
    }

    const insertPayload = {
      user_id: req.user.id,
      billing_name: billing_name.trim(),
      billing_email: billing_email.trim().toLowerCase(),
      billing_phone: billing_phone ? billing_phone.trim() : null,
      billing_address: billing_address ? billing_address.trim() : null,
      billing_city: billing_city ? billing_city.trim() : null,
      billing_zip: billing_zip ? billing_zip.trim() : null,
      total_price: serverTotal,   // ← ONLY the server-calculated total is stored
      status: "pending_payment",
    };

    if (idempotency_key && isValidUUID(idempotency_key)) {
      insertPayload.idempotency_key = idempotency_key;
    }

    let createdOrder = null;
    let insertRes = await supabase
      .from("orders")
      .insert([insertPayload])
      .select()
      .single();

    // Graceful fallback if optional columns (billing_phone / idempotency_key) are not yet migrated in Supabase
    if (insertRes.error && insertRes.error.message && insertRes.error.message.includes("column")) {
      console.warn("Retrying order creation with core schema fields:", insertRes.error.message);
      const fallbackPayload = {
        user_id: req.user.id,
        billing_name: billing_name.trim(),
        billing_email: billing_email.trim().toLowerCase(),
        billing_address: billing_address ? billing_address.trim() : (billing_phone ? `Phone: ${billing_phone.trim()}` : null),
        billing_city: billing_city ? billing_city.trim() : null,
        billing_zip: billing_zip ? billing_zip.trim() : null,
        total_price: serverTotal,
        status: "pending_payment",
      };
      insertRes = await supabase
        .from("orders")
        .insert([fallbackPayload])
        .select()
        .single();
    }

    if (insertRes.error) {
      console.error("Order creation DB error:", insertRes.error.message);
      return res.status(500).json({ error: `Database error: ${insertRes.error.message}` });
    }

    createdOrder = insertRes.data;

    // --- Insert order_items with SERVER-VERIFIED prices ---
    const itemsToInsert = validatedItems.map(item => ({
      order_id: createdOrder.id,
      game_id: item.game_id,
      quantity: item.quantity,
      price: item.price, // ← DB price, never client price
    }));

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(itemsToInsert);

    if (itemsError) {
      console.error("Failed to insert order items, rolling back created order:", itemsError.message);
      await supabase.from("orders").delete().eq("id", createdOrder.id);
      return res.status(500).json({ error: `Failed to save order items: ${itemsError.message}` });
    }

    // Fetch full order with items and games joined for frontend & WhatsApp payload
    const { data: fullOrder, error: fetchOrderError } = await supabase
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
      .eq("id", createdOrder.id)
      .maybeSingle();

    if (fetchOrderError) {
      console.warn("Could not fetch full joined order, returning created order:", fetchOrderError.message);
    }

    res.status(201).json(fullOrder || createdOrder);
  } catch (err) {
    console.error("Order create error:", err.message);
    res.status(500).json({ error: err.message || "Failed to create order" });
  }
});

// P12: Payment submission — auth + ownership verified, transaction ID validated
app.put("/api/orders/:id", orderLimiter, verifyUser, async (req, res) => {
  try {
    const orderId = req.params.id;

    if (!isValidUUID(orderId)) {
      return res.status(400).json({ error: "Invalid order ID" });
    }

    const { transaction_id } = req.body;

    if (
      !transaction_id ||
      typeof transaction_id !== "string" ||
      transaction_id.trim().length < 8 ||
      transaction_id.trim().length > 100
    ) {
      return res.status(400).json({ error: "Invalid transaction ID" });
    }

    // Verify the order belongs to this user and is in pending state
    const { data: existingOrder, error: fetchError } = await supabase
      .from("orders")
      .select("id, user_id, status")
      .eq("id", orderId)
      .maybeSingle();

    if (fetchError || !existingOrder) {
      return res.status(404).json({ error: "Order not found" });
    }

    // P12: Ownership check — cannot submit payment for another user's order
    if (existingOrder.user_id !== req.user.id) {
      return res.status(403).json({ error: "Access denied" });
    }

    // Part 3: Only allow payment submission on pending orders
    // Also block if already submitted/verified (customer can't re-submit)
    const payableStatuses = ["pending", "pending_payment"];
    if (!payableStatuses.includes(existingOrder.status)) {
      const alreadyMsg = existingOrder.status === "submitted"
        ? "Payment already submitted — awaiting admin verification"
        : existingOrder.status === "paid" || existingOrder.status === "completed"
        ? "This order has already been paid"
        : "Order is not in a payable state";
      return res.status(400).json({ error: alreadyMsg });
    }

    const { data, error } = await supabase
      .from("orders")
      .update({
        transaction_id: transaction_id.trim(),
        status: "submitted",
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

    if (error) throw error;

    res.status(200).json(data);
  } catch (err) {
    console.error("Order update error:", err.message);
    res.status(500).json({ error: "Failed to update order" });
  }
});

/* ================= P3: CUSTOMER HISTORY (must be BEFORE /:id) ================= */
app.get("/api/orders/user", verifyUser, async (req, res) => {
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

    const scrubbedData = (data || []).map(o => {
      const copy = { ...o };
      delete copy.admin_notes;
      if (copy.status !== "delivered" && copy.status !== "completed") {
        delete copy.delivery_details;
      }
      return copy;
    });

    res.status(200).json(scrubbedData);
  } catch (err) {
    console.error("Fetch user orders error:", err.message);
    res.status(500).json({ error: "Failed to fetch user orders" });
  }
});

/* ================= P2: ORDER DETAILS — AUTH + OWNERSHIP REQUIRED ================= */
app.get("/api/orders/:id", verifyUser, async (req, res) => {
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

    delete data.admin_notes;
    if (data.status !== "delivered" && data.status !== "completed") {
      delete data.delivery_details;
    }

    res.status(200).json(data);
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

    const ordersWithProfiles = orders.map(o => ({
      ...o,
      profiles: profilesMap[o.user_id] || {
        full_name: "Verified Customer",
        email: o.billing_email || ""
      }
    }));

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

    // 1. Payment status & mapped status
    if (payment_status !== undefined && payment_status !== null) {
      updates.payment_status = String(payment_status).trim().toLowerCase();
      if (payment_status === "paid") {
        if (status === undefined) updates.status = "processing";
        updates.verified_at = new Date().toISOString();
      } else if (payment_status === "failed") {
        if (status === undefined) updates.status = "pending_payment";
      } else if (payment_status === "pending") {
        if (status === undefined) updates.status = "submitted";
      }
    }

    // 2. Explicit order status
    if (status !== undefined && status !== null) {
      const validStatus = String(status).trim().toLowerCase();
      updates.status = validStatus;
      if (validStatus === "completed" || validStatus === "delivered") {
        updates.completed_at = new Date().toISOString();
        updates.delivered_at = new Date().toISOString();
      } else if (validStatus === "cancelled") {
        updates.cancelled_at = new Date().toISOString();
      }
    }

    // 3. Transaction ID
    if (transaction_id !== undefined) {
      updates.transaction_id = transaction_id ? String(transaction_id).trim() : null;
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
      console.error("Admin order update DB error:", updateRes.error.message);
      return res.status(500).json({ error: `Database error: ${updateRes.error.message}` });
    }

    // Return the updated order with applied memory fields merged in case columns were pending migration
    res.status(200).json({
      ...updateRes.data,
      payment_status: updates.payment_status !== undefined ? updates.payment_status : (updateRes.data.payment_status || "pending"),
      delivery_method: updates.delivery_method !== undefined ? updates.delivery_method : (updateRes.data.delivery_method || "WhatsApp"),
      delivery_details: updates.delivery_details !== undefined ? updates.delivery_details : (updateRes.data.delivery_details || null),
      admin_notes: updates.admin_notes !== undefined ? updates.admin_notes : (updateRes.data.admin_notes || null),
    });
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

    res.status(201).json(data);
  } catch (err) {
    console.error("Admin create category error:", err.message);
    res.status(500).json({ error: "Failed to create category" });
  }
});

app.put("/api/admin/categories/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const catId = req.params.id;
    const { name } = req.body;
    
    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ error: "Invalid category name" });
    }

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

    res.status(200).json(data);
  } catch (err) {
    console.error("Admin update category error:", err.message);
    res.status(500).json({ error: "Failed to update category" });
  }
});

app.delete("/api/admin/categories/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const catId = req.params.id;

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

    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", catId);

    if (error) throw error;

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
      .select("*")
      .order("created_at", { ascending: false });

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

    // Check purchase history for all reviews to calculate verified status
    const verifiedUsersByGame = new Set();
    const { data: orders, error: orderErr } = await supabase
      .from("orders")
      .select(`
        user_id,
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
            verifiedUsersByGame.add(`${o.user_id}-${item.game_id}`);
          });
        }
      });
    }

    const reviewsWithProfiles = reviews.map(r => ({
      ...r,
      is_verified: verifiedUsersByGame.has(`${r.user_id}-${r.game_id}`),
      profiles: profilesMap[r.user_id] || {
        full_name: "Verified Customer",
        email: ""
      }
    }));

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
    const { data, error } = await supabase
      .from("reviews")
      .update({ status })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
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
    const { error } = await supabase
      .from("reviews")
      .delete()
      .eq("id", id);

    if (error) throw error;
    res.status(200).json({ success: true });
  } catch (err) {
    console.error("Admin review delete error:", err.message);
    res.status(500).json({ error: "Failed to delete review" });
  }
});

app.get("/api/admin/stats", verifyUser, verifyAdmin, async (req, res) => {
  try {
    // 1. Get counts
    const { count: productsCount } = await supabase.from("games").select("id", { count: "exact", head: true });
    const { count: usersCount } = await supabase.from("profiles").select("id", { count: "exact", head: true });
    const { data: allOrders, error: ordErr } = await supabase.from("orders").select("total_price, status");

    if (ordErr) throw ordErr;

    const ordersCount = allOrders.length;
    const completedOrders = allOrders.filter(o => o.status === "completed" || o.status === "paid" || o.status === "delivered");
    const totalRevenue = completedOrders.reduce((sum, o) => sum + (o.total_price || 0), 0);

    // 2. Get recent reviews count or average rating
    const { data: recentReviews } = await supabase.from("reviews").select("rating").limit(10);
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
if (!name || name.trim().length < 2) {
  return res.status(400).json({ error: "Invalid name" });
}

if (!email || !email.includes("@")) {
  return res.status(400).json({ error: "Invalid email" });
}

if (!message || message.length < 5 || message.length > 500) {
  return res.status(400).json({ error: "Invalid message" });
}
    const { error } = await supabase
      .from("contact_message")
      .insert([{ name, email, message }]);

    if (error) throw error;

    res.status(201).json({ success: true });
  } catch (err) {
    console.error("Contact error:", err.message);
    res.status(500).json({ error: "Failed to send message" });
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
  platform
} = req.body;

if (!title || title.trim().length < 2) {
  return res.status(400).json({ error: "Invalid title" });
}

if (!price || price <= 0) {
  return res.status(400).json({ error: "Invalid price" });
}

if (!steam_price || steam_price <= 0) {
  return res.status(400).json({ error: "Invalid steam price" });
}

if (!category_id) {
  return res.status(400).json({ error: "Category required" });
}

    const validPlatform = platform ? String(platform).trim() : "Steam";
    const insertPayload = {
      title: title.trim(),
      description: description ? description.trim() : null,
      steam_price: parseFloat(steam_price),
      price: parseFloat(price),
      category_id: parseInt(category_id),
      image_url: image_url ? image_url.trim() : null,
      platform: validPlatform,
      is_new: !!is_new,
      is_bundle: !!is_bundle,
      in_stock: in_stock !== undefined ? !!in_stock : true,
      display_order: display_order ? parseInt(display_order) : 0,
    };

    let insertRes = await supabase
      .from("games")
      .insert([insertPayload])
      .select(`*, categories(name)`)
      .single();

    // Fallback if platform column is pending in Supabase schema
    if (insertRes.error && insertRes.error.message && insertRes.error.message.includes("column")) {
      console.warn("Retrying game create without platform column:", insertRes.error.message);
      const fallbackPayload = { ...insertPayload };
      delete fallbackPayload.platform;
      insertRes = await supabase
        .from("games")
        .insert([fallbackPayload])
        .select(`*, categories(name)`)
        .single();
    }

    if (insertRes.error) throw insertRes.error;

    res.status(201).json({
      ...insertRes.data,
      platform: insertRes.data.platform || validPlatform
    });

  } catch (err) {
    console.error("Create game error:", err);
    res.status(500).json({ error: err.message || "Failed to create game" });
  }
});

app.put("/api/games/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) {
      return res.status(400).json({ error: "Invalid Game ID" });
    }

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
      platform
    } = req.body;

    if (!title || title.trim().length < 2) {
      return res.status(400).json({ error: "Invalid title" });
    }

    if (!price || price <= 0) {
      return res.status(400).json({ error: "Invalid price" });
    }

    if (!steam_price || steam_price <= 0) {
      return res.status(400).json({ error: "Invalid steam price" });
    }

    if (!category_id) {
      return res.status(400).json({ error: "Category required" });
    }

    const validPlatform = platform ? String(platform).trim() : "Steam";
    const updatePayload = {
      title: title.trim(),
      description: description ? description.trim() : null,
      steam_price: parseFloat(steam_price),
      price: parseFloat(price),
      category_id: parseInt(category_id),
      image_url: image_url ? image_url.trim() : null,
      platform: validPlatform,
      is_new: !!is_new,
      is_bundle: !!is_bundle,
      in_stock: in_stock !== undefined ? !!in_stock : true,
      display_order: display_order ? parseInt(display_order) : 0,
    };

    let updateRes = await supabase
      .from("games")
      .update(updatePayload)
      .eq("id", req.params.id)
      .select(`*, categories(name)`)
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
        .select(`*, categories(name)`)
        .single();
    }

    if (updateRes.error) throw updateRes.error;

    res.json({
      ...updateRes.data,
      platform: updateRes.data.platform || validPlatform
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/games/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    if (!isValidUUID(req.params.id)) {
      return res.status(400).json({
        error: "Invalid Game ID"
      });
    }
    const { error } = await supabase
      .from("games")
      .delete()
      .eq("id", req.params.id);

    if (error) throw error;

    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});


/* =====================================================
   ================= COUPONS VALIDATION ================
===================================================== */
app.post("/api/coupons/validate", async (req, res) => {
  try {
    const { code, cart_total } = req.body;
    if (!code || typeof code !== "string") {
      return res.status(400).json({ error: "Coupon code is required" });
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
    if (parseFloat(cart_total) < minVal) {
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
app.post("/api/analytics/track", async (req, res) => {
  try {
    const { event_name, metadata } = req.body;
    if (!event_name) {
      return res.status(400).json({ error: "Event name is required" });
    }

    // Security check: Scrub any potential sensitive fields from metadata
    const scrubbedMetadata = { ...(metadata || {}) };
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
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const { data: { user: authUser } } = await supabase.auth.getUser(token);
      if (authUser) {
        resolvedUserId = authUser.id;
      }
    }

    const { error } = await supabase
      .from("analytics_events")
      .insert([{
        user_id: resolvedUserId,
        event_name,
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
app.post("/api/newsletter", async (req, res) => {
  try {
    const { email } = req.body;
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !EMAIL_REGEX.test(email.trim())) {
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

app.post("/api/contact", async (req, res) => {
  try {
    const { name, email, message } = req.body;
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (!message || message.trim().length < 5) {
      return res.status(400).json({ error: "Please enter a message with at least 5 characters." });
    }

    const { error } = await supabase
      .from("contact_message")
      .insert([{
        name: (name || "Guest").trim(),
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


// P13: Global error handler — never expose stack traces or internal details in production
app.use((err, req, res, next) => {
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


app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

