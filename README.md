<h1 align="center">Payday</h1>

<p align="center">
  A budget that runs from payday to payday.<br>
  It tells you what's safe to spend today, every day until you're paid again.
</p>

<p align="center"><a href="https://payday-za.netlify.app"><b>Open Payday</b></a></p>

<p align="center"><a href="https://payday-za.netlify.app"><img src="docs/screenshot.png" alt="The Payday landing page: the headline &quot;Know what you can spend today, every day until payday&quot; next to a navy till slip showing R416 safe to spend today and a list of debit orders" width="900"></a></p>

## Why it's different

Most budgeting apps think in calendar months. Most people paid monthly don't: a salary on the 25th has to last until the 24th. Payday is built around that.

- **Safe to spend today.** It works out what's left after debit orders and savings, and shares it over the days to payday. Spend less today and tomorrow's amount grows.
- **Type it the way you'd say it.** "coffee 45", "petrol 800 yesterday", "woolies 1 249,90 sat", "+2500 freelance" or "save 500 holiday". It finds the amount, the date and the category, and shows what it understood before you save.
- **Can I afford it?** Enter a price and it tells you the real cost: how many days of spending money it uses, or how far it would push back a goal.
- **Where you'll land.** A pace chart and a forecast: "At this pace you'll have R4 374 spare on payday."
- **Debit orders set aside first.** Rent and medical aid are counted the moment you're paid, so paying them never eats into today's amount.
- **Goals with dates.** Each goal says when it will be reached, and what a deadline would take each payday.
- **A budget dashboard where every rand has a job.** A ring shows where your pay goes. Each category gets a card with what's left, a pace marker, its budget to edit in place and a button to log spending. Add your own categories with their own colour and keywords.
- **Insights that show their working.** A money health score out of 100, built from five things a planner would check (saving, spending pace, budgets kept, fixed costs and your savings cushion), each with what it measured and what full marks takes. A chart of where each of the last six pays went, categories compared with the same point last cycle, spending by weekday, where you spend most, your biggest buys and a short list of things worth knowing. Export any cycle as CSV or print it as a report.
- **Weekly, fortnightly or monthly pay.** Paid weekly or every two weeks? Each pay puts away its share of the monthly debit orders.

## Made for South Africa

- **Public holidays.** When payday lands on a weekend or a public holiday, pay comes on the working day before: the 25th of December 2026 is Christmas, so it's paid on the 24th. Easter dates and holidays moved from a Sunday are worked out every year. Paid on the last working day? That works too.
- **Janu-worry, planned for.** Set the day your December pay comes early and Payday stretches it over the long cycle to the end of January, setting aside a debit order twice if it goes off in both months.
- **Take-home pay from your salary.** Only know your salary before tax? It estimates PAYE and UIF with the SARS 2026/27 tables, rebates for your age, medical aid credits and retirement contributions.
- **Speaks local.** Quick add knows Checkers, Pick n Pay, Engen, taxi fare, electricity units, Chicken Licken, school shoes, funeral cover, a SASSA grant and a stokvel payout, and "50 bucks" is R50.
- **Goals people here save for.** Start a stokvel, school fees and uniforms, December holidays, a lay-by or a tax-free savings goal in a tap.

## Private by design

There's no account and no server. Everything is stored in your browser. You can download a backup, restore it on another device, or export every entry to a spreadsheet. It works offline and installs to a phone's home screen like an app.

## Built with

- [React 19](https://react.dev) and [TypeScript](https://www.typescriptlang.org) in strict mode, built with [Vite](https://vite.dev)
- No chart or UI libraries: the charts are hand-drawn SVG and the styles are plain CSS
- [IBM Plex Sans](https://www.ibm.com/plex/) and IBM Plex Mono, self-hosted
- A small service worker for offline use
- [Vitest](https://vitest.dev) tests for the money maths: pay cycles, weekend paydays, the quick-add reader, safe-to-spend, goal dates, tax and the health score

## Run it locally

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Choose "Look around with sample data" on the first screen to explore with three months of example entries.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app locally |
| `npm test` | Run the tests |
| `npm run lint` | Lint the code |
| `npm run build` | Type-check and build to `dist/` |

## Licence

[MIT](LICENSE) © Wanade Botman
