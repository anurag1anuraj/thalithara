import { doc, getDoc, serverTimestamp, writeBatch } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { db } from "./util.js";

const CATS = [["nettipattam", "Nettipattam", "Golden elephant headdresses"], ["ceremonial", "Fans and umbrellas", "Anavattam, Aalavattam and more"],
  ["elephant", "Elephant decor", "Festival elephants for the wall"], ["brass", "Lamps", "Nilavilakku for prayer and welcome"]];
const P = [
  ["nettipattam", "nettipattam", "Traditional Nettipattam", "നെട്ടിപ്പട്ടം", 1500, "Rows of golden domes on deep red, edged with coloured tassels."],
  ["mini-nettipattam", "nettipattam", "Green Nettipattam, small", "നെട്ടിപ്പട്ടം", 850, "A smaller headdress on temple green."],
  ["anavattam", "ceremonial", "Anavattam", "ആനവട്ടം", 1200, "A round ceremonial piece with concentric gold work and a red fringe."],
  ["aalavattam", "ceremonial", "Aalavattam", "ആലവട്ടം", 1400, "A peacock-feather style fan around a golden centre."],
  ["muthukkuda", "ceremonial", "Muthukkuda", "മുത്തുക്കുട", 1800, "A festival umbrella in red and maroon."],
  ["venchamaram", "ceremonial", "Venchamaram pair", "വെഞ്ചാമരം", 950, "Two white ceremonial whisks on golden handles."],
  ["elephant", "elephant", "Festival Elephant wall decor", "ഗജവീരൻ", 2400, "An elephant face with its own golden Nettipattam."],
  ["nilavilakku", "brass", "Brass Nilavilakku", "നിലവിളക്ക്", 2200, "The traditional standing lamp of Kerala homes."],
];

/** Adds sample items as HIDDEN products; anything that already exists is left alone. */
export async function seedSamples() {
  const batch = writeBatch(db);
  let added = 0;
  for (const [i, [id, name, note]] of CATS.entries()) {
    const ref = doc(db, "categories", id);
    if (!(await getDoc(ref)).exists()) batch.set(ref, { name, note, order: i + 1 });
  }
  for (const [id, categoryId, name, nameMl, price, short] of P) {
    const ref = doc(db, "products", "sample-" + id);
    if ((await getDoc(ref)).exists()) continue;
    batch.set(ref, {
      name, nameMl, categoryId, price, short, desc: short, stock: null, featured: ["nettipattam", "anavattam", "elephant", "nilavilakku"].includes(id),
      active: false, specs: [], images: [1, 2, 3].map((n) => ({ url: `images/${id}-${n}.jpg`, publicId: "" })),
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    added++;
  }
  await batch.commit();
  return added;
}
