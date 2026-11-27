# Family Stock Portfolio

A lightweight React application for tracking family stock purchases, average buy prices and portfolio profit/loss.

## What is included

- Dashboard with total investment, current value and P/L.
- Individual family member portfolio filter.
- Stock holdings with weighted-average buy price.
- Purchase transaction add, edit and delete.
- Family member management.
- JSON backup export.
- Local demo mode using browser `localStorage`.
- Optional Google Apps Script / Google Sheets starter integration.
- Vite configuration for GitHub Pages.

## 1. Run locally

Install Node.js (LTS), then open a terminal in this project folder:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

The app starts with sample data. In this mode, changes are saved only in the current browser on the current device. They are not shared with family members.

Create a production build:

```bash
npm run build
npm run preview
```

## 2. Google Sheets setup (starter integration)

1. Create a Google Spreadsheet.
2. Create a tab named `AppData`.
3. Open **Extensions → Apps Script**.
4. Replace the editor contents with `apps-script/Code.gs`.
5. In `Code.gs`, replace `PASTE_YOUR_GOOGLE_SHEET_ID_HERE` with the ID from the spreadsheet URL.
6. Save the script.
7. Deploy → New deployment → Web app.
8. Review the execution identity and access settings carefully. The simplest "execute as me / anyone" deployment is NOT suitable for sensitive family financial data because anyone who obtains the endpoint may be able to read or modify the sheet. Do not use that configuration with real holdings.
9. For real family data, first implement and test an appropriate Google-account authorization / allowlist model. The included endpoint is a starter example, not production-grade authentication.

After deploying, copy the Web app URL. Create a `.env.local` file in the project root:

```env
VITE_GOOGLE_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
```

Restart `npm run dev`. The Settings page will show the shared-sheet actions when configured.

### Important integration note

The starter uses JSONP for reads and a simple `no-cors` POST for writes to work around browser cross-origin restrictions. A `no-cors` write response cannot be inspected by the browser. The app re-reads after the write, but deployment behavior and permissions must be tested in your own Google account setup. Do not assume the endpoint is secure merely because its URL is difficult to guess.

## 3. Stock prices

The app's current prices are stored in the `prices` object, keyed by `EXCHANGE:SYMBOL`, for example:

```json
{
  "NSE:RELIANCE": 1450,
  "NSE:TCS": 3500
}
```

For a no-subscription starting point, Google Sheets supports `GOOGLEFINANCE` formulas for some Indian securities. In a separate `StockPrices` tab, you can test:

```excel
=GOOGLEFINANCE("NSE:RELIANCE","price")
```

For BSE, try the supported exchange ticker format, for example:

```excel
=GOOGLEFINANCE("BOM:500325","price")
```

Availability, update frequency and support for Indian symbols are not guaranteed. Quotes may be delayed and some securities may not be available. Test every symbol in your actual portfolio before relying on the values. The included Apps Script creates/updates a `StockPrices` tab from the transaction symbols and reads numeric formula results into the app. Formula results may be blank while Google Finance loads or when a ticker is unsupported. Treat quotes as indicative and verify them against your broker before relying on them.

## 4. Deploy to GitHub Pages

1. Create a GitHub repository and push this project.
2. In the repository, open **Settings → Pages**.
3. Choose **GitHub Actions** as the build and deployment source.
4. Add the workflow below as `.github/workflows/deploy.yml`.
5. Replace `YOUR_REPOSITORY_NAME` in the `VITE_BASE_PATH` value with your repository name.
6. Commit and push. GitHub Actions will build and deploy the app.

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: ["main"]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: "pages"
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - name: Install dependencies
        run: npm install
      - name: Build
        run: npm run build
        env:
          VITE_BASE_PATH: /YOUR_REPOSITORY_NAME/
      - name: Upload artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

For a user/organization site whose repository is named `username.github.io`, use `VITE_BASE_PATH: /`.

## 5. Current limitations / before real family use

- Local demo data is per browser; it is not shared.
- The Apps Script file is a basic data bridge, not a secure login system.
- Do not put Google service-account credentials, OAuth client secrets, or private API keys in React environment variables. Anything prefixed with `VITE_` is bundled into public browser code.
- The Google Finance price formulas need to be connected to the app's price map before prices update automatically.
- No live trading, broker connection, tax calculation, corporate-action adjustment or realized P/L accounting is included.
- Take regular JSON backups and verify all imported quantities and buy prices.

## Suggested next step

First run the app locally and test adding, editing and deleting transactions. Then configure a secure shared-data access approach before entering actual family investment information.
