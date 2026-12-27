import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, where } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { DEFAULT_SETTINGS } from "./config.js";
import { app, db, $, $$, esc, inr, cover, img, waUrl } from "./util.js";

isSupported().then((ok) => ok && getAnalytics(app)).catch(() => {});

let products = [], categories = [], settings = { ...DEFAULT_SETTINGS }, state = "loading";
let shown = "", qty = 1, pic = 0; // product page state

const soldOut = (p) => p.stock === 0;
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
  <div class="acts"><a class="btn line" href="#product-${p.id}">View Product</a>
  <a class="btn" ${ext} href="${esc(waUrl(settings.whatsappNumber, soldOut(p) ? askMessage(p) : orderMessage(p, 1)))}" ${soldOut(p) ? "" : `data-buy="${p.id}"`}>${soldOut(p) ? "Ask us" : "Buy Now"}</a></div></article>`;

const grid = (list) => state === "error" ? '<p class="empty">Products could not be loaded. Please try again shortly.</p>'
  : state === "loading" ? '<p class="empty">Loading products…</p>'
  : list.length ? `<div class="grid">${list.map(card).join("")}</div>` : '<p class="empty">New pieces are coming soon.</p>';

function renderHome() {
  const featured = products.filter((p) => p.featured).slice(0, 8);
  $("#featured").innerHTML = grid(featured.length ? featured : products.slice(0, 4));
  $("#catSection").hidden = !categories.length;
  $("#cats").innerHTML = categories.map((c) => `<a class="cat" href="#shop-${c.id}"><figure><img src="${esc(img(cover(products.find((p) => p.categoryId === c.id)), 500))}" alt=""></figure><h3>${esc(c.name)}</h3><p class="muted">${esc(c.note)}</p></a>`).join("");
}

function renderShop(cat) {
  $("#filters").innerHTML = [{ id: "", name: "All products" }, ...categories]
    .map((c) => `<a href="#shop${c.id ? "-" + c.id : ""}" ${c.id === cat ? 'aria-current="true"' : ""}>${esc(c.name)}</a>`).join("");
  $("#all").innerHTML = grid(cat ? products.filter((p) => p.categoryId === cat) : products);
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
    <a class="btn buy" ${ext} href="${href}" ${buy}>${soldOut(p) ? "Ask about availability" : "Buy Now on WhatsApp"}</a>
    <p class="how muted">WhatsApp opens with your message written out. Check it and press send.</p>
    ${p.specs?.length ? `<h2>Specifications</h2><dl>${p.specs.map((s) => `<dt>${esc(s.k)}</dt><dd>${esc(s.v)}</dd>`).join("")}</dl>` : ""}
  </div></div>
  ${more.length ? `<div class="wrap" style="padding-bottom:90px"><div class="head"><h2>You may also like</h2></div>${grid(more)}</div>` : ""}
  <div class="dock"><div>${esc(p.name)}<br><strong>${inr(p.price * (soldOut(p) ? 1 : qty))}</strong></div>
    <a class="btn" ${ext} href="${href}" ${buy}>${soldOut(p) ? "Ask us" : "Buy Now"}</a></div>`;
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
  if (!["home", "shop", "product", "about", "contact"].includes(view)) view = "home";
  if (view === "home") renderHome();
  if (view === "shop") renderShop(h.slice(5));
  if (view === "product") {
    const id = h.slice(8);
    if (id !== shown) { shown = id; qty = 1; pic = 0; }
    renderProduct(id);
  }
  renderContacts();
  $$(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + view));
  $$("nav a").forEach((a) => (a.dataset.n === (view === "product" ? "shop" : view) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
}

document.addEventListener("click", (e) => {
  const buy = e.target.closest("[data-buy]");
  if (buy) logEnquiry(buy.dataset.buy, buy.closest("#pd .info, #pd .dock") ? qty : 1);
  const step = e.target.closest("[data-step]");
  if (step) { qty += Number(step.dataset.step); render(); }
  const thumb = e.target.closest("[data-pic]");
  if (thumb) { pic = Number(thumb.dataset.pic); render(); }
});
$(".menu").onclick = (e) => e.currentTarget.setAttribute("aria-expanded", $("nav").classList.toggle("open"));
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
