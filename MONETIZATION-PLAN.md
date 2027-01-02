# Finance Tracker — Monetization & Distribution Blueprint

**App:** Finance Tracker (`com.jadeabejero.financetracker`)  
**Stack:** Capacitor 9 (`@capacitor/core` 9.2.1) — iOS, Android, and Web PWA  
**Architecture:** 100% local-first AES-256-GCM vault (PBKDF2-SHA256, 1,000,000 rounds), zero developer servers, zero tracking  
**Privacy Policy:** `https://jadeabejero.github.io/finance-tracker/privacy.html`

> **Ground rules for this plan:** Indie personal-finance utilities without paid UA or bank-API aggregation typically convert **2%–5%** of downloads to paid plans. Store fees are **15%** under the Apple App Store Small Business Program (under $1M/yr) and Google Play's **15%** tier on the first $1M/yr of revenue. All projections below reflect realistic organic growth with $0 ad spend.

---

## 1. Freemium vs. Pro Feature Split (Store-Compliant)

### Design Principle
Give away a complete, genuinely useful daily ledger so users trust the app, form a daily logging habit, and leave 5-star reviews. Never paywall **accessibility** (`High Contrast` Senior AAA mode) or **data ownership** (basic CSV / plain JSON exports).

| Feature | Free Tier | Finance Tracker Pro | Rationale |
|---|---|---|---|
| **Transactions & Core Ledger** | Unlimited manual entries (Spent, Received, Transfers, Split/Money Owed, Pay & Bills) | Unlimited | Paywalling transaction count kills retention before habit forms. |
| **Wallets** | 2 customizable wallets (e.g., GoTyme & Cash) | Unlimited wallets + multi-currency rollups | 2 wallets covers everyday users; power users with 4+ accounts gladly upgrade. |
| **90-Day Balance Forecast** | Full 90-day balance projection & daily-spend simulator | Full 90-day forecast + custom scenario comparisons | Signature hook that drives organic installs and 5-star reviews. |
| **Themes** | **3 built-in themes:** `Classic Cobalt`, `Midnight Slate` (Dark), `High Contrast` (Large-text Senior AAA) | **All 6+ themes:** unlocks `Warm Linen`, `Rose Quartz`, `Sage Botanical` + future theme packs | Dark mode and AAA accessibility stay free; aesthetic themes monetize cleanly. |
| **Budgets & Insights** | Basic monthly category spending summary | Custom category budgets, overspend alerts & trend insights | High-intent planning features convert budget-conscious users. |
| **Savings Goals** | 1 active savings goal | Unlimited Savings Goals & milestone tracking | Lets free users test goals before hitting a natural upgrade trigger. |
| **Backups** | Plain JSON (`.json`) & Excel CSV (`.csv`) export/import | **Encrypted Backup Vaults** (`.enc.json`) | Users keep data portability free; password-protected portable vaults add Pro value. |
| **Cross-Device Sync** | Local-only on device | **Automated Multi-Device Cloud Sync** (streamlined setup + conflict-safe auto-sync) | Solves the #1 multi-device friction point while keeping server cost $0 via user-owned storage/iCloud/GitHub. |
| **Shareable Summaries** | — | **Monthly Wrapped / Recap Cards** (privacy-safe `%` & category visual cards) | Doubles as a viral organic sharing asset without exposing peso/dollar amounts. |

### Pricing & Localization (`Finance Tracker Pro`)

| Plan | Global (USD) | Philippines Localized (PHP) | Role in Paywall |
|---|---|---|---|
| **Monthly** | `$2.99 / mo` | `₱99 / mo` | Low-commitment entry option; makes Annual look clearly better value. |
| **Annual (Recommended)** | `$19.99 / yr` (`~$1.67/mo`, **44% off**) | `₱699 / yr` (`~₱58/mo`, **41% off**) | **Primary anchor.** Best LTV/churn balance for indie finance apps. |
| **Lifetime Unlock** | `$29.99 once` | `₱1,199 once` | Captures privacy purists who refuse subscriptions; accelerates early cash flow. |

> **Store-Compliance Rollout Rule:** Because the initial `v1.0.0` codebase already ships all 6 themes and encrypted backups open, **either** gate Pro features **before** public store launch **or** store a `firstInstalledVersion` flag locally so pre-paywall TestFlight/early adopters are grandfathered—never silently lock existing users out of data they already created, which violates user trust and triggers App Store rejections/1-star reviews.

---

## 2. Technical Integration Path (Capacitor 9 + RevenueCat)

### Package & Pricing
- **Plugin:** `@revenuecat/purchases-capacitor` (verify latest major version compatible with `@capacitor/core@^9.2.1`; `npx cap sync` updates both `ios/` via CocoaPods/SPM and `android/` via Gradle).
- **RevenueCat Cost:**
  - **$0 / month** up to **$2,500 / month** in Monthly Tracked Revenue (MTR) on the RevenueCat Free tier.
  - **1% of MTR** once monthly revenue exceeds **$2,500 / month** (e.g., at $3,500 MTR, the 1% fee applies to the excess or total per RevenueCat's active Free-tier plan terms—budget ~1% above $2,500/mo).

### StoreKit 2 (iOS) + Google Play Billing (Android) Checklist

1. **App Store Connect (iOS):**
   - Enroll in the **Apple Small Business Program** (15% commission instead of 30% for devs earning under $1M/yr).
   - Enable **In-App Purchase** capability on App ID `com.jadeabejero.financetracker` in Xcode / Apple Developer Portal.
   - Create one **Subscription Group** (`Finance Tracker Pro`) containing `pro_monthly` (`$2.99`) and `pro_annual` (`$19.99`), plus one **Non-Consumable** IAP `pro_lifetime` (`$29.99`).
   - Generate an **In-App Purchase Key (`.p8`)** in App Store Connect and upload it to RevenueCat (alongside App Store Connect API credentials for StoreKit 2 server verification).
   - Test locally using an `.storekit` configuration file in Xcode and Sandbox Apple IDs on TestFlight before submission.
2. **Google Play Console (Android):**
   - Enroll in Google Play's **15% service fee tier** (applies automatically to your first $1M/yr once enrolled in Play Console).
   - Create matching base plans / products (`pro_monthly`, `pro_annual`, `pro_lifetime`) under **Monetize → Products**.
   - Create a Google Cloud Service Account with **Financial Data** + **Order Management** permissions in Play Console and upload the JSON key to RevenueCat.
   - Ensure `com.android.vending.BILLING` permission is merged by `@revenuecat/purchases-capacitor` in `android/app/src/main/AndroidManifest.xml` (no manual billing library version conflict with API 36).
3. **RevenueCat & Offline-First Entitlement Logic:**
   - Configure one Entitlement (`pro`) mapped to all 3 products (`pro_monthly`, `pro_annual`, `pro_lifetime`) and one Default Offering.
   - Initialize `Purchases.configure({ apiKey })` per platform on app boot (`Capacitor.getPlatform()`), **with no user ID / anonymous RevenueCat App User ID** so zero PII or account login is ever created.
   - **Offline-first cache:** Because Finance Tracker works offline on planes/subways, cache `customerInfo.entitlements.active['pro']` locally (signed/stored alongside local preferences) with an offline grace window so paying users never lose Pro themes or budgets while offline.

### Apple Guideline 3.1.1 & 3.1.2 Compliance Rules (Mandatory)
- **No external payment links on iOS:** Never link to Stripe, Gumroad, GCash, PayMaya, PayPal, or an external web checkout inside the iOS binary. All digital Pro unlocks on iOS must go through StoreKit / RevenueCat.
- **Visible "Restore Purchases" button:** Place a clear **Restore Purchases** button directly on the paywall screen **and** in **More → Pro / Subscription** calling `Purchases.restorePurchases()`.
- **Clear subscription disclosures on the paywall (3.1.2):**
  - Display exact billed price and billing period (`$19.99/year`, `$2.99/month`).
  - State clearly that payment is charged to the Apple ID / Google Play account at confirmation and auto-renews unless canceled at least 24 hours before the end of the current period in device account settings.
  - Include clickable links to **Privacy Policy** (`https://jadeabejero.github.io/finance-tracker/privacy.html`) and **Terms of Use** (Apple's standard EULA URL or a hosted `terms.html` on GitHub Pages) directly on the paywall modal.
- **Review Testing:** Apple Reviewers must be able to trigger and test the paywall in Sandbox without creating an account. Mention the Sandbox IAP flow in App Store Review Notes.

---

## 3. App Store & Play Store ASO Kit

All character counts below are verified against App Store Connect and Google Play Console hard limits.

### Copy-Paste Metadata

| Field | Limit | Ready-to-Paste Copy | Exact Count |
|---|---|---|---|
| **App Name** | 30 chars | `Finance Tracker: Private Vault` | **30 / 30** |
| **iOS Subtitle** | 30 chars | `Offline Budget & Cash Forecast` | **30 / 30** |
| **iOS Keywords** | 100 chars | `expense,money,encrypted,privacy,savings,wallet,bills,ledger,debt,spending,senior,accessibility,php` | **98 / 100** |
| **Play Store Short Description** | 80 chars | `Offline AES-256 budget & expense tracker. Zero accounts, 90-day cash forecast.` | **78 / 80** |

> **ASO note:** App Store indexing already combines words from your **App Name** and **Subtitle** (`finance`, `tracker`, `private`, `vault`, `offline`, `budget`, `cash`, `forecast`), so none of those words are wasted inside the 100-character **iOS Keywords** field.

### Full Store Description (App Store & Google Play)

```text
Your money stays yours. No accounts. No bank logins. No trackers.

Finance Tracker is a fast, 100% offline-first personal finance vault built for people who want total clarity over their cash without handing financial data to cloud servers or ad networks.

WHY PEOPLE SWITCH TO FINANCE TRACKER
• Zero-Account Privacy: Start in seconds with a local vault password. Your data never touches developer servers and is encrypted on-device with AES-256-GCM (PBKDF2-SHA256, 1,000,000 rounds).
• 90-Day Balance Forecast: See your projected balance over the next 90 days before bills hit—know what is safe to spend until your next payday.
• 3-Second Expense Logging: Log spending, income, wallet transfers, and split expenses ("money owed") even with zero internet connection.
• 6 Thoughtful Themes (Including Senior AAA): Classic Cobalt, Midnight Slate (Dark Mode), Warm Linen, Rose Quartz, Sage Botanical, and High Contrast (large-text Senior AAA accessibility mode—always free).
• Multi-Currency & Flexible Wallets: Track PHP, USD, EUR, GBP, JPY, SGD, AUD, CAD and customize wallet names to match your real accounts and cash.
• Portable Backups & Optional Encrypted Sync: Export Excel-ready CSVs or JSON backups anytime. Sync encrypted ciphertext across your own devices with zero third-party snooping.

FREE FOREVER ESSENTIALS
• Unlimited manual transactions, bills & money-owed tracking
• 2 custom wallets & 90-day balance forecast
• Classic Cobalt, Midnight Slate (Dark), and High Contrast (Senior AAA) themes
• Plain JSON and Excel CSV exports

FINANCE TRACKER PRO (OPTIONAL UPGRADE)
• Unlimited wallets & savings goals
• All 6+ visual themes & future theme packs
• Encrypted backup vaults (.enc.json) & automated cross-device sync
• Custom monthly category budgets, insights & privacy-safe Monthly Recap cards

Support & Privacy Policy: https://jadeabejero.github.io/finance-tracker/privacy.html
```

### 6-Screenshot Storyboard (iOS 6.7"/6.9" & Android Phone)

Keep headlines to **4–6 bold words** at the top of each frame, over clean device mockups with fake/demo figures (never real personal balances).

| # | Headline Overlay | Screen Shown | Core Conversion Job |
|---|---|---|---|
| **1** | **Zero-Account Encrypted Money Vault** | **Home / Overview** (`Classic Cobalt` theme) showing "Safe to spend until payday" + clean wallet balances | Hook privacy-minded browsers in 2 seconds. |
| **2** | **See Your Balance 90 Days Ahead** | **Plan → 90-Day Forecast Chart** showing payday peaks, upcoming bills, and lowest-point warning | Differentiate immediately from generic expense-loggers. |
| **3** | **Log Expenses in 3 Seconds Offline** | **Add Transaction modal** (`Spent / Received / Transfer`) + quick split ("Someone will pay part back") | Prove speed and daily usability. |
| **4** | **6 Themes, Dark & Senior AAA** | **Split/fan collage** of `Midnight Slate`, `Warm Linen`, `Rose Quartz`, `Sage Botanical`, and `High Contrast` | Stand out visually in search results & attract accessibility/design buyers. |
| **5** | **Budgets, Bills & Savings Goals** | **Plan tab** with category budget meters, recurring bills, and a funded Savings Goal bar | Show full personal-finance depth beyond basic tracking. |
| **6** | **Shareable Monthly Recap & Backups** | **Monthly Wrapped card** (percentages only, zero amounts shown) + CSV / AES-256 `.enc.json` export badges | Highlight Pro value + total data ownership. |

---

## 4. 30-Day Launch & Organic Distribution Playbook ($0 Ad Spend)

Goal: Clear Google Play's mandatory **12-tester / 14-day Closed Testing** gate (for personal Play Console accounts per `SHIPPING-AND-EXPENSES.md`), gather first 20+ reviews, and establish repeatable organic search + social loops.

### Week 1: Closed Testing & Compliance Dry Run (Days 1–7)
- **Day 1–2:** Push StoreKit 2 + Google Play Billing sandbox builds via GitHub Actions (`build-mobile.yml`). Open **Apple TestFlight** (Public Link, up to 100 internal/external testers) and **Google Play Closed Testing**.
- **Day 3–5:** Recruit **15–20 Android testers** (aim above the 12-tester minimum in case 2–3 drop off) from `r/AndroidClosedTesting`, indie maker Discords, and friends/family in the Philippines. Send a 2-minute checklist: unlock vault, log 3 transactions, switch themes, test Restore Purchases in sandbox.
- **Day 6–7:** Fix UI edge cases on small Android screens, verify offline entitlement grace cache, and finalize all 6 store screenshots + `terms.html` on GitHub Pages.

### Week 2: Soft Launch & Developer/Privacy Communities (Days 8–14)
- **Day 8–10:** Submit iOS v1.0 + Pro IAP to **App Store Review** (takes ~24–48 hrs) while Android Closed Testing continues its 14-day clock.
- **Day 11–12:** Once iOS is live, post an authentic build-story on **Hacker News (`Show HN`)** and **`r/privacy` / `r/selfhosted` / `r/SideProject`**:
  - *Angle:* "I built a zero-server personal finance app using WebCrypto AES-256-GCM (1M PBKDF2 rounds) + Capacitor 9—here's why and what the architecture looks like."
  - Include `privacy.html` and transparent security specs (never astroturf; respond honestly to crypto/UX critiques).
- **Day 13–14:** Apply for **Google Play Production access** as soon as the 14-day closed testing counter clears. Answer the Play Console production questionnaire concisely.

### Week 3: Public Store Launch, Product Hunt & Local PH Push (Days 15–21)
- **Day 15–16:** Coordinate **both iOS and Android Production live** before posting on **Product Hunt** (launch 12:01 AM PST Tuesday/Wednesday). Lead with a 30-second silent screen recording of the 3-second expense flow + 90-day forecast + High Contrast toggle.
- **Day 17–19:** Post niche value threads in **`r/phinvest`**, **`r/DigitalMinimalism`**, and **`r/accessibility`** (highlighting the free **Senior AAA High Contrast** mode—never spammy, ask for genuine feedback on readability and PHP wallet workflow).
- **Day 20–21:** Prompt happy early testers (via an unintrusive, one-time in-app prompt *only after* 7 logged transactions and zero errors) to leave an honest App Store / Play Store rating.

### Week 4: Short-Form Video & ASO Iteration (Days 22–30)
- **Publish 6 short-form videos** (TikTok, Instagram Reels, YouTube Shorts—same 15–25s vertical video cross-posted):
  1. *"Why I stopped linking my bank account to budget apps"* (privacy hook + local vault unlock).
  2. *"Logging an expense in 3 seconds on an airplane"* (offline demo).
  3. *"The 90-day cash forecast that stops overdraft surprises"* (Pay & Bills → Forecast dip).
  4. *"6 aesthetic finance themes (including a real Senior AAA mode)"* (visual theme-switching montage).
  5. *"My Monthly Money Recap without showing anyone my actual balance"* (privacy-safe Monthly Wrapped share card).
  6. *"Tracking GoTyme + Cash in one encrypted offline app"* (PH-specific hook).
- **Day 28–30:** Check App Store Connect & Play Console search impression data. Swap low-performing keywords in the 100-char iOS keyword slot and A/B test Screenshot #1 headline on Google Play Store Listing Experiments.

---

## 5. Realistic Revenue Scenarios Table

### Transparent Model Assumptions
- **Pricing Mix per 100 Paid Users (Indie Benchmark):** `55%` Annual (`$19.99` / `₱699`), `25%` Monthly (`$2.99` / `₱99`), `20%` Lifetime (`$29.99` / `₱1,199`).
- **Blended Month-1 Gross Cash per New Paid User:**
  - **USD-only average:** `(0.55 × $19.99) + (0.25 × $2.99) + (0.20 × $29.99)` = **`$17.74`**
  - **Global/PH Blended (65% USD / 35% PH at ~₱58/USD):** `(0.65 × $17.74) + (0.35 × $11.19)` = **`$15.45`**
- **Platform Fees:** **15%** store fee (Apple Small Business Program + Google Play 15% tier). RevenueCat is **$0/mo** up to `$2,500/mo` MTR and **1%** on MTR above `$2,500/mo`.

| Scenario | Monthly Downloads | Free → Paid Conv. | New Paid Users / Mo | Gross Monthly Revenue (65/35 Blended) | Store Fee (15%) | RevenueCat Fee | **Net Cash to Developer / Mo** | USD-Only Net Reference |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Conservative** *(Slow ASO, minimal promo)* | 300 | 2.0% | 6 | $92.68 | -$13.90 | $0.00 | **$78.78 / mo** | $90.47 / mo |
| **Moderate** *(Steady ASO + weekly Reels/TikTok)* | 1,500 | 3.0% | 45 | $695.13 | -$104.27 | $0.00 | **$590.86 / mo** | $678.56 / mo |
| **Strong** *(Viral short-form / PH/HN feature + top-10 ASO)* | 5,000 | 4.5% | 225 | $3,475.66 | -$521.35 | -$9.76 | **$2,944.55 / mo** | $3,377.86 / mo |

### Reality Check: Renewal Math & Breakeven
- **Upfront Cost Breakeven (`$124` = `$99` Apple + `$25` Google):** Even in the **Conservative** scenario (`$78.78/mo` net), you recoup 100% of Year-1 store fees within **~2 months**. Annual Apple renewal (`$99/yr`, or `$8.25/mo`) is covered by just **1 annual Pro user every ~2 months**.
- **How Recurring Revenue Compounds (and Churns):** The table above shows **new-cohort cash collected each month**. In addition, monthly subscribers (`25%` of buyers) renew for an average of ~3–4 months before churning, and ~40%–55% of annual subscribers (`55%` of buyers) renew at Month 13, adding a modest recurring layer on top of new downloads in Year 2. Lifetime buyers (`20%`) contribute $0 in future renewals, so keep Lifetime priced at **1.5× Annual (`$29.99` vs `$19.99`)**—never cheap `$4.99` lifetime promos that cannibalize renewals.
- **Highest-Leverage Metric to Watch:** Moving conversion from **2.0% → 3.5%** via better onboarding + Screenshot #2 (90-day forecast) + an in-context theme/goal paywall generates **more net revenue** than trying to double raw downloads through unpaid social posts.
