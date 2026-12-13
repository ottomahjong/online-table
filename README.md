
  # Otto Mahjong Web App

  This is a code bundle for Otto Mahjong Web App. The original project is available at https://www.figma.com/design/mccPcz39V3PrxBGRjTkTXa/Otto-Mahjong-Web-App.

  ## Running the code

  Run `npm i` to install the dependencies.

  Run `npm run dev` to start the development server.
  
  ## Testing

  Run `npm test` for the rules-engine unit tests.

  Run `npm run e2e` for the browser tests (Playwright). They build the app, serve it,
  and play it on iPhone SE, iPhone 13 and desktop sizes:

  - `e2e/smoke.spec.ts`: the core path works.
  - `e2e/functional.spec.ts`: whole games for every table size, checking after each move that no tile is lost or duplicated, hands have the right count, and the table never stalls.
  - `e2e/guardrail.spec.ts`: double taps, taps at the wrong moment, rotating, reloading, tap-target sizes.
  - `e2e/performance.spec.ts`: load time, tap response, main-thread stalls, and how long a game keeps a player waiting.
  - `e2e/persona.spec.ts`: three player personas try ranked tasks; scores go to `e2e-report/`.

  First run only: `npx playwright install chromium`.
