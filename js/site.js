import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, where } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { DEFAULT_SETTINGS } from "./config.js";
import { app, db, $, $$, esc, inr, cover, img, waUrl } from "./util.js";

isSupported().then((ok) => ok && getAnalytics(app)).catch(() => {});

let products = [], categories = [], settings = { ...DEFAULT_SETTINGS }, state = "loading";
let shown = "", qty = 1, pic = 0; // product page state
const PAGE = 20;
let homeLimit = PAGE; // products shown on the home page

const soldOut = (p) => p.stock === 0;

/* ---------- cart: {productId: quantity}, kept in this browser ---------- */
const CART_KEY = "thalithara_cart";
const readCart = () => { try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch { return {}; } };
let cart = readCart();
const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage blocked: cart lasts until the page closes */ } };
const maxQty = (p) => (p.stock > 0 ? Math.min(p.stock, 99) : 99);
const cartLines = () => Object.entries(cart).map(([id, q]) => {
  const p = products.find((x) => x.id === id);
  return { id, p, q: p && !soldOut(p) ? Math.max(1, Math.min(q, maxQty(p))) : q, ok: !!p && !soldOut(p) };
});
let toastTimer;
function addToCart(id, n) {
  const p = products.find((x) => x.id === id);
  if (!p || soldOut(p)) return;
  const had = cart[id] || 0;
  cart[id] = Math.min(had + n, maxQty(p)); saveCart(); render();
  const t = $("#added");
  t.innerHTML = `<span>${cart[id] === had ? `Only ${had} available, already in cart` : `${esc(p.name)} added to cart`}</span><a href="#cart">View cart</a>`;
  t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 4000);
}
const cartMessage = (lines) => ["Hello THALITHARA!", "I would like to order:", "",
  ...lines.map(({ p, q }, i) => `${i + 1}. ${p.name}\n   ₹${p.price} x ${q} = ₹${p.price * q}\n   ${link(p)}`), "",
  `Total quantity: ${lines.reduce((n, l) => n + l.q, 0)}`, `Total: ₹${lines.reduce((n, l) => n + l.p.price * l.q, 0)}`, "",
  "Please share the next steps for ordering."].join("\n");
const link = (p) => `${location.origin}${location.pathname}#product-${p.id}`;
const orderMessage = (p, q) => ["Hello THALITHARA!", "I would like to order:", "",
  `Product: ${p.name}`, `Price: ₹${p.price}`, `Quantity: ${q}`, `Total: ₹${p.price * q}`,
  `Product link: ${link(p)}`, "", "Please share the next steps for ordering."].join("\n");
const askMessage = (p) => `Hello THALITHARA! When will ${p.name} be available?`;
const ext = 'target="_blank" rel="noopener noreferrer"';

function logEnquiry(id, quantity) {
  const p = products.find((x) => x.id === id);
  if (!p || soldOut(p)) return;
  addDoc(collection(db, "enquiries"), {
    productId: p.id, productName: p.name, price: p.price, quantity,
    total: p.price * quantity, status: "new", createdAt: serverTimestamp(),
  }).catch((e) => console.warn("Enquiry not saved:", e.message));
}

const card = (p) => `<article class="card">
  <a class="pic" href="#product-${p.id}"><img src="${esc(img(cover(p), 600))}" alt="${esc(p.name)}" loading="lazy"></a>
  <h3><a href="#product-${p.id}">${esc(p.name)}</a></h3><span class="ml" lang="ml">${esc(p.nameMl)}</span>
  <p class="desc muted">${esc(p.short)}</p>
  <div class="price-row"><span class="price">${inr(p.price)}</span>${soldOut(p) ? '<span class="sold">Out of stock</span>' : ""}</div>
  <div class="acts">${soldOut(p) ? "" : `<button class="btn add" data-add="${p.id}">Add to Cart</button>`}<a class="btn line" href="#product-${p.id}">View Product</a>
  <a class="btn" ${ext} href="${esc(waUrl(settings.whatsappNumber, soldOut(p) ? askMessage(p) : orderMessage(p, 1)))}" ${soldOut(p) ? "" : `data-buy="${p.id}"`}>${soldOut(p) ? "Ask us" : "Buy Now"}</a></div></article>`;

const grid = (list) => state === "error" ? '<p class="empty">Products could not be loaded. Please try again shortly.</p>'
  : state === "loading" ? '<p class="empty">Loading products…</p>'
  : list.length ? `<div class="grid">${list.map(card).join("")}</div>` : '<p class="empty">New pieces are coming soon.</p>';

function renderHome() {
  // every visible product: featured ones first, then the rest (newest first)
  const list = [...products].sort((a, b) => !!b.featured - !!a.featured);
  $("#featured").innerHTML = grid(list.slice(0, homeLimit));
  $("#loadMore").hidden = list.length <= homeLimit;
  $("#catSection").hidden = !categories.length;
  $("#cats").innerHTML = categories.map((c) => `<a class="cat" href="#shop-${c.id}"><figure><img src="${esc(img(cover(products.find((p) => p.categoryId === c.id)), 500))}" alt=""></figure><h3>${esc(c.name)}</h3><p class="muted">${esc(c.note)}</p></a>`).join("");
}

function renderCart() {
  const box = $("#cart");
  if (state === "loading") return (box.innerHTML = '<p class="empty">Loading your cart…</p>');
  if (state === "error") return (box.innerHTML = '<p class="empty">The cart could not be loaded. Please try again shortly.</p>');
  const lines = cartLines(), good = lines.filter((l) => l.ok);
  if (!lines.length) return (box.innerHTML = '<p class="empty">Your cart is empty. <a class="under" href="#shop">Browse the shop</a></p>');
  const total = good.reduce((n, l) => n + l.p.price * l.q, 0);
  box.innerHTML = `<div class="cartgrid"><ul class="lines">${lines.map(({ id, p, q, ok }) => `<li>
      ${p ? `<a href="#product-${p.id}"><img src="${esc(img(cover(p), 200))}" alt=""></a>` : '<span class="noimg"></span>'}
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

function renderShop(cat) {
  $("#filters").innerHTML = [{ id: "", name: "All products" }, ...categories]
    .map((c) => `<a href="#shop${c.id ? "-" + c.id : ""}" ${c.id === cat ? 'aria-current="true"' : ""}>${esc(c.name)}</a>`).join("");
  const q = $("#shopSearch").value.trim().toLowerCase();
  const found = products.filter((p) => (!cat || p.categoryId === cat) && `${p.name} ${p.nameMl || ""}`.toLowerCase().includes(q));
  $("#all").innerHTML = q && state === "ready" && !found.length ? '<p class="empty">No products match your search.</p>' : grid(found);
}

function renderProduct(id) {
  const p = products.find((x) => x.id === id);
  if (!p) {
    $("#pd").innerHTML = `<div class="wrap sec"><p class="empty">${state === "loading" ? "Loading…" : 'This product is not available. <a class="under" href="#shop">Back to shop</a>'}</p></div>`;
    return;
  }
  const images = p.images?.length ? p.images : [{ url: cover(p) }];
  const cat = categories.find((c) => c.id === p.categoryId);
  const max = p.stock > 0 ? Math.min(p.stock, 99) : 99;
  qty = Math.min(qty, max); pic = Math.min(pic, images.length - 1);
  const href = esc(waUrl(settings.whatsappNumber, soldOut(p) ? askMessage(p) : orderMessage(p, qty)));
  const buy = soldOut(p) ? "" : `data-buy="${p.id}"`;
  const more = [...products.filter((x) => x.id !== p.id)].sort((a) => (a.categoryId === p.categoryId ? -1 : 1)).slice(0, 4);
  $("#pd").innerHTML = `<div class="wrap crumb muted"><a href="#shop">Shop</a>${cat ? ` / <a href="#shop-${cat.id}">${esc(cat.name)}</a>` : ""}</div>
  <div class="wrap pd"><div class="gal">
    <div class="thumbs">${images.map((m, i) => `<button data-pic="${i}" aria-pressed="${i === pic}" aria-label="Image ${i + 1}"><img src="${esc(img(m.url, 160))}" alt=""></button>`).join("")}</div>
    <img class="main" src="${esc(img(images[pic].url, 1200))}" alt="${esc(p.name)}"></div>
  <div class="info"><h1>${esc(p.name)}</h1><span class="ml" lang="ml">${esc(p.nameMl)}</span><div class="price">${inr(p.price)}</div>
    <p style="white-space:pre-line">${esc(p.desc)}</p>
    ${soldOut(p) ? '<p class="sold">Out of stock</p>' : `<div class="qty"><div><div>Quantity</div><div class="step">
      <button data-step="-1" aria-label="Decrease quantity" ${qty <= 1 ? "disabled" : ""}>−</button><output>${qty}</output>
      <button data-step="1" aria-label="Increase quantity" ${qty >= max ? "disabled" : ""}>+</button></div></div>
      <div class="total">Total price<strong>${inr(p.price * qty)}</strong></div></div>`}
    ${soldOut(p) ? "" : `<button class="btn line buy" data-add="${p.id}">Add to Cart</button>`}
    <a class="btn buy" ${ext} href="${href}" ${buy}>${soldOut(p) ? "Ask about availability" : "Buy Now on WhatsApp"}</a>
    <p class="how muted">WhatsApp opens with your message written out. Check it and press send.</p>
    ${p.specs?.length ? `<h2>Specifications</h2><dl>${p.specs.map((s) => `<dt>${esc(s.k)}</dt><dd>${esc(s.v)}</dd>`).join("")}</dl>` : ""}
  </div></div>
  ${more.length ? `<div class="wrap" style="padding-bottom:90px"><div class="head"><h2>You may also like</h2></div>${grid(more)}</div>` : ""}
  <div class="dock"><div>${esc(p.name)}<br><strong>${inr(p.price * (soldOut(p) ? 1 : qty))}</strong></div>
    <span>${soldOut(p) ? "" : `<button class="btn line" data-add="${p.id}">Add to Cart</button>`}<a class="btn" ${ext} href="${href}" ${buy}>${soldOut(p) ? "Ask us" : "Buy Now"}</a></span></div>`;
}

function renderContacts() {
  const s = settings, safe = (u) => /^https:\/\//i.test(u || "");
  const social = [["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"]].filter(([k]) => safe(s[k]));
  const tel = s.phone ? `<a href="tel:${esc(s.phone.replace(/\s/g, ""))}">${esc(s.phone)}</a>` : "";
  const mail = s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : "";
  $("#rows").innerHTML = (tel ? `<div><span>Phone</span>${tel}</div>` : "") + (mail ? `<div><span>Email</span>${mail}</div>` : "")
    + social.map(([k, n]) => `<div><span>${n}</span><a ${ext} href="${esc(s[k])}">Follow us</a></div>`).join("");
  $("#footContact").innerHTML = tel + mail + `<a ${ext} href="${esc(waUrl(s.whatsappNumber, "Hello THALITHARA!"))}">WhatsApp</a>`;
  $("#followCol").hidden = !social.length;
  $("#footSocial").innerHTML = social.map(([k, n]) => `<a ${ext} href="${esc(s[k])}">${n}</a>`).join("");
  $("#waContact").href = waUrl(s.whatsappNumber, "Hello THALITHARA! I have a question.");
}

function render() {
  const h = location.hash.slice(1) || "home";
  let view = h.split("-")[0];
  if (!["home", "shop", "product", "cart", "about", "contact"].includes(view)) view = "home";
  if (view === "home") renderHome();
  if (view === "shop") renderShop(h.slice(5));
  if (view === "product") {
    const id = h.slice(8);
    if (id !== shown) { shown = id; qty = 1; pic = 0; }
    renderProduct(id);
  }
  if (view === "cart") renderCart();
  renderContacts();
  const count = cartLines().filter((l) => state !== "ready" || l.ok).reduce((n, l) => n + l.q, 0);
  $("#cartCount").textContent = count;
  $("#cartLink").setAttribute("aria-label", `Cart, ${count} items`);
  $$(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + view));
  $$("nav a").forEach((a) => (a.dataset.n === (view === "product" ? "shop" : view) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
}

document.addEventListener("click", (e) => {
  const buy = e.target.closest("[data-buy]");
  if (buy) logEnquiry(buy.dataset.buy, buy.closest("#pd .info, #pd .dock") ? qty : 1);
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
$("#loadMore").onclick = () => { homeLimit += PAGE; render(); };
$("#shopSearch").oninput = render;
$("#searchBtn").onclick = () => {
  if (!location.hash.startsWith("#shop")) location.hash = "shop";
  setTimeout(() => $("#shopSearch").focus(), 50);
};
addEventListener("storage", (e) => { if (e.key === CART_KEY) { cart = readCart(); render(); } });
addEventListener("hashchange", () => { $("nav").classList.remove("open"); render(); window.scrollTo(0, 0); });

onSnapshot(query(collection(db, "products"), where("active", "==", true)), (s) => {
  products = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  state = "ready"; render();
}, (e) => { console.warn(e.message); state = "error"; render(); });
onSnapshot(collection(db, "categories"), (s) => {
  categories = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.order || 0) - (b.order || 0)); render();
}, (e) => console.warn(e.message));
onSnapshot(doc(db, "settings", "store"), (s) => { settings = { ...DEFAULT_SETTINGS, ...s.data() }; render(); }, (e) => console.warn(e.message));
render();
