# Balance Trace

**A tank log can balance over the whole batch and still disagree by 18 kg in a single minute.** Check flow and inventory records interval by interval. Select a bar to see every stream, the measured change in stock and the signed difference.

[Open the browser worksheet](https://4onv.github.io/balance-trace/) · [Download the offline HTML](https://github.com/4onv/balance-trace/releases/latest/download/index.html) · [Synthetic CSV](synthetic.csv)

![Synthetic tank log with two opposing 18 kg residuals and zero net difference](preview.png)

## Reproduce the example

Open `index.html` in a modern browser. It has no dependencies, uploads or analytics. The initial data are synthetic.

1. Select interval 4. The tank receives 210 kg, discharges 150 kg and gains 42 kg. The 18 kg difference is unexplained.
2. Select interval 7. The difference reverses to −18 kg. The final net residual is zero.
3. Check **Flagged only**. With the example tolerance of 3 kg, two intervals remain. The ledger filter never changes the calculation. **Export CSV** preserves every interval and each integrated stream. **Print selection** prints the current chart window and selected interval.

## Check a tank or batch log

Select **Import data**. Paste a spreadsheet range or open a UTF-8 CSV or TSV. Choose how the stream measurements were recorded. These synthetic readings illustrate the difference.

```csv
time_s,inventory_kg,in_feed,out_drain
0,100,0,0
5,105,2,0
8,114,4,0
```

- **Instantaneous measurements** use the average of both endpoint rates times elapsed seconds. The two feed masses are 5 and 9 kg. Both intervals balance.
- **Interval averages** use the rate on the ending row times elapsed seconds. The initial rate is ignored. The same numbers now imply 10 and 12 kg of feed and an 8 kg total surplus.

## Use cumulative mass meters

Select **Import data → Synthetic meters → Check balance** to load [the example totalizer readings](synthetic-counters.csv). For your own file choose **Cumulative mass meters (kg)**. Each stream's first reading sets its baseline. In the first 15 seconds the feed meter advances by 15 kg, the rinse meter by 2 kg and the drain by 5 kg. Inventory rises by 12 kg, so this interval balances. The next two intervals have −5 and +5 kg residuals that cancel across the batch. The exported `counter` rows contain the interval masses in kg.

A decreasing reading stops the calculation and identifies the row and meter. Check the source record. If a counter reset or rolled over, analyze the segments separately and leave the crossing interval unresolved. An undetected reset followed by sufficient flow can still produce a higher reading. The worksheet cannot infer that missing mass.

## File format

Use a single synchronized time axis. The first two columns must be `time_s,inventory_kg`. Add 1–24 uniquely named flow columns prefixed with `in_` or `out_`, followed by up to 40 letters, digits or underscores. Use nonnegative **kg/s** for either rate mode or nonnegative **kg** for cumulative meters. Do not mix conventions in one log. Convert volumetric flow to mass flow independently. A zero must be explicit. One-sided fill or drain logs are supported.

Use plain decimals with up to 12 integer digits and 6 decimal places. Times must increase strictly. Include 2–5,000 data rows. File uploads are limited to 1 MB. Quoted fields, thousands separators, empty samples, negative rates and automatic unit inference are unsupported.

## How to interpret the results

For a single boundary and total mass, each residual is **integrated inflow − integrated outflow − measured inventory change**. The running value is the sum since the first sample. A flag means the absolute interval residual strictly exceeds the chosen kilogram tolerance. The default 3 kg is illustrative. Choose a threshold appropriate for your instruments and sampling intervals.

The app reports both the sum of absolute residuals and the amount of positive discrepancy offset by negative discrepancy, calculated as (sum of magnitudes − magnitude of sum) / 2. Opposing residuals can also reflect timing, noise or a misaligned stock measurement. Adjacent differences share an inventory reading.

Balances and thresholds use scaled integer arithmetic, including half-steps for linear integration. Bar heights are approximate. Each bar has the same width even when intervals differ in duration. Exported values use full decimal precision.

**Limitations.** Use independently measured inventory and boundary flows. A recirculating stream internal to the boundary should not be counted. The tool cannot identify a leak, estimate unmeasured streams, quantify instrument uncertainty or certify process performance. A well-balanced log may still omit important events between samples. Do not use this as a control or safety system.

## Verification

Run `node --test` with Node 22 or later to test the actual embedded calculation code. No Node installation is needed to use the worksheet.

[December 11 research and alternatives](docs/research-2026-12-11.md) · [MIT license](LICENSE)
