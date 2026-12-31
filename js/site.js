import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, where } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { DEFAULT_SETTINGS } from "./config.js";
import { app, db, $, $$ } from "./util.js";
import { esc, inr, cover, img, waUrl, ext, productPath, soldOut, maxQty, featuredList, searchList, grid, catCards, filterLinks, productView, contactParts, reviewsBlock } from "./views.js";

isSupported().then((ok) => ok && getAnalytics(app)).catch(() => {});

// Old shared links (index.html#product-abc, #shop ...) go to the new pages
const old = location.hash.slice(1).match(/^(shop|product|cart|about|contact)(?:-(.+))?$/);
if (old) location.replace(old[1] + ".html" + (old[2] ? (old[1] === "shop" ? "?cat=" : "?id=") + encodeURIComponent(old[2]) : ""));

const params = new URLSearchParams(location.search);
const productId = params.get("id") || "", catId = params.get("cat") || "";
let products = [], categories = [], reviews = [];
let settings = { ...DEFAULT_SETTINGS }, state = "loading";
let qty = 1, pic = 0; // product page state
const origin = new URL(".", location.href).href; // folder of the site, for links in WhatsApp messages

/* ---------- cart: {productId: quantity}, kept in this browser ---------- */
const CART_KEY = "thalithara_cart";
const readCart = () => { try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch { return {}; } };
let cart = readCart();
const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage blocked: cart lasts until the page closes */ } };
const cartLines = () => Object.entries(cart).map(([id, q]) => {
  const p = products.find((x) => x.id === id);
  return { id, p, q: p && !soldOut(p) ? Math.max(1, Math.min(q, maxQty(p))) : q, ok: !!p && !soldOut(p) };
});
/* ---------- wishlist: [productId], kept in this browser ---------- */
const WISH_KEY = "thalithara_wishlist";
const readWish = () => { try { const v = JSON.parse(localStorage.getItem(WISH_KEY)); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); } };
let wished = readWish();
const saveWish = () => { try { localStorage.setItem(WISH_KEY, JSON.stringify([...wished])); } catch { /* storage blocked: list lasts until the page closes */ } };
function toggleWish(id) {
  if (!wished.delete(id)) wished.add(id);
  saveWish();
  if ($("#wishlist")) return renderWishlist();
  paintHearts(); // only the hearts change, so the page does not reload its photos
}
function paintHearts() {
  $$("[data-wish]").forEach((b) => {
    const on = wished.has(b.dataset.wish);
    b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", b.getAttribute("aria-label").replace(/^(Add to|Remove from)/, on ? "Remove from" : "Add to"));
  });
}
function renderWishlist() {
  const box = $("#wishlist");
  if (state === "loading") return (box.innerHTML = '<p class="empty">Loading your wishlist…</p>');
  if (state === "error") return (box.innerHTML = '<p class="empty">The wishlist could not be loaded. Please try again shortly.</p>');
  if (!wished.size) return (box.innerHTML = '<p class="empty">Your wishlist is empty. Tap the ♡ on a product to save it. <a class="under" href="shop.html">Browse the shop</a></p>');
  const found = [...wished].reverse().map((id) => products.find((p) => p.id === id)).filter(Boolean); // newest first
  const gone = [...wished].filter((id) => !products.some((p) => p.id === id));
  box.innerHTML = (found.length ? grid(found, { settings, origin, wished }) : "")
    + (gone.length ? `<p class="empty">${gone.length} saved item${gone.length === 1 ? " is" : "s are"} no longer available. ${gone.map((id) => `<button class="remove" data-wish="${esc(id)}" aria-pressed="true" aria-label="Remove from wishlist: unavailable item">Remove</button>`).join(" ")}</p>` : "");
}

let toastTimer;
function addToCart(id, n) {
  const p = products.find((x) => x.id === id);
  if (!p || soldOut(p)) return;
  const had = cart[id] || 0;
  cart[id] = Math.min(had + n, maxQty(p)); saveCart(); render();
  const t = $("#added");
  t.innerHTML = `<span>${cart[id] === had ? `Only ${had} available, already in cart` : `${esc(p.name)} added to cart`}</span><a href="cart.html">View cart</a>`;
  t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 4000);
}
const cartMessage = (lines) => ["Hello THALITHARA!", "I would like to order:", "",
  ...lines.map(({ p, q }, i) => `${i + 1}. ${p.name}\n   ₹${p.price} x ${q} = ₹${p.price * q}\n   ${origin}${productPath(p)}`), "",
  `Total quantity: ${lines.reduce((n, l) => n + l.q, 0)}`, `Total: ₹${lines.reduce((n, l) => n + l.p.price * l.q, 0)}`, "",
  "Please share the next steps for ordering."].join("\n");
function logEnquiry(id, quantity) {
  const p = products.find((x) => x.id === id);
  if (!p || soldOut(p)) return;
  addDoc(collection(db, "enquiries"), {
    productId: p.id, productName: p.name, price: p.price, quantity,
    total: p.price * quantity, status: "new", createdAt: serverTimestamp(),
  }).catch((e) => console.warn("Enquiry not saved:", e.message));
}

function renderCart() {
  const box = $("#cart");
  if (state === "loading") return (box.innerHTML = '<p class="empty">Loading your cart…</p>');
  if (state === "error") return (box.innerHTML = '<p class="empty">The cart could not be loaded. Please try again shortly.</p>');
  const lines = cartLines(), good = lines.filter((l) => l.ok);
  if (!lines.length) return (box.innerHTML = '<p class="empty">Your cart is empty. <a class="under" href="shop.html">Browse the shop</a></p>');
  const total = good.reduce((n, l) => n + l.p.price * l.q, 0);
  box.innerHTML = `<div class="cartgrid"><ul class="lines">${lines.map(({ id, p, q, ok }) => `<li>
      ${p ? `<a href="${productPath(p)}"><img src="${esc(img(cover(p), 200))}" alt=""></a>` : '<span class="noimg"></span>'}
      <div><h3>${p ? esc(p.name) : "This product"}</h3>${ok ? `<span class="muted">${inr(p.price)} each</span>
        <div class="step"><button data-line="${id}" data-d="-1" aria-label="Decrease quantity" ${q <= 1 ? "disabled" : ""}>−</button><output>${q}</output><button data-line="${id}" data-d="1" aria-label="Increase quantity" ${q >= maxQty(p) ? "disabled" : ""}>+</button></div>`
        : '<span class="sold">Not available now, so it is left out of the order</span>'}</div>
      <div class="end">${ok ? `<strong>${inr(p.price * q)}</strong>` : ""}<button class="remove" data-remove="${id}">Remove</button></div></li>`).join("")}</ul>
    <aside class="summary"><h2>Order summary</h2>
      <div><span>Items</span><span>${good.reduce((n, l) => n + l.q, 0)}</span></div><div class="grand"><span>Total</span><strong>${inr(total)}</strong></div>
      ${good.length ? `<a class="btn buy" ${ext} data-order href="${esc(waUrl(settings.whatsappNumber, cartMessage(good)))}">Order all on WhatsApp</a>
      <p class="muted">WhatsApp opens with every item written out. Check it and press send.</p>` : ""}
      <button class="remove" data-clear>Empty cart</button></aside></div>`;
}

function renderContacts() {
  const c = contactParts(settings);
  if ($("#rows")) $("#rows").innerHTML = c.rows;
  if ($("#waContact")) $("#waContact").href = c.wa;
  $("#footContact").innerHTML = c.foot;
  $("#followCol").hidden = !c.social;
  $("#footSocial").innerHTML = c.social;
}

// Title, description and product data for search engines
function productSeo(p) {
  const url = origin + productPath(p), text = String(p.short || p.desc || p.name).slice(0, 150);
  document.title = `${p.name} | THALITHARA`;
  $('meta[name="description"]').content = `${text} ₹${p.price}. Order on WhatsApp.`;
  const tag = (id, make) => $("#" + id) || document.head.appendChild(Object.assign(document.createElement(make), { id }));
  Object.assign(tag("canonical", "link"), { rel: "canonical", href: url });
  Object.assign(tag("ld", "script"), { type: "application/ld+json", textContent: JSON.stringify({
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: text,
    image: (p.images || []).map((m) => new URL(img(m.url, 1200), origin).href),
    offers: { "@type": "Offer", url, priceCurrency: "INR", price: p.price, availability: "https://schema.org/" + (soldOut(p) ? "OutOfStock" : "InStock") },
  }) });
}

// Each page has only its own elements; fill in whichever are present.
function render() {
  const ctx = { settings, origin, wished };
  const message = (t) => `<p class="empty">${t}</p>`;
  const waiting = state === "loading" ? message("Loading products…") : state === "error" ? message("Products could not be loaded. Please try again shortly.") : "";
  if ($("#featured")) {
    $("#featured").innerHTML = waiting || grid(featuredList(products), ctx);
    $("#catSection").hidden = !categories.length;
    $("#cats").innerHTML = catCards(categories, products);
  }
  if ($("#all")) {
    const q = $("#shopSearch").value.trim();
    const found = searchList(products, catId, q);
    $("#filters").innerHTML = filterLinks(categories, catId);
    const cat = categories.find((c) => c.id === catId);
    if (cat) { $("h1").textContent = cat.name; document.title = `${cat.name} | THALITHARA`; }
    $("#all").innerHTML = waiting || (q && !found.length ? message("No products match your search.") : grid(found, ctx));
  }
  if ($("#pd")) {
    const p = products.find((x) => x.id === productId);
    if (p) { qty = Math.min(qty, maxQty(p)); productSeo(p); }
    $("#pd").innerHTML = waiting ? `<div class="wrap sec">${waiting}</div>`
      : p ? productView(p, { products, categories, ...ctx, qty, pic })
      : '<div class="wrap sec"><h1>Not available</h1><p class="empty">This product is not available. <a class="under" href="shop.html">Back to shop</a></p></div>';
  }
  if ($("#reviewSection")) {
    $("#reviewSection").innerHTML = reviewsBlock(reviews);
    $("#reviewSection").hidden = !reviews.length;
  }
  if ($("#cart")) renderCart();
  if ($("#wishlist")) renderWishlist();
  renderContacts();
  const count = cartLines().filter((l) => state !== "ready" || l.ok).reduce((n, l) => n + l.q, 0);
  $("#cartCount").textContent = count;
  $("#cartLink").setAttribute("aria-label", `Cart, ${count} items`);
}

document.addEventListener("click", (e) => {
  const buy = e.target.closest("[data-buy]");
  if (buy) logEnquiry(buy.dataset.buy, buy.closest("#pd .info, #pd .dock") ? qty : 1);
  const wish = e.target.closest("[data-wish]");
  if (wish) toggleWish(wish.dataset.wish);
  const add = e.target.closest("[data-add]");
  if (add) addToCart(add.dataset.add, add.closest("#pd .info, #pd .dock") ? qty : 1);
  if (e.target.closest("[data-order]")) cartLines().filter((l) => l.ok).forEach((l) => logEnquiry(l.id, l.q));
  const line = e.target.closest("[data-line]");
  if (line) { const l = cartLines().find((x) => x.id === line.dataset.line); cart[l.id] = l.q + Number(line.dataset.d); saveCart(); render(); }
  const rm = e.target.closest("[data-remove]");
  if (rm) { delete cart[rm.dataset.remove]; saveCart(); render(); }
  if (e.target.closest("[data-clear]") && confirm("Remove everything from your cart?")) { cart = {}; saveCart(); render(); }
  const step = e.target.closest("[data-step]");
  if (step) { qty += Number(step.dataset.step); render(); }
  const thumb = e.target.closest("[data-pic]");
  if (thumb) { pic = Number(thumb.dataset.pic); render(); }
});
$(".menu").onclick = (e) => e.currentTarget.setAttribute("aria-expanded", $("nav").classList.toggle("open"));
if ($("#shopSearch")) {
  $("#shopSearch").oninput = render;
  if (params.has("search")) $("#shopSearch").focus();
}
$("#searchBtn").onclick = () => { const box = $("#shopSearch"); if (box) box.focus(); else location.href = "shop.html?search=1"; };
addEventListener("storage", (e) => { if (e.key === CART_KEY) { cart = readCart(); render(); }
  if (e.key === WISH_KEY) { wished = readWish(); render(); } });

onSnapshot(query(collection(db, "products"), where("active", "==", true)), (s) => {
  if (s.metadata.fromCache && s.empty) return; // offline: keep what the server sent
  products = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  state = "ready"; render();
}, (e) => { console.warn(e.message); if (state === "loading") { state = "error"; render(); } });
onSnapshot(collection(db, "categories"), (s) => {
  categories = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.order || 0) - (b.order || 0)); render();
}, (e) => console.warn(e.message));
onSnapshot(doc(db, "settings", "store"), (s) => { settings = { ...DEFAULT_SETTINGS, ...s.data() }; render(); }, (e) => console.warn(e.message));
if ($("#reviewSection")) onSnapshot(collection(db, "reviews"), (s) => {
  if (s.metadata.fromCache && s.empty) return;
  reviews = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)); render();
}, (e) => console.warn(e.message));
render();
