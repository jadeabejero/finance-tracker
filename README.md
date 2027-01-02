# Finance Tracker

Encrypted personal finance tracker for **iOS, Android, and Web (PWA)**. Track wallets, pay, bills, loans, budgets, savings goals, money owed, and a 90-day balance forecast — all encrypted on-device with **AES-256-GCM** (PBKDF2-SHA256, 1,000,000 rounds).

## Features
- **Local-first encrypted vault:** No account or server required. Works completely offline.
- **6 themes for all ages and genders:** Classic Cobalt, Midnight Slate (dark), Warm Linen, Rose Quartz, Sage Botanical, and High Contrast (large-text AAA senior mode).
- **International ready:** 8 built-in languages (English, Español, Français, Deutsch, Português, 日本語, 한국어, Filipino), 22 global currencies (including zero-decimal JPY/KRW/IDR/VND), auto-detected region defaults, localized dates, and customizable wallet names.
- **Optional encrypted GitHub sync:** Sync ciphertext across devices via any GitHub repo you own (`owner/repo`, branch `data`, fine-grained PAT with Contents: Read and write).
- **Portable backups:** Export/import encrypted backups (`.enc.json`), plain JSON backups, and Excel-ready CSV files via native iOS/Android Share Sheet.

## Development & Mobile Build
```bash
npm install
npm test                # Run unit tests (node test.mjs)
npm run sync:web        # Copy web app + icons into www/
npm run assets          # Generate iOS + Android icons & splash screens
npm run cap:sync        # Sync web bundle into android/ and ios/
```

- Native Android project: `android/` (Capacitor 9)
- Native iOS project: `ios/` (Capacitor 9)
- CI builds (Android Debug APK, signed Release AAB, iOS Simulator check & TestFlight upload): `.github/workflows/build-mobile.yml`
- Store expenses & shipping playbook: [SHIPPING-AND-EXPENSES.md](SHIPPING-AND-EXPENSES.md)
- Privacy policy (GitHub Pages): [privacy.html](privacy.html)
