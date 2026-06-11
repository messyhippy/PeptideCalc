# PeptideCalc

A tiny, offline-first **PWA** (Progressive Web App) that calculates how much bacteriostatic (BAC)
water to add to a peptide vial so a chosen **dose** lands in a chosen **syringe pull volume** —
and lets you save, recall, and edit setups per peptide and per person.

No accounts, no internet needed after install, all data stays on your phone.

---

## The math

Given:
- **Vial amount** `V` — mg of peptide in the vial
- **Dose** `D` — peptide per injection (entered in mcg or mg)
- **Desired pull** `P` — mL you want to draw into the syringe per dose

It computes:

```
water to add (mL) = V × P / D      (D converted to mg)
```

because the concentration you need is `D / P` mg/mL, and `water = V / concentration`.

**Example:** 5 mg vial, 250 mcg dose, 0.25 mL pull
→ concentration = 1 mg/mL → **add 5 mL water** → 20 doses/vial, 25 units on a U-100 syringe.

It also shows concentration (mg/mL), doses per vial, and the pull in insulin-syringe **units**
(U-100: 1 mL = 100 units), and warns if the required water exceeds a typical 3 mL vial.

> ⚠️ Personal tool — double-check every calculation yourself. Not medical advice.

---

## Files

| File | Purpose |
|------|---------|
| `index.html` | Markup for the Calculator and Saved views |
| `app.css` | Mobile-first styling |
| `app.js` | Calculation, local storage, search, export/import, PWA registration |
| `manifest.webmanifest` | Makes it installable |
| `sw.js` | Service worker — offline app shell cache |
| `icons/` | Home-screen icons (192, 512, maskable) |

Pure static files — no build step, no dependencies.

---

## Run it locally (to test on a computer)

A service worker needs `https://` **or** `localhost`, so open it through a local server, not by
double-clicking the file:

```powershell
# from the project folder
python -m http.server 8000
# then open http://localhost:8000
```

(or `npx serve` if you have Node.)

---

## Put it on your Android phone

The calculator + saving work from any host, but to **install it to the home screen and run
offline**, the files must be served over HTTPS. Deploy the folder to any free static host:

- **Vercel** — `npx vercel` in this folder, or drag-drop at vercel.com.
- **Netlify** — drag the folder onto app.netlify.com/drop.
- **GitHub Pages** — push to a repo, enable Pages on the branch.

Then on the phone:

1. Open the deployed URL in **Chrome**.
2. Tap the **⋮ menu → "Install app"** (or "Add to Home Screen").
3. Launch it from your home screen — it runs fullscreen and works with no internet.

---

## Backups

Your saved records live in the browser's local storage on that device. To move them or guard
against a cleared cache:

- **Saved tab → Export backup** writes `peptidecalc-backup-YYYY-MM-DD.json`.
- **Saved tab → Import backup** merges a backup file back in (matching records by id).
