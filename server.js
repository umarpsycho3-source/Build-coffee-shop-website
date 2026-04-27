const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");

const PORT = Number(process.env.PORT || 4567);
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "umarxgamer04@gmail.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "CoffeeAdmin2026!";
const SHOP_WHATSAPP = process.env.SHOP_WHATSAPP || "94771813023";
const SHOP_EMAIL = process.env.SHOP_EMAIL || "umarxgamer04@gmail.com";
let DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
let DB_FILE = path.join(DATA_DIR, "database.json");
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

const defaultMenu = [
  {
    id: "menu_latte",
    name: "Velvet Latte",
    category: "coffee",
    description: "Double espresso, steamed milk, soft microfoam.",
    priceLkr: 1550,
    priceUsd: 4.8,
    imageUrl: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "menu_pourover",
    name: "Pour Over",
    category: "coffee",
    description: "Rotating single origin brewed to order.",
    priceLkr: 1680,
    priceUsd: 5.2,
    imageUrl: "https://images.unsplash.com/photo-1498804103079-a6351b050096?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "menu_coldbrew",
    name: "Cold Brew Cream",
    category: "coffee",
    description: "Slow-steeped coffee with vanilla cream.",
    priceLkr: 1810,
    priceUsd: 5.6,
    imageUrl: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "menu_jasmine",
    name: "Jasmine Green",
    category: "tea",
    description: "Fragrant loose leaf tea with a clean finish.",
    priceLkr: 1420,
    priceUsd: 4.4,
    imageUrl: "https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "menu_matcha",
    name: "Matcha Tonic",
    category: "tea",
    description: "Ceremonial matcha, citrus, sparkling water.",
    priceLkr: 1910,
    priceUsd: 5.9,
    imageUrl: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "menu_croissant",
    name: "Butter Croissant",
    category: "bakery",
    description: "Flaky laminated pastry baked every morning.",
    priceLkr: 1260,
    priceUsd: 3.9,
    imageUrl: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80",
  },
];

function ensureDb() {
  ensureDataDir();

  if (!fs.existsSync(DB_FILE)) {
    writeDb({
      users: [],
      sessions: [],
      menu: defaultMenu,
      orders: [],
      bookings: [],
    });
  }

  const db = readDb();
  const adminHash = hashPassword(ADMIN_PASSWORD);
  const existingAdmin = db.users.find((user) => user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());

  if (existingAdmin) {
    existingAdmin.name = "Coffee Shop Admin";
    existingAdmin.phone = "+94 77 181 3023";
    existingAdmin.role = "admin";
    existingAdmin.passwordHash = adminHash;
  } else {
    db.users.push({
      id: crypto.randomUUID(),
      name: "Coffee Shop Admin",
      email: ADMIN_EMAIL,
      phone: "+94 77 181 3023",
      role: "admin",
      passwordHash: adminHash,
      createdAt: new Date().toISOString(),
    });
  }

  if (!Array.isArray(db.menu) || !db.menu.length) {
    db.menu = defaultMenu;
  }

  writeDb(db);
}

function ensureDataDir() {
  const candidates = [
    DATA_DIR,
    path.join(__dirname, "data"),
    path.join(os.tmpdir(), "coffee-shop-website-data"),
  ];

  for (const candidate of candidates) {
    try {
      if (!fs.existsSync(candidate)) {
        fs.mkdirSync(candidate, { recursive: true });
      }
      DATA_DIR = candidate;
      DB_FILE = path.join(DATA_DIR, "database.json");
      return;
    } catch (dataDirError) {
      console.warn(`Could not use data directory "${candidate}" (${dataDirError.code}).`);
    }
  }

  throw new Error("No writable data directory is available.");
}

function readDb() {
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, passwordHash) {
  const [method, salt, storedHash] = passwordHash.split(":");
  if (method !== "scrypt" || !salt || !storedHash) return false;
  const checkHash = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(storedHash, "hex"), checkHash);
}

function json(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function error(res, statusCode, message) {
  json(res, statusCode, { error: message });
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error("Request body too large"));
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (parseError) {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function parseCookies(req) {
  return Object.fromEntries(
    (req.headers.cookie || "")
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf("=");
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
      })
  );
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function currentUser(req, db) {
  const sessionId = parseCookies(req).sessionId;
  if (!sessionId) return null;
  const session = db.sessions.find((item) => item.id === sessionId);
  if (!session || new Date(session.expiresAt).getTime() < Date.now()) return null;
  return db.users.find((user) => user.id === session.userId) || null;
}

function requireAdmin(req, res, db) {
  const user = currentUser(req, db);
  if (!user || user.role !== "admin") {
    error(res, 403, "Admin login required");
    return null;
  }
  return user;
}

function required(payload, fields) {
  for (const field of fields) {
    if (payload[field] === undefined || payload[field] === null || String(payload[field]).trim() === "") {
      return field;
    }
  }
  return null;
}

function createSession(db, userId) {
  const session = {
    id: crypto.randomUUID(),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  };
  db.sessions = db.sessions.filter((item) => new Date(item.expiresAt).getTime() > Date.now());
  db.sessions.push(session);
  return session;
}

function setSessionCookie(session) {
  return `sessionId=${encodeURIComponent(session.id)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`;
}

function clearSessionCookie() {
  return "sessionId=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0";
}

function calculateOrder(db, payload) {
  const currency = payload.currency === "USD" ? "USD" : "LKR";
  const items = Array.isArray(payload.items) ? payload.items : [];
  if (!items.length) {
    throw new Error("Order must include at least one item");
  }

  const orderItems = items.map((cartItem) => {
    const menuItem = db.menu.find((item) => item.id === cartItem.id);
    const qty = Number(cartItem.qty);
    if (!menuItem || !Number.isInteger(qty) || qty < 1) {
      throw new Error("Order contains an invalid item");
    }
    const price = currency === "USD" ? Number(menuItem.priceUsd) : Number(menuItem.priceLkr);
    return {
      id: menuItem.id,
      name: menuItem.name,
      qty,
      price,
      lineTotal: price * qty,
    };
  });

  return {
    currency,
    items: orderItems,
    total: orderItems.reduce((sum, item) => sum + item.lineTotal, 0),
  };
}

function formatMoney(amount, currency) {
  if (currency === "USD") return `$${Number(amount).toFixed(2)}`;
  return `LKR ${Math.round(Number(amount)).toLocaleString("en-LK")}`;
}

function orderMessage(order) {
  const itemLines = order.items.map((item) => `- ${item.name} x ${item.qty} = ${formatMoney(item.lineTotal, order.currency)}`);
  return [
    `New order ${order.orderNumber}`,
    `Customer: ${order.customerName}`,
    `Phone: ${order.phone}`,
    `Method: ${order.deliveryMethod}`,
    `Currency: ${order.currency}`,
    ...itemLines,
    `Total: ${formatMoney(order.total, order.currency)}`,
    order.notes ? `Notes: ${order.notes}` : "",
  ].filter(Boolean).join("\n");
}

function withWhatsappUrl(order) {
  return {
    ...order,
    whatsappUrl: `https://wa.me/${SHOP_WHATSAPP}?text=${encodeURIComponent(orderMessage(order))}`,
  };
}

function reports(db) {
  const revenueLkr = db.orders.filter((order) => order.currency === "LKR").reduce((sum, order) => sum + Number(order.total), 0);
  const revenueUsd = db.orders.filter((order) => order.currency === "USD").reduce((sum, order) => sum + Number(order.total), 0);
  return {
    userCount: db.users.length,
    customerCount: db.users.filter((user) => user.role === "customer").length,
    orderCount: db.orders.length,
    bookingCount: db.bookings.length,
    pendingOrderCount: db.orders.filter((order) => order.status === "Pending").length,
    pendingBookingCount: db.bookings.filter((booking) => booking.status === "Pending").length,
    revenueLkr,
    revenueUsd,
    shopWhatsapp: "+94 77 181 3023",
    shopEmail: SHOP_EMAIL,
  };
}

async function handleApi(req, res, pathname) {
  const db = readDb();

  if (req.method === "GET" && pathname === "/api/menu") {
    return json(res, 200, { menu: db.menu });
  }

  if (req.method === "GET" && pathname === "/api/me") {
    return json(res, 200, { user: publicUser(currentUser(req, db)) });
  }

  if (req.method === "POST" && pathname === "/api/register") {
    const payload = await readBody(req);
    const missing = required(payload, ["name", "email", "phone", "password"]);
    if (missing) return error(res, 400, `${missing} is required`);
    if (String(payload.password).length < 8) return error(res, 400, "Password must be at least 8 characters");

    const email = String(payload.email).trim().toLowerCase();
    if (db.users.some((user) => user.email.toLowerCase() === email)) {
      return error(res, 409, "Email is already registered");
    }

    const user = {
      id: crypto.randomUUID(),
      name: String(payload.name).trim(),
      email,
      phone: String(payload.phone).trim(),
      role: "customer",
      passwordHash: hashPassword(String(payload.password)),
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    const session = createSession(db, user.id);
    writeDb(db);
    return json(res, 201, { user: publicUser(user) }, { "Set-Cookie": setSessionCookie(session) });
  }

  if (req.method === "POST" && pathname === "/api/login") {
    const payload = await readBody(req);
    const missing = required(payload, ["email", "password"]);
    if (missing) return error(res, 400, `${missing} is required`);

    const email = String(payload.email).trim().toLowerCase();
    const user = db.users.find((item) => item.email.toLowerCase() === email);
    if (!user || !verifyPassword(String(payload.password), user.passwordHash)) {
      return error(res, 401, "Invalid email or password");
    }

    const session = createSession(db, user.id);
    writeDb(db);
    return json(res, 200, { user: publicUser(user) }, { "Set-Cookie": setSessionCookie(session) });
  }

  if (req.method === "POST" && pathname === "/api/logout") {
    const sessionId = parseCookies(req).sessionId;
    if (sessionId) {
      const nextDb = readDb();
      nextDb.sessions = nextDb.sessions.filter((session) => session.id !== sessionId);
      writeDb(nextDb);
    }
    return json(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookie() });
  }

  if (req.method === "POST" && pathname === "/api/bookings") {
    const payload = await readBody(req);
    const missing = required(payload, ["name", "email", "phone", "guests", "date", "time"]);
    if (missing) return error(res, 400, `${missing} is required`);

    const user = currentUser(req, db);
    const booking = {
      id: crypto.randomUUID(),
      bookingNumber: `BK-${String(db.bookings.length + 1).padStart(4, "0")}`,
      userId: user?.id || null,
      name: String(payload.name).trim(),
      email: String(payload.email).trim(),
      phone: String(payload.phone).trim(),
      guests: String(payload.guests).trim(),
      date: String(payload.date).trim(),
      time: String(payload.time).trim(),
      notes: String(payload.notes || "").trim(),
      status: "Pending",
      createdAt: new Date().toISOString(),
    };
    db.bookings.push(booking);
    writeDb(db);
    return json(res, 201, { booking });
  }

  if (req.method === "POST" && pathname === "/api/orders") {
    const payload = await readBody(req);
    const missing = required(payload, ["customerName", "phone", "deliveryMethod", "currency"]);
    if (missing) return error(res, 400, `${missing} is required`);

    let calculated;
    try {
      calculated = calculateOrder(db, payload);
    } catch (orderError) {
      return error(res, 400, orderError.message);
    }

    const user = currentUser(req, db);
    const order = {
      id: crypto.randomUUID(),
      orderNumber: `OR-${String(db.orders.length + 1).padStart(4, "0")}`,
      userId: user?.id || null,
      customerName: String(payload.customerName).trim(),
      phone: String(payload.phone).trim(),
      deliveryMethod: String(payload.deliveryMethod).trim(),
      notes: String(payload.notes || "").trim(),
      status: "Pending",
      createdAt: new Date().toISOString(),
      ...calculated,
    };
    db.orders.push(order);
    writeDb(db);
    return json(res, 201, { order: withWhatsappUrl(order), whatsappUrl: withWhatsappUrl(order).whatsappUrl });
  }

  if (pathname === "/api/admin/dashboard" && req.method === "GET") {
    if (!requireAdmin(req, res, db)) return;
    return json(res, 200, {
      reports: reports(db),
      users: db.users.map(publicUser),
      menu: db.menu,
      orders: db.orders.map(withWhatsappUrl).reverse(),
      bookings: [...db.bookings].reverse(),
    });
  }

  if (pathname === "/api/admin/menu" && req.method === "POST") {
    if (!requireAdmin(req, res, db)) return;
    const payload = await readBody(req);
    const missing = required(payload, ["name", "category", "description", "priceLkr", "priceUsd", "imageUrl"]);
    if (missing) return error(res, 400, `${missing} is required`);
    const item = {
      id: crypto.randomUUID(),
      name: String(payload.name).trim(),
      category: String(payload.category).trim(),
      description: String(payload.description).trim(),
      priceLkr: Number(payload.priceLkr),
      priceUsd: Number(payload.priceUsd),
      imageUrl: String(payload.imageUrl).trim(),
    };
    db.menu.push(item);
    writeDb(db);
    return json(res, 201, { item });
  }

  const menuMatch = pathname.match(/^\/api\/admin\/menu\/([^/]+)$/);
  if (menuMatch) {
    if (!requireAdmin(req, res, db)) return;
    const id = decodeURIComponent(menuMatch[1]);
    const item = db.menu.find((menuItem) => menuItem.id === id);
    if (!item) return error(res, 404, "Menu item not found");

    if (req.method === "PUT") {
      const payload = await readBody(req);
      Object.assign(item, {
        name: String(payload.name || item.name).trim(),
        category: String(payload.category || item.category).trim(),
        description: String(payload.description || item.description).trim(),
        priceLkr: payload.priceLkr === undefined ? item.priceLkr : Number(payload.priceLkr),
        priceUsd: payload.priceUsd === undefined ? item.priceUsd : Number(payload.priceUsd),
        imageUrl: String(payload.imageUrl || item.imageUrl).trim(),
      });
      writeDb(db);
      return json(res, 200, { item });
    }

    if (req.method === "DELETE") {
      db.menu = db.menu.filter((menuItem) => menuItem.id !== id);
      writeDb(db);
      return json(res, 200, { ok: true });
    }
  }

  const orderMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)$/);
  if (orderMatch) {
    if (!requireAdmin(req, res, db)) return;
    const id = decodeURIComponent(orderMatch[1]);
    const order = db.orders.find((item) => item.id === id);
    if (!order) return error(res, 404, "Order not found");

    if (req.method === "PUT") {
      const payload = await readBody(req);
      order.status = String(payload.status || order.status).trim();
      writeDb(db);
      return json(res, 200, { order: withWhatsappUrl(order) });
    }

    if (req.method === "DELETE") {
      db.orders = db.orders.filter((item) => item.id !== id);
      writeDb(db);
      return json(res, 200, { ok: true });
    }
  }

  const bookingMatch = pathname.match(/^\/api\/admin\/bookings\/([^/]+)$/);
  if (bookingMatch) {
    if (!requireAdmin(req, res, db)) return;
    const id = decodeURIComponent(bookingMatch[1]);
    const booking = db.bookings.find((item) => item.id === id);
    if (!booking) return error(res, 404, "Booking not found");

    if (req.method === "PUT") {
      const payload = await readBody(req);
      booking.status = String(payload.status || booking.status).trim();
      writeDb(db);
      return json(res, 200, { booking });
    }

    if (req.method === "DELETE") {
      db.bookings = db.bookings.filter((item) => item.id !== id);
      writeDb(db);
      return json(res, 200, { ok: true });
    }
  }

  const userMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (userMatch) {
    if (!requireAdmin(req, res, db)) return;
    const id = decodeURIComponent(userMatch[1]);
    const user = db.users.find((item) => item.id === id);
    if (!user) return error(res, 404, "User not found");
    if (user.role === "admin") return error(res, 400, "Admin user cannot be deleted");

    if (req.method === "DELETE") {
      db.users = db.users.filter((item) => item.id !== id);
      db.sessions = db.sessions.filter((session) => session.userId !== id);
      writeDb(db);
      return json(res, 200, { ok: true });
    }
  }

  return error(res, 404, "API route not found");
}

function serveStatic(req, res, pathname) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.normalize(path.join(__dirname, requestedPath));

  if (!filePath.startsWith(__dirname) || filePath.includes(`${path.sep}data${path.sep}`)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (readError, content) => {
    if (readError) {
      fs.readFile(path.join(__dirname, "index.html"), (fallbackError, fallbackContent) => {
        if (fallbackError) {
          res.writeHead(404);
          return res.end("Not found");
        }
        res.writeHead(200, { "Content-Type": mimeTypes[".html"] });
        res.end(fallbackContent);
      });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
    res.end(content);
  });
}

ensureDb();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url.pathname);
      return;
    }
    serveStatic(req, res, decodeURIComponent(url.pathname));
  } catch (requestError) {
    error(res, 500, requestError.message || "Server error");
  }
});

server.listen(PORT, () => {
  console.log(`Coffee shop website running at http://localhost:${PORT}`);
  console.log(`Admin email: ${ADMIN_EMAIL}`);
  console.log(`Admin password: ${ADMIN_PASSWORD}`);
});
