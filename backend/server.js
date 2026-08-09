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

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    error: "Too many requests. Please try again later.",
  },
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    error: "Too many contact attempts.",
  },
});

const reviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    error: "Too many review attempts.",
  },
});

/* =====================================================
   ================= MIDDLEWARE ========================
===================================================== */

app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "https://cheapgames39store.shop",
      "https://www.cheapgames39store.shop"
    ],
    credentials: true,
  })
);

// 🔥 VERY IMPORTANT (You forgot this)
app.use(express.json({ limit: "1mb" }));

app.use(apiLimiter);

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
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", req.user.id)
      .single();

    if (error || !profile || profile.role !== "admin") {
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
   ================= HEALTH CHECK ======================
===================================================== */

app.get("/", (req, res) => {
  res.status(200).json({ message: "Backend Running 🚀" });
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
  const { data, error } = await supabase
  .from("reviews")
  .select("*")
  .eq("game_id", req.params.gameId)
  .order("created_at", { ascending: false });

if (error) throw error;

    res.status(200).json(data);
  } catch (err) {
    console.error("Review fetch error:", err.message);
    res.status(500).json({ error: "Failed to fetch reviews" });
  }
});

app.post("/api/reviews", reviewLimiter, verifyUser, async (req, res) => {
  try {
    const { game_id, rating, comment } = req.body;

if (!game_id) {
  return res.status(400).json({ error: "Game ID required" });
}

if (!rating || rating < 1 || rating > 5) {
  return res.status(400).json({ error: "Rating must be between 1 and 5" });
}

if (comment && comment.length > 300) {
  return res.status(400).json({ error: "Comment too long" });
}

    const { error } = await supabase.from("reviews").insert([
      {
        user_id: req.user.id,
        game_id,
        rating,
        comment,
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

app.post("/api/orders", verifyUser, async (req, res) => {
  try {
    const {
      billing_name,
      billing_email,
      billing_address,
      billing_city,
      billing_zip,
      total_price,
    } = req.body;

 if (!billing_name || billing_name.trim().length < 3) {
  return res.status(400).json({ error: "Invalid name" });
}

if (!billing_email || !billing_email.includes("@")) {
  return res.status(400).json({ error: "Invalid email" });
}

if (!total_price || total_price <= 0) {
  return res.status(400).json({ error: "Invalid total price" });
}

if (billing_address && billing_address.length > 200) {
  return res.status(400).json({ error: "Address too long" });
}

    const { data, error } = await supabase
      .from("orders")
      .insert([
        {
          user_id: req.user.id,
          billing_name,
          billing_email,
          billing_address,
          billing_city,
          billing_zip,
          total_price,
          status: "pending",
        },
      ])
      .select()
      .single();

    if (error) throw error;

    res.status(201).json(data);
  } catch (err) {
    console.error("Order create error:", err.message);
    res.status(500).json({ error: "Failed to create order" });
  }
});

app.put("/api/orders/:id", verifyUser, async (req, res) => {
  try {
    const { transaction_id } = req.body;
if (!transaction_id || transaction_id.trim().length < 5) {
  return res.status(400).json({
    error: "Invalid transaction ID"
  });
}
    const { data, error } = await supabase
      .from("orders")
      .update({
        transaction_id,
        status: "paid",
      })
      .eq("id", req.params.id)
      .eq("user_id", req.user.id)
      .select()
      .single();

    if (error) throw error;

    res.status(200).json(data);
  } catch (err) {
    console.error("Order update error:", err.message);
    res.status(500).json({ error: "Failed to update order" });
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
  display_order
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

    const { data, error } = await supabase
  .from("games")
  .insert([{
    title,
    description,
    steam_price,
    price,
    category_id,
    image_url,
    is_new: !!is_new,
    is_bundle: !!is_bundle,
    in_stock,
    display_order
  
  }])
  .select(`*, categories(name)`)
  .single();

    if (error) throw error;

    res.status(201).json(data);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/games/:id", verifyUser, verifyAdmin, async (req, res) => {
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
  display_order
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


const { data, error } = await supabase
  .from("games")
.update({
  title,
  description,
  steam_price,
  price,
  category_id,
  image_url,
  is_new: !!is_new,
  is_bundle: !!is_bundle,
  in_stock: !!in_stock,
  display_order
})
  .eq("id", req.params.id)
  .select(`*, categories(name)`)
  .single();

    if (error) throw error;

    res.json(data);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/games/:id", verifyUser, verifyAdmin, async (req, res) => {
  try {
    if (!req.params.id) {
  return res.status(400).json({
    error: "Game ID required"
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


app.use((err, req, res, next) => {
  console.error(err.stack);

  res.status(500).json({
    error: "Something went wrong"
  });
});

app.use((req, res) => {
  res.status(404).json({
    error: "Route not found"
  });
});


app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

