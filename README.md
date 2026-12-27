# THALITHARA (HTML, CSS, JS + Firebase + Cloudinary)

## Run cheyyan
File double-click cheythu thurannal **work aavilla** (JS modules-nu server venam).
VS Code-il folder thurannu "Live Server" extension install cheythu `index.html` > "Open with Live Server".
Allengil ee folder-il: `python -m http.server 8000` → http://localhost:8000

Website: `index.html`  ·  Admin: `admin.html`

## Firebase Console (oru thavana)
1. Authentication > Sign-in method > Email/Password **Enable**.
2. Authentication > Users: admin UID ulla account-inte email + password aanu login.
3. Firestore Database > Create database (Production mode).
4. Firestore > Rules: `firestore.rules`-ile text paste cheythu **Publish**.

## Cloudinary
1. Upload preset `thalithara`, **Unsigned**; allowed formats `jpg,png,webp`.
2. **Cloud name** dashboard-il ninnu eduthu Admin > Settings-il save cheyyuka.

## Live aakkan
    npx firebase-tools login
    npx firebase-tools deploy
(Netlify polulla ethu static hosting-ilum ee folder upload cheyyam.)

## Sradhikkendavai
- Product delete cheythalum Cloudinary image delete aakilla.
- Enquiries = Buy Now click-ukal, confirmed order alla. Fake entries varam; venamengil Firebase App Check on cheyyuka.
