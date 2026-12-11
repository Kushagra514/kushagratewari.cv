---
title: FreshCast
order: 4
kicker: Stock ordering for 10-minute grocery stores, from the demand that stockouts hide.
summary: When milk sells out at 7 PM, recorded sales after 7 PM are zero, but demand is not. FreshCast recovers that hidden demand across 50,000 store-product series, forecasts it, and turns it into orders that respect shelf life and capacity. Forecast error falls to 28.4% WAPE against 39.0% for a seasonal naive forecast.
otherWay: A +11% gain from decision-focused learning was an evaluation bug, and recovered demand against raw sales is a wash over five backtest weeks.
home: "Estimates true demand, then orders around shelf life. **28.4% WAPE against 39.0%** naive, and **+57% profit** over the store heuristic."
homeOther: "An +11% gain from decision-focused learning was an evaluation bug."
caveat: "One retailer's data, from China's front-warehouse model."
repo: https://github.com/Kushagra514/freshcast
stack: [LightGBM, N-HiTS, Chronos-2, conformal quantiles, PyTorch, HiGHS]
plot:
  title: Forecast error on fully stocked days, official eval week
  note: WAPE, lower is better. Fully stocked days are the only days where recorded sales equal true demand. Single runs, no interval reported.
  min: 20
  max: 42
  digits: 1
  better: lower
  rows:
    - { label: "Seasonal naive", v: 39.0 }
    - { label: "7-day moving average", v: 32.6 }
    - { label: "LightGBM on raw sales", v: 30.1 }
    - { label: "LightGBM on recovered demand", v: 28.4, mark: true }
---

## The problem

Every night a quick-commerce company decides how much milk, coriander and bread to send to each of thousands of dark stores. Order too little and the customer switches apps within seconds. Order too much and perishables expire.

The hard part is that **sales data lies**. A model trained on raw sales learns that nobody buys at 8 PM, orders less, causes more stockouts, and spirals down. FreshCast recovers the demand hidden by stockouts, forecasts it with calibrated uncertainty, and turns the forecast into orders. Every choice is scored in money, not just forecast error.

## Data

FreshRetailNet-50K from Dingdong: 50,000 store × product series across 898 stores, with **hourly sales and hourly in-stock status**. In operating hours 21% of SKU-hours are out of stock; by 8–10 PM it is about 40%.

## Results

- **Forecast:** 28.4% WAPE on fully stocked days, against 39.0% for a seasonal naive forecast and 30.1% for the same model on raw sales.
- **Orders:** with a one-day shelf life, the recovered-demand policy earns 57% more profit than a “k × 7-day average” heuristic, which barely makes money there. Across 35 cost scenarios it beats the heuristic in all 35, median +13.5%.
- **Capacity:** when the van or cold room can't take every order, a sample-average MIP loses about half as much profit as cutting every order pro rata.
- **Backtest:** an ensemble with a validation week to set its weights reaches 27.8% WAPE at the latest of five refits.

## What went the other way

- **The decision-focused gain was a bug.** An earlier run showed decision-focused learning +11% over predict-then-optimise. Leftover stock at the end of the test week was being refunded at full cost, so the model learned to dump orders into the last days. With the fix, the gap disappears, and a regression test keeps it closed.
- **Recovered demand is a wash on average.** Over five weekly refits, 30.7% against 30.8%. It loses at early origins, with little clean history to learn the recovery from, and wins by 1.6–1.7 points at the two latest.
- **The MIP is slightly worse with no capacity limit**, because it optimises sampled scenarios and rounds to case packs.

