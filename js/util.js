import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig } from "./config.js";

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
/** Database text HTML-il idunnathinu munpu escape cheyyuka. */
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
export const cover = (p) => p?.images?.[0]?.url || "images/nettipattam-3.jpg";
export const img = (url, width = 900) =>
  url?.includes("res.cloudinary.com") ? url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`) : url;
export const waUrl = (number, text) => `https://wa.me/${(number || "").replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
