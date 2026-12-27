import { CLOUDINARY_PRESET } from "./config.js";

/** Unsigned upload straight from the browser. Resolves to { url, publicId }. */
export function uploadImage(file, cloudName, onProgress) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error(`${file.name}: use a JPG, PNG or WebP image`));
    if (file.size > 10 * 1024 * 1024) return reject(new Error(`${file.name}: larger than 10 MB`));
    const form = new FormData();
    form.append("file", file);
    form.append("upload_preset", CLOUDINARY_PRESET);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let r = {};
      try { r = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status === 200) resolve({ url: r.secure_url, publicId: r.public_id });
      else reject(new Error("Cloudinary: " + (r.error?.message || `upload failed (${xhr.status})`)));
    };
    xhr.onerror = () => reject(new Error("Upload failed. Check your internet connection."));
    xhr.send(form);
  });
}
