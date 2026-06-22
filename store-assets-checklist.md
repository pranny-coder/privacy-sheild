# Store Listing Assets & Submission Checklist

Use this checklist to prepare graphic and meta assets for the Chrome Web Store and Firefox Add-ons submissions.

## 1. Graphic Asset Specifications

### Icons
- [x] **128x128 PNG** (Required for Chrome Web Store, must be exact size)
- [x] **48x48 PNG** (Recommended, used in extension management pages)
- [x] **16x16 PNG** (Recommended, used as toolbar icon)

### Store Banners & Promotional Images
- [ ] **Screenshot 1: 1280x800 or 640x400** (Force-Directed Graph Panel)
- [ ] **Screenshot 2: 1280x800 or 640x400** (ML Risk Scorecard & Benchmarking)
- [ ] **Screenshot 3: 1280x800 or 640x400** (Cookie Intelligence & Exposure)
- [ ] **Marquee/Tile: 440x280 PNG** (Small promo tile for store discovery)
- [ ] **Promotional Banner: 920x680 PNG** (Large marquee banner)

---

## 2. Store Submission Checklist

### Metadata Fields
- [ ] **Name**: Privacy Shield
- [ ] **Short Description**: (from `store-short-description.txt` - Max 150 chars)
- [ ] **Detailed Description**: (from `store-description.md`)
- [ ] **Category**: Developer Tools or Productivity (Security/Privacy sub-category)
- [ ] **Language**: English (and other targets)

### Policy Disclosures (Developer Program Policies)
- [ ] **Single Purpose**: Certify that the extension only performs local browser privacy observation and blocking.
- [ ] **User Data Disclosures**: Check the following data options in developer console:
  - **No remote storage**: All user data resides on local device only.
  - **No personal data transmission**: Zero transmission of cookies, credentials, or web history.
- [ ] **Privacy Policy URL**: Link to published `privacy-policy.md` (e.g. hosted on extension website or GitHub).

### Code Validation (Prior to Upload)
- [ ] Ensure all packages (like `jspdf.umd.min.js`) are bundled locally. No remote script imports.
- [ ] Compress workspace into a standard `.zip` archive (ensure `.git/` and local scratch folders are excluded).
