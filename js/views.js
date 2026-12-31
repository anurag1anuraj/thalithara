/* HTML for product cards, product page and reviews. */
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
export const cover = (p) => p?.images?.[0]?.url || "images/nettipattam-3.jpg";
export const img = (url, width = 900) =>
  url?.includes("res.cloudinary.com") ? url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`) : url;
export const waUrl = (number, text) => `https://wa.me/${(number || "").replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

export const productPath = (p) => `product.html?id=${encodeURIComponent(p.id)}`;
export const catPath = (id) => (id ? `shop.html?cat=${encodeURIComponent(id)}` : "shop.html");

export const soldOut = (p) => p.stock === 0;
export const maxQty = (p) => (p.stock > 0 ? Math.min(p.stock, 99) : 99);
export const ext = 'target="_blank" rel="noopener noreferrer"';
export const orderMessage = (p, q, origin) => ["Hello THALITHARA!", "I would like to order:", "",
  `Product: ${p.name}`, `Price: ₹${p.price}`, `Quantity: ${q}`, `Total: ₹${p.price * q}`,
  `Product link: ${origin}${productPath(p)}`, "", "Please share the next steps for ordering."].join("\n");
export const askMessage = (p) => `Hello THALITHARA! When will ${p.name} be available?`;

/** Home page shows only a few pieces; everything else lives on /shop. */
export const featuredList = (products) => {
  const f = products.filter((p) => p.featured);
  return f.length ? f.slice(0, 8) : products.slice(0, 4);
};
export const searchList = (products, cat, q = "") => products.filter((p) =>
  (!cat || p.categoryId === cat) && `${p.name} ${p.nameMl || ""}`.toLowerCase().includes(q.trim().toLowerCase()));

/** Heart button placed over a product photo. */
export const heart = (p, saved) => `<button class="wish" data-wish="${esc(p.id)}" aria-pressed="${!!saved}" aria-label="${saved ? "Remove from" : "Add to"} wishlist: ${esc(p.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5.4 16.3 2.5 12.8 2.5 8.9 2.5 6 4.7 4 7.4 4c1.9 0 3.6 1 4.6 2.7C13 5 14.7 4 16.6 4c2.7 0 4.9 2 4.9 4.9 0 3.900-2.900 7.400-9.500 12.100z"/></svg></button>`;

export const card = (p, { settings, origin, wished }) => `<article class="card">
  <div class="media"><a class="pic" href="${productPath(p)}"><img src="${esc(img(cover(p), 600))}" alt="${esc(p.name)}" width="600" height="750" loading="lazy"></a>${heart(p, wished?.has(p.id))}</div>
  <h3><a href="${productPath(p)}">${esc(p.name)}</a></h3><span class="ml" lang="ml">${esc(p.nameMl)}</span>
  <p class="desc muted">${esc(p.short)}</p>
  <div class="price-row"><span class="price">${inr(p.price)}</span>${soldOut(p) ? '<span class="sold">Out of stock</span>' : ""}</div>
  <div class="acts">${soldOut(p) ? "" : `<button class="btn add" data-add="${esc(p.id)}">Add to Cart</button>`}<a class="btn line" href="${productPath(p)}">View Product</a>
  <a class="btn" ${ext} href="${esc(waUrl(settings.whatsappNumber, soldOut(p) ? askMessage(p) : orderMessage(p, 1, origin)))}" ${soldOut(p) ? "" : `data-buy="${esc(p.id)}"`}>${soldOut(p) ? "Ask us" : "Buy Now"}</a></div></article>`;

export const grid = (list, ctx) => list.length ? `<div class="grid">${list.map((p) => card(p, ctx)).join("")}</div>` : '<p class="empty">New pieces are coming soon.</p>';

export const catCards = (categories, products) => categories.map((c) => `<a class="cat" href="${catPath(c.id)}"><figure><img src="${esc(img(cover(products.find((p) => p.categoryId === c.id)), 500))}" alt="${esc(c.name)}" width="500" height="667" loading="lazy"></figure><h3>${esc(c.name)}</h3><p class="muted">${esc(c.note)}</p></a>`).join("");

export const filterLinks = (categories, cat) => [{ id: "", name: "All products" }, ...categories]
  .map((c) => `<a href="${catPath(c.id)}" ${c.id === cat ? 'aria-current="true"' : ""}>${esc(c.name)}</a>`).join("");

export function productView(p, { products, categories, settings, origin, wished, qty = 1, pic = 0 }) {
  const images = p.images?.length ? p.images : [{ url: cover(p) }];
  const cat = categories.find((c) => c.id === p.categoryId);
  const max = maxQty(p);
  qty = Math.min(qty, max); pic = Math.min(pic, images.length - 1);
  const href = esc(waUrl(settings.whatsappNumber, soldOut(p) ? askMessage(p) : orderMessage(p, qty, origin)));
  const buy = soldOut(p) ? "" : `data-buy="${p.id}"`;
  const more = [...products.filter((x) => x.id !== p.id)].sort((a) => (a.categoryId === p.categoryId ? -1 : 1)).slice(0, 4);
  return `<div class="wrap crumb muted"><a href="shop.html">Shop</a>${cat ? ` / <a href="${catPath(cat.id)}">${esc(cat.name)}</a>` : ""}</div>
  <div class="wrap pd"><div class="gal">
    <div class="thumbs">${images.map((m, i) => `<button data-pic="${i}" aria-pressed="${i === pic}" aria-label="Image ${i + 1}"><img src="${esc(img(m.url, 160))}" alt="" width="160" height="200"></button>`).join("")}</div>
    <div class="media"><img class="main" src="${esc(img(images[pic].url, 1200))}" alt="${esc(p.name)}" width="900" height="1125" fetchpriority="high">${heart(p, wished?.has(p.id))}</div></div>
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
  ${more.length ? `<div class="wrap" style="padding-bottom:90px"><div class="head"><h2>You may also like</h2></div>${grid(more, { settings, origin, wished })}</div>` : ""}
  <div class="dock"><div>${esc(p.name)}<br><strong>${inr(p.price * (soldOut(p) ? 1 : qty))}</strong></div>
    <span>${soldOut(p) ? "" : `<button class="btn line" data-add="${p.id}">Add to Cart</button>`}<a class="btn" ${ext} href="${href}" ${buy}>${soldOut(p) ? "Ask us" : "Buy Now"}</a></span></div>`;
}

export function contactParts(s) {
  const safe = (u) => /^https:\/\//i.test(u || "");
  const social = [["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"]].filter(([k]) => safe(s[k]));
  const tel = s.phone ? `<a href="tel:${esc(s.phone.replace(/\s/g, ""))}">${esc(s.phone)}</a>` : "";
  const mail = s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : "";
  return {
    rows: (tel ? `<div><span>Phone</span>${tel}</div>` : "") + (mail ? `<div><span>Email</span>${mail}</div>` : "")
      + social.map(([k, n]) => `<div><span>${n}</span><a ${ext} href="${esc(s[k])}">Follow us</a></div>`).join(""),
    foot: tel + mail + `<a ${ext} href="${esc(waUrl(s.whatsappNumber, "Hello THALITHARA!"))}">WhatsApp</a>`,
    social: social.map(([k, n]) => `<a ${ext} href="${esc(s[k])}">${n}</a>`).join(""),
    wa: waUrl(s.whatsappNumber, "Hello THALITHARA! I have a question."),
  };
}

export const stars = (n) => `<span class="stars" role="img" aria-label="${Number(n.toFixed(1))} out of 5 stars"><i style="width:${(n / 5) * 100}%"></i></span>`;
const starCount = (r) => Math.min(5, Math.max(1, Math.round(Number(r.stars) || 5)));

export function reviewsBlock(reviews) {
  if (!reviews.length) return "";
  const avg = reviews.reduce((n, r) => n + starCount(r), 0) / reviews.length;
  return `<div class="sec wrap">
    <div class="head"><h2>Customer reviews</h2>
      <div class="score"><strong>${avg.toFixed(1)}</strong><div>${stars(avg)}<span class="muted">${reviews.length} review${reviews.length === 1 ? "" : "s"}</span></div></div></div>
    <ul class="reviews">${reviews.slice(0, 12).map((r) => `<li>
      <div class="who">${r.photo ? `<img src="${esc(img(r.photo, 160))}" alt="" width="44" height="44" loading="lazy">` : `<span class="initial" aria-hidden="true">${esc([...String(r.name || "?")][0])}</span>`}
        <div><h3>${esc(r.name)}</h3>${stars(starCount(r))}</div></div>
      <p>${esc(r.text)}</p></li>`).join("")}</ul>
  </div>`;
}
