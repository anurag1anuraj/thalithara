import { getAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, writeBatch } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { ADMIN_UID, DEFAULT_SETTINGS } from "./config.js";
import { app, db, $, $$, esc, inr, cover, img } from "./util.js";
import { uploadImage } from "./cloudinary.js";
import { seedSamples } from "./seed.js";

const auth = getAuth(app);
let reviews = [], products = [], categories = [], enquiries = [], settings = { ...DEFAULT_SETTINGS };
let picked = new Set(), stops = [], filled = false, catEdit = "";

/* ---------- sign in ---------- */
const ERRORS = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/operation-not-allowed": "Turn on Email/Password sign-in in Firebase Console > Authentication.",
  "auth/network-request-failed": "No connection. Check your internet.",
};
const note = (t) => ($("#loginNote").textContent = t);
const fail = (e) => note(ERRORS[e.code] || e.message);
$("#loginForm").onsubmit = (e) => { e.preventDefault(); note(""); signInWithEmailAndPassword(auth, $("#email").value.trim(), $("#password").value).catch(fail); };
$("#forgot").onclick = () => {
  const email = $("#email").value.trim();
  if (!email) return note("Type your email first.");
  sendPasswordResetEmail(auth, email).then(() => note("If that account exists, a reset email is on its way.")).catch(fail);
};
$("#signout").onclick = () => signOut(auth);

onAuthStateChanged(auth, (user) => {
  stops.forEach((s) => s()); stops = []; filled = false;
  if (user && user.uid !== ADMIN_UID) { note(`${user.email} is not the admin account.`); signOut(auth); return; }
  $("#checking").hidden = true; $("#login").hidden = !!user; $("#panel").hidden = !user;
  if (!user) { if ($("#editor").open) $("#editor").close(); return; }
  note(""); $("#password").value = ""; $("#who").textContent = user.email;
  const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
  const error = (e) => {
    $("#dbError").hidden = false;
    $("#dbError").textContent = e.code === "permission-denied" ? "Permission denied. Publish the firestore.rules file in the Firebase Console." : "Firestore error: " + e.message;
  };
  stops = [
    onSnapshot(collection(db, "products"), (s) => { products = list(s); render(); }, error),
    onSnapshot(collection(db, "categories"), (s) => { categories = list(s).sort((a, b) => (a.order || 0) - (b.order || 0)); render(); }, error),
    onSnapshot(query(collection(db, "enquiries"), orderBy("createdAt", "desc"), limit(300)), (s) => { enquiries = list(s); render(); }, error),
    onSnapshot(collection(db, "reviews"), (s) => { reviews = list(s).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)); render(); }, error),
    onSnapshot(doc(db, "settings", "store"), (s) => {
      settings = { ...DEFAULT_SETTINGS, ...s.data() };
      if (!filled) { filled = true; for (const k in DEFAULT_SETTINGS) $("#settingsForm").elements[k].value = settings[k]; }
      render();
    }, error),
  ];
  route();
});

/* ---------- helpers ---------- */
let timer;
function toast(text, bad) {
  const t = $("#toast"); t.textContent = text; t.hidden = false; t.classList.toggle("bad", !!bad);
  clearTimeout(timer); timer = setTimeout(() => (t.hidden = true), 5000);
}
async function run(work, ok) {
  try { await work(); if (ok) toast(ok); return true; }
  catch (e) { toast(e.code === "permission-denied" ? "Permission denied. Publish firestore.rules in the Firebase Console." : e.message, true); return false; }
}
const catName = (id) => categories.find((c) => c.id === id)?.name || "—";
const when = (e) => e.createdAt?.toDate?.().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) || "";
function csv(name, rows) {
  const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const options = (el, first) => {
  const value = el.value;
  el.innerHTML = `<option value="">${first}</option>` + categories.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  el.value = value;
};

/* ---------- views ---------- */
function route() {
  const view = ["dashboard", "products", "categories", "enquiries", "reviews", "settings"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "dashboard";
  $$("[data-view]").forEach((v) => (v.hidden = v.dataset.view !== view));
  $$("aside nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + view));
  $("aside").classList.remove("open");
}
addEventListener("hashchange", route);
$(".a-burger").onclick = () => $("aside").classList.toggle("open");

function render() {
  const fresh = enquiries.filter((e) => e.status === "new").length;
  $("#nProducts").textContent = products.length; $("#nCategories").textContent = categories.length;
  $("#nNew").textContent = fresh; $("#nNew").hidden = !fresh;
  renderDashboard(fresh); renderProducts(); renderCategories(); renderEnquiries(); renderReviews();
}

function renderDashboard(fresh) {
  const tracked = products.filter((p) => p.stock != null);
  const out = tracked.filter((p) => p.stock === 0), low = tracked.filter((p) => p.stock > 0 && p.stock <= 3);
  const week = Date.now() / 1000 - 7 * 86400;
  const stats = [
    ["Total products", products.length], ["Visible on website", products.filter((p) => p.active).length],
    ["Hidden", products.filter((p) => !p.active).length], ["Categories", categories.length],
    ["Out of stock", out.length], ["Low stock (1 to 3)", low.length],
    ["Units in stock", tracked.reduce((n, p) => n + p.stock, 0)], ["Stock value", inr(tracked.reduce((n, p) => n + p.stock * p.price, 0))],
    ["New enquiries", fresh], ["Enquiries, last 7 days", enquiries.filter((e) => (e.createdAt?.seconds || 0) > week).length],
    ["Delivered sales", inr(enquiries.filter((e) => e.status === "delivered").reduce((n, e) => n + e.total, 0))],
    ["Featured products", products.filter((p) => p.featured).length],
  ];
  $("#stats").innerHTML = stats.map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`).join("");
  const missing = [!settings.cloudName && "Cloudinary cloud name", !settings.whatsappNumber && "WhatsApp number"].filter(Boolean);
  $("#setup").hidden = !filled || !missing.length;
  $("#setup").innerHTML = `Add your ${missing.join(" and ")} in <a href="#settings"><u>Settings</u></a>.`;
  $("#empty").hidden = products.length > 0;
  $("#byCat").innerHTML = categories.map((c) => {
    const n = products.filter((p) => p.categoryId === c.id).length;
    return `<div class="a-bar"><span>${esc(c.name)}</span><i><em style="width:${(n / (products.length || 1)) * 100}%"></em></i><b>${n}</b></div>`;
  }).join("") || "<p>No categories yet.</p>";
  $("#lowList").innerHTML = [...out, ...low].slice(0, 6).map((p) => `<div class="a-line"><img src="${esc(img(cover(p), 100))}" alt=""><span>${esc(p.name)}</span><b>${p.stock} left</b></div>`).join("") || "<p>Nothing is running low.</p>";
  const counts = new Map(); enquiries.forEach((e) => counts.set(e.productName, (counts.get(e.productName) || 0) + 1));
  $("#topList").innerHTML = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, c]) => `<div class="a-line"><span>${esc(n)}</span><b>${c}</b></div>`).join("") || "<p>No enquiries yet.</p>";
}

/* ---------- products ---------- */
const SORTS = {
  newest: (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0),
  name: (a, b) => a.name.localeCompare(b.name),
  low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price,
  stock: (a, b) => (a.stock ?? 1e9) - (b.stock ?? 1e9),
};
function visible() {
  const q = $("#search").value.trim().toLowerCase(), cat = $("#fCat").value, status = $("#fStatus").value;
  return products.filter((p) => `${p.name} ${p.nameMl || ""}`.toLowerCase().includes(q) && (!cat || p.categoryId === cat) &&
    (!status || { active: p.active, hidden: !p.active, out: p.stock === 0, featured: p.featured }[status])).sort(SORTS[$("#fSort").value]);
}
function renderProducts() {
  options($("#fCat"), "All categories");
  const list = visible();
  picked = new Set([...picked].filter((id) => list.some((p) => p.id === id))); // bulk actions: only what is on screen
  $("#shownCount").textContent = `${list.length} of ${products.length}`;
  $("#bulk").hidden = !picked.size; $("#nPicked").textContent = `${picked.size} selected`;
  $("#pickAll").checked = list.length > 0 && picked.size === list.length;
  $("#noRows").textContent = list.length ? "" : products.length ? "No products match these filters." : "No products yet. Use Add product.";
  $("#noRows").hidden = list.length > 0;
  $("#rows").innerHTML = list.map((p) => `<tr data-id="${p.id}">
    <td><input type="checkbox" data-act="pick" aria-label="Select ${esc(p.name)}" ${picked.has(p.id) ? "checked" : ""}></td>
    <td><div class="a-prod"><img src="${esc(img(cover(p), 100))}" alt=""><span>${esc(p.name)}<small>${esc(p.nameMl)}</small></span></div></td>
    <td>${esc(catName(p.categoryId))}</td><td>${inr(p.price)}</td>
    <td>${p.stock == null ? "Not tracked" : p.stock === 0 ? '<em class="a-err">Out</em>' : p.stock}</td>
    <td><input type="checkbox" role="switch" class="a-switch" data-act="active" aria-label="Show ${esc(p.name)}" ${p.active ? "checked" : ""}></td>
    <td><button class="a-star" data-act="featured" aria-label="Feature ${esc(p.name)}" aria-pressed="${!!p.featured}">${p.featured ? "★" : "☆"}</button></td>
    <td class="a-acts"><button data-act="edit">Edit</button><button data-act="copy">Copy</button><button class="danger" data-act="delete">Delete</button></td></tr>`).join("");
}
$("#search").oninput = renderProducts;
["#fCat", "#fStatus", "#fSort"].forEach((s) => ($(s).onchange = renderProducts));
$("#pickAll").onchange = (e) => { picked = new Set(e.target.checked ? visible().map((p) => p.id) : []); renderProducts(); };
$("#rows").onclick = (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (!act) return;
  const id = e.target.closest("tr").dataset.id, p = products.find((x) => x.id === id), ref = doc(db, "products", id);
  if (act === "pick") { e.target.checked ? picked.add(id) : picked.delete(id); renderProducts(); }
  if (act === "active" || act === "featured") run(() => updateDoc(ref, { [act]: !p[act], updatedAt: serverTimestamp() }));
  if (act === "edit") openEditor(p);
  if (act === "copy") { const { id: _, ...data } = p; run(() => addDoc(collection(db, "products"), { ...data, name: p.name + " (copy)", active: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }), "Copy added as hidden"); }
  if (act === "delete" && confirm(`Delete "${p.name}"? This cannot be undone.`)) run(() => deleteDoc(ref), "Product deleted");
};
$("#bulk").onclick = (e) => {
  const kind = e.target.dataset.bulk;
  if (!kind || (kind === "delete" && !confirm(`Delete ${picked.size} products?`))) return;
  const data = { show: { active: true }, hide: { active: false }, feature: { featured: true }, unfeature: { featured: false } }[kind];
  run(async () => {
    const batch = writeBatch(db);
    picked.forEach((id) => (data ? batch.update(doc(db, "products", id), { ...data, updatedAt: serverTimestamp() }) : batch.delete(doc(db, "products", id))));
    await batch.commit(); picked.clear(); renderProducts();
  }, "Done");
};
$("#csvProducts").onclick = () => csv("thalithara-products.csv", [["Name", "Malayalam", "Category", "Price", "Stock", "Visible", "Featured"],
  ...visible().map((p) => [p.name, p.nameMl, catName(p.categoryId), p.price, p.stock ?? "", p.active ? "yes" : "no", p.featured ? "yes" : "no"])]);

/* ---------- product editor ---------- */
const editor = $("#editor"), form = $("#pForm"), field = (n) => form.elements.namedItem(n);
let editId = null, images = [], dirty = false, uploading = false, session = 0, uploadError = "";

function openEditor(p = {}) {
  session++; uploadError = ""; editId = p.id || null; images = [...(p.images || [])]; dirty = uploading = false;
  form.reset(); options(field("categoryId"), "No category");
  ["name", "nameMl", "categoryId", "short", "desc", "price", "stock"].forEach((k) => (field(k).value = p[k] ?? ""));
  field("active").checked = p.active ?? true; field("featured").checked = !!p.featured;
  $("#specs").innerHTML = ""; (p.specs || []).forEach(addSpec);
  $("#edTitle").textContent = editId ? "Edit product" : "Add product"; $("#edError").textContent = "";
  setUploading(""); drawImages(); editor.showModal();
}
const closeEditor = () => { if ((!dirty && !uploading) || confirm("Discard your changes?")) { session++; editor.close(); } };
editor.addEventListener("cancel", (e) => { e.preventDefault(); closeEditor(); });
$$("[data-close]", editor).forEach((b) => (b.onclick = closeEditor));
form.addEventListener("input", () => (dirty = true));

function addSpec(s = {}) {
  const row = document.createElement("div"); row.className = "a-spec";
  row.innerHTML = `<input placeholder="e.g. Height" aria-label="Specification name" value="${esc(s.k)}"><input placeholder="e.g. 2 feet" aria-label="Specification value" value="${esc(s.v)}"><button type="button" aria-label="Remove row">×</button>`;
  row.lastChild.onclick = () => { row.remove(); dirty = true; };
  $("#specs").append(row);
}
$("#addSpec").onclick = () => addSpec();

function drawImages() {
  $("#images").innerHTML = images.map((m, i) => `<figure><img src="${esc(img(m.url, 200))}" alt="Image ${i + 1}"><figcaption>${i ? `<button type="button" data-cover="${i}">Make cover</button>` : "<b>Cover</b>"}<button type="button" class="danger" data-remove="${i}">Remove</button></figcaption></figure>`).join("");
}
$("#images").onclick = (e) => {
  const { cover: c, remove: r } = e.target.dataset;
  if (c) images.unshift(...images.splice(Number(c), 1));
  if (r) images.splice(Number(r), 1);
  if (c || r) { dirty = true; drawImages(); }
};
function setUploading(text) {
  uploading = !!text; $("#files").disabled = $("#edSave").disabled = uploading;
  $("#dropText").textContent = text || "Drop images here, or click to choose (JPG, PNG, WebP)";
}
async function addFiles(files) {
  $("#edError").textContent = uploadError = "";
  if (!settings.cloudName) return ($("#edError").textContent = uploadError = "Add your Cloudinary cloud name in Settings first.");
  const mine = session;
  for (const [i, file] of files.entries()) {
    try {
      const image = await uploadImage(file, settings.cloudName, (pc) => mine === session && setUploading(`Uploading ${i + 1} of ${files.length}: ${pc}%`));
      if (mine !== session) return; // editor was closed
      images.push(image); dirty = true; drawImages();
    } catch (e) { if (mine === session) $("#edError").textContent = uploadError = e.message; }
  }
  if (mine === session) setUploading("");
}
$("#files").onchange = (e) => { const files = [...e.target.files]; e.target.value = ""; addFiles(files); };
$("#drop").ondragover = (e) => e.preventDefault();
$("#drop").ondrop = (e) => { e.preventDefault(); if (!uploading) addFiles([...e.dataTransfer.files]); };

form.onsubmit = async (e) => {
  e.preventDefault();
  if (uploading) return;
  const text = (k) => field(k).value.trim(), error = (t) => ($("#edError").textContent = t);
  const price = Number(text("price")), stock = text("stock") === "" ? null : Number(text("stock"));
  if (!text("name")) return error("Enter a product name.");
  if (!Number.isInteger(price) || price <= 0) return error("Price must be a whole number of rupees above 0.");
  if (stock !== null && (!Number.isInteger(stock) || stock < 0)) return error("Stock must be 0 or more, or left empty.");
  if (!images.length) return error(`Add at least one image. ${uploadError || (settings.cloudName ? "Choose a file in the Images box and wait for its preview." : "First save your Cloudinary cloud name in Settings.")}`);
  const data = {
    name: text("name"), nameMl: text("nameMl"), categoryId: text("categoryId"), price, stock, short: text("short"), desc: text("desc"),
    specs: $$(".a-spec").map((r) => ({ k: r.children[0].value.trim(), v: r.children[1].value.trim() })).filter((s) => s.k && s.v),
    images, featured: field("featured").checked, active: field("active").checked, updatedAt: serverTimestamp(),
  };
  $("#edSave").disabled = true;
  const ok = await run(() => editId ? updateDoc(doc(db, "products", editId), data) : addDoc(collection(db, "products"), { ...data, createdAt: serverTimestamp() }), "Product saved");
  $("#edSave").disabled = false;
  if (ok) { session++; editor.close(); }
};
$$("[data-new]").forEach((b) => (b.onclick = () => openEditor()));
$$("[data-seed]").forEach((b) => (b.onclick = () => run(seedSamples, "Sample data ready")));

/* ---------- categories ---------- */
function resetCat() { catEdit = ""; $("#catForm").reset(); $("#catSave").textContent = "Add category"; $("#catCancel").hidden = true; }
function renderCategories() {
  $("#catRows").innerHTML = categories.map((c) => `<tr data-id="${c.id}"><td>${esc(c.name)}</td><td>${esc(c.note)}</td><td>${products.filter((p) => p.categoryId === c.id).length}</td>
    <td class="a-acts"><button data-act="edit">Edit</button><button class="danger" data-act="delete">Delete</button></td></tr>`).join("") || '<tr><td colspan="4">No categories yet.</td></tr>';
}
$("#catCancel").onclick = resetCat;
$("#catRows").onclick = (e) => {
  const act = e.target.dataset.act;
  if (!act) return;
  const id = e.target.closest("tr").dataset.id, c = categories.find((x) => x.id === id);
  if (act === "edit") { catEdit = id; $("#catName").value = c.name; $("#catNote").value = c.note || ""; $("#catSave").textContent = "Save changes"; $("#catCancel").hidden = false; return; }
  const n = products.filter((p) => p.categoryId === id).length;
  if (n) return alert(`${n} products use this category. Move them first.`);
  if (confirm(`Delete "${c.name}"?`)) run(() => deleteDoc(doc(db, "categories", id)), "Category deleted");
};
$("#catForm").onsubmit = async (e) => {
  e.preventDefault();
  const data = { name: $("#catName").value.trim(), note: $("#catNote").value.trim() };
  if (!data.name) return;
  const ok = await run(() => catEdit ? updateDoc(doc(db, "categories", catEdit), data)
    : addDoc(collection(db, "categories"), { ...data, order: Math.max(0, ...categories.map((c) => c.order || 0)) + 1 }), "Category saved");
  if (ok) resetCat();
};

/* ---------- enquiries and settings ---------- */
const STATUS = ["new", "confirmed", "delivered", "cancelled"];
const enquiryList = () => enquiries.filter((e) => !$("#eStatus").value || e.status === $("#eStatus").value);
function renderEnquiries() {
  const list = enquiryList();
  $("#noEnq").hidden = list.length > 0;
  $("#eRows").innerHTML = list.map((e) => `<tr data-id="${e.id}"><td>${when(e)}</td><td>${esc(e.productName)}</td><td>${Number(e.quantity)}</td><td>${inr(e.total)}</td>
    <td><select aria-label="Change status">${STATUS.map((s) => `<option ${s === e.status ? "selected" : ""}>${s}</option>`).join("")}</select></td>
    <td class="a-acts"><button class="danger">Delete</button></td></tr>`).join("");
}
$("#eStatus").onchange = renderEnquiries;
$("#eRows").onchange = (e) => run(() => updateDoc(doc(db, "enquiries", e.target.closest("tr").dataset.id), { status: e.target.value }), "Status updated");
$("#eRows").onclick = (e) => { if (e.target.matches("button") && confirm("Delete this enquiry?")) run(() => deleteDoc(doc(db, "enquiries", e.target.closest("tr").dataset.id)), "Deleted"); };
$("#csvEnquiries").onclick = () => csv("thalithara-enquiries.csv", [["Date", "Product", "Price", "Quantity", "Total", "Status"], ...enquiryList().map((e) => [when(e), e.productName, e.price, e.quantity, e.total, e.status])]);

$("#settingsForm").onsubmit = (e) => {
  e.preventDefault();
  const data = Object.fromEntries(Object.keys(DEFAULT_SETTINGS).map((k) => [k, e.target.elements[k].value.trim()]));
  data.whatsappNumber = data.whatsappNumber.replace(/\D/g, "");
  run(() => setDoc(doc(db, "settings", "store"), data), "Settings saved");
};

/* ---------- reviews ---------- */
let revEdit = "", revPhoto = "";
function showPhoto(url) {
  revPhoto = url;
  $("#revPreview").hidden = $("#revNoPhoto").hidden = !url;
  if (url) $("#revPreview").src = img(url, 160); else $("#revFile").value = "";
}
function resetReview() {
  revEdit = ""; $("#revForm").reset(); showPhoto(""); $("#revUpload").textContent = "";
  $("#revTitle").textContent = $("#revSave").textContent = "Add review"; $("#revCancel").hidden = true;
}
function renderReviews() {
  $("#nReviews").textContent = reviews.length;
  $("#revRows").innerHTML = reviews.map((r) => `<tr data-id="${r.id}"><td><div class="a-prod">${r.photo ? `<img src="${esc(img(r.photo, 100))}" alt="">` : ""}<span>${esc(r.name)}</span></div></td>
    <td>${"★".repeat(r.stars)}</td><td>${esc(r.text)}</td><td class="a-acts"><button data-act="edit">Edit</button><button class="danger" data-act="delete">Delete</button></td></tr>`).join("") || '<tr><td colspan="4">No reviews yet.</td></tr>';
}
$("#revFile").onchange = async (e) => {
  const file = e.target.files[0], status = $("#revUpload");
  if (!file) return;
  if (!settings.cloudName) { e.target.value = ""; return (status.textContent = "Add your Cloudinary cloud name in Settings first."); }
  $("#revSave").disabled = true;
  try {
    const up = await uploadImage(file, settings.cloudName, (pc) => (status.textContent = `Uploading: ${pc}%`));
    showPhoto(up.url); status.textContent = "Photo uploaded";
  } catch (err) { status.textContent = err.message; e.target.value = ""; }
  $("#revSave").disabled = false;
};
$("#revNoPhoto").onclick = () => { showPhoto(""); $("#revUpload").textContent = ""; };
$("#revCancel").onclick = resetReview;
$("#revRows").onclick = (e) => {
  const act = e.target.dataset.act;
  if (!act) return;
  const id = e.target.closest("tr").dataset.id, r = reviews.find((x) => x.id === id);
  if (act === "edit") {
    resetReview(); revEdit = id; showPhoto(r.photo || "");
    $("#revName").value = r.name; $("#revStars").value = r.stars; $("#revText").value = r.text;
    $("#revTitle").textContent = "Edit review"; $("#revSave").textContent = "Save changes"; $("#revCancel").hidden = false;
    $("#revForm").scrollIntoView();
  } else if (confirm(`Delete the review by "${r.name}"?`)) run(() => deleteDoc(doc(db, "reviews", id)), "Review deleted");
};
$("#revForm").onsubmit = async (e) => {
  e.preventDefault();
  const data = { name: $("#revName").value.trim(), text: $("#revText").value.trim(), stars: Number($("#revStars").value), photo: revPhoto };
  if (!data.name || !data.text) return toast("Enter the name and the review.", true);
  $("#revSave").disabled = true;
  const ok = await run(() => revEdit ? updateDoc(doc(db, "reviews", revEdit), data) : addDoc(collection(db, "reviews"), { ...data, createdAt: serverTimestamp() }), "Review saved");
  $("#revSave").disabled = false;
  if (ok) resetReview();
};
