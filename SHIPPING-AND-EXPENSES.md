# Finance Tracker — Pre-Ship Expenses & Store Launch Playbook

App Name: **Finance Tracker**  
Bundle / Application ID: `com.jadeabejero.financetracker`  
Canonical Web / Privacy URL: `https://jadeabejero.github.io/finance-tracker/privacy.html`

---

## 1. Pre-Ship Expense Breakdown

> **Currency note:** PHP figures below are **estimates** calculated at ~₱58 / USD. Actual card charges depend on your bank's FX rate and foreign-transaction fees on the day of enrollment.

| Expense Item | USD Cost | Approx. PHP (~₱58/USD, est.) | Frequency | Required to Ship? | Notes |
|---|---:|---:|---|---|---|
| **Apple Developer Program** | **$99.00** | ~₱5,742 | Annual | **Mandatory** (iOS App Store + TestFlight) | Required to sign iOS binaries, distribute via TestFlight, and publish on the Apple App Store. |
| **Google Play Console Developer Account** | **$25.00** | ~₱1,450 | One-time | **Mandatory** (Google Play Store) | Lifetime registration fee to publish Android apps on Google Play. |
| **Backend / Database / Auth Server** | **$0.00** | ₱0 | Monthly | N/A | Local-first AES-256-GCM encrypted vault on device + optional user-owned GitHub sync (`api.github.com`). |
| **Privacy Policy & Web/PWA Hosting** | **$0.00** | ₱0 | Monthly | Included | Hosted free on GitHub Pages at `https://jadeabejero.github.io/finance-tracker/`. *(Optional custom domain: ~$10–$15/yr, ~₱580–₱870/yr est.)* |
| **CI/CD Build Runners (Android + iOS without a Mac)** | **$0.00** | ₱0 | Monthly | Included | GitHub Actions gives **unlimited** standard Linux/macOS minutes for **public** repos. *(Private repo free tier: 2,000 Linux mins/mo or 200 macOS mins/mo; Codemagic offers 500 free macOS M2 mins/mo.)* |
| **App Icon, Splash Screen & Store Assets** | **$0.00** | ₱0 | One-time | Included | Generated locally inside this repository. |
| **Minimum Mandatory Cash Out (Both Stores)** | **$124.00** | **~₱7,192** | Upfront | **Required** | **$99 Apple + $25 Google** before both store submissions. |

### Optional Ongoing / Later Costs
- **Apple Developer renewal:** `$99 USD/year` (~₱5,742/yr est.) to keep the iOS App Store listing and TestFlight active.
- **Custom domain (optional):** `~$12 USD/year` (`~$10–$15/yr`, ~₱696/yr est.) if you ever replace `jadeabejero.github.io`.
- **Apple Small Business Program (15% commission):** Applies **only** if you charge for the app or sell in-app purchases/subscriptions; **$0** for a free app.
- **Paid Mac cloud rental (optional):** `~$20–$30 USD/month` (~₱1,160–₱1,740/mo est.) — **not required** because GitHub Actions (`macos-latest`) or Codemagic builds and uploads the signed IPA for free.

---

## 2. CRITICAL "Ship Tomorrow" Timeline Reality Check

Be realistic about what can go live in 24 hours vs. mandatory store gates:

### What CAN Go Live TODAY / TOMORROW
- **Web / PWA (`$0`):** Immediate via GitHub Pages (`https://jadeabejero.github.io/finance-tracker/`).
- **Android Direct APK Sideload (`$0`):** Immediate from the `build-mobile.yml` GitHub Actions artifact (`app-debug.apk` or signed release APK).
- **Google Play Internal Testing (`$25`):** Immediate once your Google Play Console account is verified and you upload your signed `.aab`.
- **Apple TestFlight Internal Testing (`$99`):** Usually live within minutes to a few hours after uploading the signed `.ipa` via `build-mobile.yml` (up to 100 internal team testers, no Beta App Review required).

### Mandatory Store Lead Times (Cannot Be Rushed)
1. **Apple Developer Enrollment & App Store Review:**
   - **Enroll in Apple Developer ASAP** — identity verification can take **24–48 hours** before you can generate distribution certificates or upload builds.
   - Once submitted, **Apple App Store Review** typically takes **24–48 hours**.
2. **Google Play Store Personal Account Rule (Nov 2023+ Policy):**
   - If you register a **new Personal** Google Play Console account (created after Nov 13, 2023), Google **blocks Production access** until you run a **Closed Testing** track with **at least 12 testers opted in continuously for 14 consecutive days**, and then pass a Production Access questionnaire.
   - **Organization accounts** (with a free **D-U-N-S number** for a registered business entity) are exempt from the 12-tester / 14-day closed testing requirement.
   - Plan accordingly: launch **Internal/Closed Testing tomorrow**, recruit 12+ reliable testers immediately, and unlock Production after day 14.

---

## 3. Step-by-Step Launch Playbook

### Step 1: Publish Privacy Policy & Web App (Today — $0)
1. Replace `[YOUR_SUPPORT_EMAIL]` in `privacy.html` with your real support email address.
2. Push `main` to GitHub and enable **Settings → Pages → Deploy from a branch (`main` / `/ (root)`)**.
3. Verify `https://jadeabejero.github.io/finance-tracker/privacy.html` loads cleanly with HTTP 200.

### Step 2: Enroll in Store Accounts (Today — $124)
1. **Apple Developer Program (`$99/yr`):** Enroll at [developer.apple.com](https://developer.apple.com/programs/) using your Apple ID with Two-Factor Authentication enabled. Complete ID verification immediately.
2. **Google Play Console (`$25` one-time):** Register at [play.google.com/console](https://play.google.com/console) and complete identity verification (government ID + payment profile).

### Step 3: Configure Signing & GitHub Secrets (No Mac Needed)
1. Generate an Android upload keystore (`keytool -genkeypair ...`), base64-encode it, and add the Android secrets below to GitHub.
2. In Apple Developer Portal / App Store Connect:
   - Register App ID `com.jadeabejero.financetracker`.
   - Create an **App Store Connect API Key** (`App Manager` or `Admin` role) and download the `.p8` file.
   - Create an **Apple Distribution** certificate (can be generated via CSR on Windows/OpenSSL or Codemagic/GitHub helper) and export as `.p12`.
   - Create an **App Store** provisioning profile bound to `com.jadeabejero.financetracker`.
3. Add all secrets to **GitHub Repo → Settings → Secrets and variables → Actions** (see Section 5).
4. Trigger **Actions → Build Mobile Apps (Android & iOS) → Run workflow** to produce:
   - Signed Android `.aab` artifact (for Google Play).
   - Signed iOS `.ipa` artifact + automatic TestFlight upload.

### Step 4: Submit to Apple App Store & TestFlight
1. In **App Store Connect**, create app `Finance Tracker` with Bundle ID `com.jadeabejero.financetracker`.
2. Set **Privacy Policy URL** to `https://jadeabejero.github.io/finance-tracker/privacy.html`.
3. Complete **App Privacy** nutrition label: select **"No, we do not collect data from this app"**.
4. Upload screenshots, app description, support URL (`https://github.com/jadeabejero/finance-tracker/issues`), and paste the **App Store Review Notes** from Section 4.
5. Select your uploaded TestFlight build, answer Export Compliance, and click **Add for Review**.

### Step 5: Submit to Google Play Store
1. In **Google Play Console**, create app `Finance Tracker` (`com.jadeabejero.financetracker`).
2. Set **Privacy Policy** URL to `https://jadeabejero.github.io/finance-tracker/privacy.html`.
3. Complete **Data Safety**, **App Access** (all functionality available without login/account), **Ads** (`No, my app does not contain ads`), and **Content Rating** (IARC questionnaire).
4. Upload the signed `.aab` from GitHub Actions to **Internal Testing** first, verify install on a real Android device, then promote to **Closed Testing** (recruit 12+ testers for 14 days if on a personal account) and subsequently **Production**.

---

## 4. Exact Apple & Google Compliance Checklist

### Technical Baseline
- **App ID / Bundle ID:** `com.jadeabejero.financetracker`
- **Target Android SDK:** Android 16 (**API 36**) — satisfies Google Play's current target API requirements.
- **Minimum iOS Deployment Target:** **iOS 15+**

### Apple Encryption Export Compliance (`ITSAppUsesNonExemptEncryption`)
- **What the app actually uses:** Finance Tracker relies exclusively on standard, OS-provided WebKit `crypto.subtle` (**AES-256-GCM** with **PBKDF2-SHA256**, 1,000,000 iterations) to protect the user's own local financial data.
- **When `ITSAppUsesNonExemptEncryption = false` applies:** Under U.S. EAR / Apple export compliance exemptions, using **only** standard OS-provided encryption solely for local personal data confidentiality/authentication (or standard HTTPS/TLS transport) qualifies as exempt, allowing `ITSAppUsesNonExemptEncryption` to be set to `false` in `Info.plist` for streamlined TestFlight/App Store builds.
- **If using optional GitHub Sync (`data.json` ciphertext):** When answering the App Store Connect Export Compliance questionnaire, **answer honestly**. Because the optional GitHub Sync feature transmits AES-256-GCM encrypted ciphertext to `api.github.com`, Apple's questionnaire may classify it as standard encryption requiring **Self-Classification** (annual self-classification report / CCATS exemption for mass-market or standard encryption). Setting `ITSAppUsesNonExemptEncryption` only skips the per-build TestFlight prompt if your app qualifies as exempt; never misrepresent sync encryption in App Store Connect's compliance form.

### Apple App Store Review Notes (Copy-Paste Template)
```text
Hello App Review Team,

Finance Tracker is a 100% local-first personal finance app with zero account registration, zero developer backend servers, zero ads, and zero analytics.

How to test without any login or external tokens:
1. Launch the app. On first launch, create any local vault password (used only on-device to derive an AES-256-GCM encryption key via PBKDF2-SHA256). No account, email, or GitHub token is required.
2. Add sample transactions (Spent, Received, or wallet transfers), set budgets or savings goals, and inspect balances and history.
3. Open Settings / Appearance to test all 6 built-in themes.
4. Open More -> Backup and Export to test encrypted JSON, plain JSON, and CSV exports.
5. Open More -> Security & Sync -> Erase this device to test full local data deletion.

Optional network features (disabled unless user-triggered):
- GitHub Sync (More -> Security & Sync): Only activates if a user manually enters their own GitHub repository and Personal Access Token; sends only AES-256-GCM ciphertext to api.github.com.
- FX Rate Lookup: Only fetches public USD exchange rates from open.er-api.com with no user data attached.

Thank you!
```

### Google Play Data Safety Form — Exact Answers
- **Does your app collect or share any of the required user data types?** → **No** ("No data collected, no data shared").
- **Is all user data collected by your app encrypted in transit?** → *(N/A when no data is collected; if asked generally about optional user-configured network calls, HTTPS/TLS is used for `api.github.com` and `open.er-api.com`.)*
- **Do you provide a way for users to request that their data is deleted?** → Users store data strictly on-device and can erase everything anytime via **More → Security & Sync → Erase this device** or by uninstalling the app.
- **Note for reviewers / App Access declaration:** Declare **"All functionality is available without special access"** (no login credentials required; local vault password is created by the user on device).

---

## 5. Required GitHub Secrets for Automated Signed Builds

Add these under **GitHub Repository → Settings → Secrets and variables → Actions**:

### Android (Signed Release `.aab`)
| Secret Name | Value / How to Get It |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64 string of your release `.jks` / `.keystore` file (`base64 -w 0 release.keystore` or PowerShell `[Convert]::ToBase64String([IO.File]::ReadAllBytes("release.keystore"))`). |
| `ANDROID_KEYSTORE_PASSWORD` | Password for the keystore file. |
| `ANDROID_KEY_ALIAS` | Alias name of the signing key inside the keystore. |
| `ANDROID_KEY_PASSWORD` | Password for the key alias. |

> Without `ANDROID_KEYSTORE_BASE64`, `build-mobile.yml` still runs tests and produces the unsigned **Debug APK** artifact.

### iOS (Signed `.ipa` & TestFlight Upload)
| Secret Name | Value / How to Get It |
|---|---|
| `APP_STORE_CONNECT_API_KEY_ID` | Key ID from App Store Connect → Users and Access → Integrations → App Store Connect API. |
| `APP_STORE_CONNECT_ISSUER_ID` | Issuer ID (UUID) shown on the same App Store Connect API page. |
| `APP_STORE_CONNECT_PRIVATE_KEY` | Full PEM text contents of your downloaded `AuthKey_<KEY_ID>.p8` file. |
| `IOS_DIST_CERT_BASE64` | Base64-encoded Apple Distribution `.p12` certificate. |
| `IOS_DIST_CERT_PASSWORD` | Export password protecting the `.p12` file. |
| `IOS_PROVISIONING_PROFILE_BASE64` | Base64-encoded App Store distribution `.mobileprovision` file for `com.jadeabejero.financetracker`. |

> Without the iOS signing secrets, `build-mobile.yml` still runs tests and performs an unsigned `xcodebuild` iOS Simulator check cleanly on `macos-latest`.
