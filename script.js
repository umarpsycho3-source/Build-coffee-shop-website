const header = document.querySelector(".site-header");
const navToggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".site-nav");
const menuGrid = document.querySelector("#menu-grid");
const cartItemsEl = document.querySelector("#cart-items");
const cartTotalEl = document.querySelector("#cart-total");
const orderForm = document.querySelector("#order-form");
const bookingForm = document.querySelector("#booking-form");
const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const logoutButton = document.querySelector("#logout-button");
const adminRefresh = document.querySelector("#admin-refresh");
const adminLocked = document.querySelector("#admin-locked");
const adminPanel = document.querySelector("#admin-panel");
const reportCards = document.querySelector("#report-cards");
const menuForm = document.querySelector("#menu-form");
const menuFormClear = document.querySelector("#menu-form-clear");
const adminMenuTable = document.querySelector("#admin-menu-table");
const adminOrdersTable = document.querySelector("#admin-orders-table");
const adminBookingsTable = document.querySelector("#admin-bookings-table");
const adminUsersTable = document.querySelector("#admin-users-table");
const messageDialog = document.querySelector("#message-dialog");
const messageDialogText = document.querySelector("#message-dialog-text");
const messageDialogLink = document.querySelector("#message-dialog-link");

let state = {
  currency: "LKR",
  filter: "all",
  menu: [],
  cart: [],
  me: null,
};

const money = (amount, currency = state.currency) => {
  const value = Number(amount || 0);
  if (currency === "USD") {
    return `$${value.toFixed(2)}`;
  }
  return `LKR ${Math.round(value).toLocaleString("en-LK")}`;
};

const escapeHtml = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const setStatus = (form, message, isError = false) => {
  const status = form.querySelector(".form-status");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("error", isError);
};

const api = async (path, options = {}) => {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "same-origin",
    ...options,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
};

const formJson = (form) => Object.fromEntries(new FormData(form).entries());

const setHeaderState = () => {
  header.classList.toggle("scrolled", window.scrollY > 20);
};

setHeaderState();
window.addEventListener("scroll", setHeaderState);

navToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

nav.addEventListener("click", (event) => {
  if (event.target.matches("a")) {
    nav.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
  }
});

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((tab) => tab.classList.remove("active"));
    button.classList.add("active");
    renderMenu();
  });
});

document.querySelectorAll("[data-currency]").forEach((button) => {
  button.addEventListener("click", () => {
    state.currency = button.dataset.currency;
    document.querySelectorAll("[data-currency]").forEach((tab) => tab.classList.remove("active"));
    button.classList.add("active");
    renderMenu();
    renderCart();
  });
});

function renderMenu() {
  const items = state.menu.filter((item) => state.filter === "all" || item.category === state.filter);

  menuGrid.innerHTML = items
    .map((item) => {
      const price = state.currency === "USD" ? item.priceUsd : item.priceLkr;
      const alt = `${item.name} coffee shop item`;
      return `
        <article class="menu-card">
          <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(alt)}">
          <div class="menu-card-body">
            <h3>${escapeHtml(item.name)}</h3>
            <p>${escapeHtml(item.description)}</p>
            <div class="price-line">
              <span>${escapeHtml(item.category)}</span>
              <strong>${money(price)}</strong>
            </div>
            <button class="button primary" type="button" data-add-cart="${escapeHtml(item.id)}">Add to order</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderCart() {
  if (!state.cart.length) {
    cartItemsEl.innerHTML = `<p class="cart-empty">No items added yet.</p>`;
    cartTotalEl.textContent = money(0);
    return;
  }

  cartItemsEl.innerHTML = state.cart
    .map((cartItem) => {
      const item = state.menu.find((menuItem) => menuItem.id === cartItem.id);
      if (!item) return "";
      const price = state.currency === "USD" ? item.priceUsd : item.priceLkr;
      return `
        <div class="cart-item">
          <div>
            <strong>${escapeHtml(item.name)}</strong>
            <small>${cartItem.qty} x ${money(price)}</small>
          </div>
          <div class="cart-item-actions">
            <button class="icon-button" type="button" data-cart-minus="${escapeHtml(item.id)}" aria-label="Decrease ${escapeHtml(item.name)}">-</button>
            <span>${cartItem.qty}</span>
            <button class="icon-button" type="button" data-cart-plus="${escapeHtml(item.id)}" aria-label="Increase ${escapeHtml(item.name)}">+</button>
          </div>
        </div>
      `;
    })
    .join("");

  cartTotalEl.textContent = money(getCartTotal());
}

function getCartTotal() {
  return state.cart.reduce((sum, cartItem) => {
    const item = state.menu.find((menuItem) => menuItem.id === cartItem.id);
    if (!item) return sum;
    return sum + Number(state.currency === "USD" ? item.priceUsd : item.priceLkr) * cartItem.qty;
  }, 0);
}

document.addEventListener("click", async (event) => {
  const addId = event.target.dataset.addCart;
  const plusId = event.target.dataset.cartPlus;
  const minusId = event.target.dataset.cartMinus;
  const editMenuId = event.target.dataset.editMenu;
  const deleteMenuId = event.target.dataset.deleteMenu;
  const deleteOrderId = event.target.dataset.deleteOrder;
  const deleteBookingId = event.target.dataset.deleteBooking;
  const deleteUserId = event.target.dataset.deleteUser;

  if (addId) addToCart(addId, 1);
  if (plusId) addToCart(plusId, 1);
  if (minusId) addToCart(minusId, -1);
  if (editMenuId) fillMenuForm(editMenuId);
  if (deleteMenuId) await adminDelete(`/api/admin/menu/${deleteMenuId}`);
  if (deleteOrderId) await adminDelete(`/api/admin/orders/${deleteOrderId}`);
  if (deleteBookingId) await adminDelete(`/api/admin/bookings/${deleteBookingId}`);
  if (deleteUserId) await adminDelete(`/api/admin/users/${deleteUserId}`);
});

document.addEventListener("change", async (event) => {
  const orderStatusId = event.target.dataset.orderStatus;
  const bookingStatusId = event.target.dataset.bookingStatus;

  if (orderStatusId) {
    await api(`/api/admin/orders/${orderStatusId}`, {
      method: "PUT",
      body: JSON.stringify({ status: event.target.value }),
    });
    await loadAdmin();
  }

  if (bookingStatusId) {
    await api(`/api/admin/bookings/${bookingStatusId}`, {
      method: "PUT",
      body: JSON.stringify({ status: event.target.value }),
    });
    await loadAdmin();
  }
});

function addToCart(id, qtyChange) {
  const existing = state.cart.find((item) => item.id === id);
  if (existing) {
    existing.qty += qtyChange;
    if (existing.qty <= 0) {
      state.cart = state.cart.filter((item) => item.id !== id);
    }
  } else if (qtyChange > 0) {
    state.cart.push({ id, qty: 1 });
  }
  renderCart();
}

orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.cart.length) {
    setStatus(orderForm, "Add at least one item to the order.", true);
    return;
  }

  try {
    const payload = {
      ...formJson(orderForm),
      currency: state.currency,
      items: state.cart,
    };
    const result = await api("/api/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    state.cart = [];
    orderForm.reset();
    renderCart();
    setStatus(orderForm, "Order saved. Send the WhatsApp message to notify the shop.");
    messageDialogText.textContent = `Order ${result.order.orderNumber} was saved. WhatsApp will open with the order message ready to send.`;
    messageDialogLink.href = result.whatsappUrl;
    messageDialog.showModal();
    await loadAdminIfAllowed();
  } catch (error) {
    setStatus(orderForm, error.message, true);
  }
});

bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const result = await api("/api/bookings", {
      method: "POST",
      body: JSON.stringify(formJson(bookingForm)),
    });
    bookingForm.reset();
    setDateMinimum();
    setStatus(bookingForm, `Booking request ${result.booking.bookingNumber} saved.`);
    await loadAdminIfAllowed();
  } catch (error) {
    setStatus(bookingForm, error.message, true);
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const result = await api("/api/register", {
      method: "POST",
      body: JSON.stringify(formJson(registerForm)),
    });
    state.me = result.user;
    registerForm.reset();
    setStatus(registerForm, `Account created. Welcome, ${result.user.name}.`);
    updateAuthUi();
    await loadAdminIfAllowed();
  } catch (error) {
    setStatus(registerForm, error.message, true);
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const result = await api("/api/login", {
      method: "POST",
      body: JSON.stringify(formJson(loginForm)),
    });
    state.me = result.user;
    loginForm.reset();
    setStatus(loginForm, `Logged in as ${result.user.name}.`);
    updateAuthUi();
    if (result.user.role === "admin") {
      window.location.hash = "admin";
      await loadAdmin();
    }
  } catch (error) {
    setStatus(loginForm, error.message, true);
  }
});

logoutButton.addEventListener("click", async () => {
  await api("/api/logout", { method: "POST", body: "{}" });
  state.me = null;
  updateAuthUi();
  adminPanel.classList.add("hidden");
  adminLocked.classList.remove("hidden");
});

adminRefresh.addEventListener("click", loadAdmin);

menuForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = formJson(menuForm);
  const id = payload.id;
  delete payload.id;
  payload.priceLkr = Number(payload.priceLkr);
  payload.priceUsd = Number(payload.priceUsd);

  try {
    await api(id ? `/api/admin/menu/${id}` : "/api/admin/menu", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    setStatus(menuForm, "Menu item saved.");
    menuForm.reset();
    await loadMenu();
    await loadAdmin();
  } catch (error) {
    setStatus(menuForm, error.message, true);
  }
});

menuFormClear.addEventListener("click", () => {
  menuForm.reset();
  menuForm.elements.id.value = "";
  setStatus(menuForm, "");
});

function fillMenuForm(id) {
  const item = state.menu.find((menuItem) => menuItem.id === id);
  if (!item) return;
  menuForm.elements.id.value = item.id;
  menuForm.elements.name.value = item.name;
  menuForm.elements.category.value = item.category;
  menuForm.elements.priceLkr.value = item.priceLkr;
  menuForm.elements.priceUsd.value = item.priceUsd;
  menuForm.elements.description.value = item.description;
  menuForm.elements.imageUrl.value = item.imageUrl;
  menuForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function adminDelete(path) {
  if (!confirm("Delete this record?")) return;
  await api(path, { method: "DELETE" });
  await loadMenu();
  await loadAdmin();
}

function updateAuthUi() {
  const isAdmin = state.me?.role === "admin";
  logoutButton.classList.toggle("hidden", !state.me);
  adminRefresh.classList.toggle("hidden", !isAdmin);
  adminLocked.classList.toggle("hidden", isAdmin);
  adminPanel.classList.toggle("hidden", !isAdmin);

  if (state.me) {
    orderForm.elements.customerName.value = state.me.name || "";
    orderForm.elements.phone.value = state.me.phone || "";
    bookingForm.elements.name.value = state.me.name || "";
    bookingForm.elements.email.value = state.me.email || "";
    bookingForm.elements.phone.value = state.me.phone || "";
  }
}

async function loadMenu() {
  const result = await api("/api/menu");
  state.menu = result.menu;
  renderMenu();
  renderCart();
}

async function loadMe() {
  const result = await api("/api/me");
  state.me = result.user;
  updateAuthUi();
}

async function loadAdminIfAllowed() {
  if (state.me?.role === "admin") {
    await loadAdmin();
  }
}

async function loadAdmin() {
  try {
    const result = await api("/api/admin/dashboard");
    renderReports(result.reports);
    renderAdminMenu(result.menu);
    renderAdminOrders(result.orders);
    renderAdminBookings(result.bookings);
    renderAdminUsers(result.users);
    adminLocked.classList.add("hidden");
    adminPanel.classList.remove("hidden");
    adminRefresh.classList.remove("hidden");
  } catch (error) {
    adminPanel.classList.add("hidden");
    adminLocked.classList.remove("hidden");
    adminRefresh.classList.add("hidden");
  }
}

function renderReports(reports) {
  reportCards.innerHTML = [
    ["Users", reports.userCount],
    ["Orders", reports.orderCount],
    ["Bookings", reports.bookingCount],
    ["Revenue", `${money(reports.revenueLkr, "LKR")} / ${money(reports.revenueUsd, "USD")}`],
  ]
    .map(([label, value]) => `<article class="dashboard-card"><span>${label}</span><strong>${value}</strong></article>`)
    .join("");
}

function renderAdminMenu(menu) {
  adminMenuTable.innerHTML = menu
    .map(
      (item) => `
      <tr>
        <td><strong>${escapeHtml(item.name)}</strong><br><small>${escapeHtml(item.category)}</small></td>
        <td>${money(item.priceLkr, "LKR")}<br>${money(item.priceUsd, "USD")}</td>
        <td class="table-actions">
          <button class="button secondary dark" type="button" data-edit-menu="${escapeHtml(item.id)}">Edit</button>
          <button class="button danger" type="button" data-delete-menu="${escapeHtml(item.id)}">Delete</button>
        </td>
      </tr>`
    )
    .join("");
}

function renderAdminOrders(orders) {
  adminOrdersTable.innerHTML = orders.length
    ? orders
        .map(
          (order) => `
          <tr>
            <td><strong>${escapeHtml(order.customerName)}</strong><br><small>${escapeHtml(order.orderNumber)} | ${escapeHtml(order.phone)}</small></td>
            <td>${money(order.total, order.currency)}<br><small>${escapeHtml(order.deliveryMethod)}</small></td>
            <td>
              <select class="status-select" data-order-status="${escapeHtml(order.id)}">
                ${["Pending", "Preparing", "Ready", "Completed", "Cancelled"].map((status) => `<option ${order.status === status ? "selected" : ""}>${status}</option>`).join("")}
              </select>
            </td>
            <td class="table-actions">
              <a class="button secondary dark" href="${escapeHtml(order.whatsappUrl)}" target="_blank" rel="noopener">WhatsApp</a>
              <button class="button danger" type="button" data-delete-order="${escapeHtml(order.id)}">Delete</button>
            </td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="4">No orders yet.</td></tr>`;
}

function renderAdminBookings(bookings) {
  adminBookingsTable.innerHTML = bookings.length
    ? bookings
        .map(
          (booking) => `
          <tr>
            <td><strong>${escapeHtml(booking.name)}</strong><br><small>${escapeHtml(booking.phone)} | ${escapeHtml(booking.email)}</small></td>
            <td>${escapeHtml(booking.date)} ${escapeHtml(booking.time)}<br><small>${escapeHtml(booking.guests)} guests</small></td>
            <td>
              <select class="status-select" data-booking-status="${escapeHtml(booking.id)}">
                ${["Pending", "Confirmed", "Completed", "Cancelled"].map((status) => `<option ${booking.status === status ? "selected" : ""}>${status}</option>`).join("")}
              </select>
            </td>
            <td><button class="button danger" type="button" data-delete-booking="${escapeHtml(booking.id)}">Delete</button></td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="4">No bookings yet.</td></tr>`;
}

function renderAdminUsers(users) {
  adminUsersTable.innerHTML = users.length
    ? users
        .map(
          (user) => `
          <tr>
            <td><strong>${escapeHtml(user.name)}</strong><br><small>${escapeHtml(user.phone || "")}</small></td>
            <td>${escapeHtml(user.email)}<br><small>${escapeHtml(user.role)}</small></td>
            <td>${user.role === "admin" ? "Protected" : `<button class="button danger" type="button" data-delete-user="${escapeHtml(user.id)}">Delete</button>`}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="3">No users yet.</td></tr>`;
}

function setDateMinimum() {
  document.querySelectorAll('input[type="date"]').forEach((input) => {
    input.min = new Date().toISOString().split("T")[0];
  });
}

async function init() {
  setDateMinimum();
  await loadMenu();
  await loadMe();
  await loadAdminIfAllowed();
}

init().catch((error) => {
  menuGrid.innerHTML = `<p>Could not load website data: ${escapeHtml(error.message)}</p>`;
});
