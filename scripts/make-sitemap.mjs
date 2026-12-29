// Writes sitemap.xml and robots.txt with the products now in Firestore. Runs before every firebase deploy.
import { writeFileSync } from "node:fs";
import { firebaseConfig } from "../js/config.js";

// Own domain undenkil ivide maattuka
const SITE = (process.env.SITE_URL || `https://${firebaseConfig.projectId}.web.app`).replace(/\/+$/, "");
const BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;
const out = (name) => new URL(`../${name}`, import.meta.url);
const xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

writeFileSync(out("robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

let ids = [];
try {
  const r = await fetch(`${BASE}:runQuery?key=${firebaseConfig.apiKey}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "products" }], where: { fieldFilter: { field: { fieldPath: "active" }, op: "EQUAL", value: { booleanValue: true } } } } }),
  });
  if (!r.ok) throw new Error(`Firestore ${r.status}`);
  ids = (await r.json()).filter((x) => x.document).map((x) => x.document.name.split("/").pop());
} catch (e) {
  console.warn("Products not read, sitemap has main pages only:", e.message);
}

const paths = ["/", "/shop.html", "/about.html", "/contact.html", ...ids.map((id) => `/product.html?id=${encodeURIComponent(id)}`)];
writeFileSync(out("sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `<url><loc>${xml(SITE + p)}</loc></url>`).join("\n")}
</urlset>
`);
console.log(`sitemap.xml: ${paths.length} URLs`);
