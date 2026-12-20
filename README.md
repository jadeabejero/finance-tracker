# Finance tracker

A one-page tracker for wallets, pay, bills and loans. It syncs between devices through this repository.

- `index.html` on `main` is the whole app. It contains no personal data.
- `data.json` on the `data` branch holds the data, encrypted in the browser with AES-256-GCM. The key comes from the password (PBKDF2, 1,000,000 rounds).
- Each device needs a fine-grained GitHub token for this repository only, with **Contents: Read and write**.

The encrypted file is public and its history stays public. The password is its only protection, so use a long, unique one. A lost password cannot be recovered.

Run the tests with `node test.mjs`.
