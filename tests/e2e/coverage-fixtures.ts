import { test as base, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "fs";
import crypto from "crypto";
import path from "path";

/**
 * The dev server used by this suite (`npm run start-coverage`, see
 * ui5-coverage.yaml) instruments every app module with babel-plugin-istanbul,
 * which populates `window.__coverage__` in the page as code executes. This
 * auto-fixture reads that object out after each test and writes it to its own
 * raw coverage file under `.nyc_output/` - one file per test, so parallel
 * workers never overwrite each other's data. `nyc report` (run separately,
 * once the whole suite has finished) merges all of those files and produces
 * the HTML/lcov report.
 */
/**
 * The fixed "today" every test's browser sees (Date/Date.now), unless a spec
 * overrides it via `test.use({ fixedToday: ... })` (`null` = real clock).
 *
 * Support-end logic is relative to today (relative maintenance filters,
 * red/yellow highlighting, see webapp/model/supportEndThresholds.ts), while
 * the dates in the bundled mock PAM data (`pv`) are fixed - so without a
 * frozen clock, entry counts, highlight colors and screenshots drift as time
 * passes. Noon UTC keeps it the same calendar day in every timezone from
 * UTC-11 to UTC+11. Only Date is frozen: timers keep running normally, so
 * UI5's own setTimeout-based rendering is unaffected.
 *
 * Changing this date changes the expected values of the date-dependent tests
 * (1.10, 1.11, 2.6, 6.5) and the screenshot baselines - re-verify them
 * together.
 */
export const FIXED_TODAY = "2026-12-14T12:00:00Z";

export const test = base.extend<{ fixedToday: string | null; freezeClock: void; collectCoverage: void }>({
    fixedToday: [FIXED_TODAY, { option: true }],

    freezeClock: [async ({ page, fixedToday }, use) => {
        if (fixedToday !== null) {
            await page.clock.setFixedTime(new Date(fixedToday));
        }

        await use();
    }, { auto: true }],

    collectCoverage: [async ({ page }, use, testInfo) => {
        await use();

        const coverage = await page.evaluate(
            () => (window as unknown as { __coverage__?: unknown }).__coverage__
        );

        if (!coverage) {
            return;
        }

        const outputDir = path.join(process.cwd(), ".nyc_output");
        mkdirSync(outputDir, { recursive: true });

        const safeTitle = testInfo.titlePath.join(" ").replace(/[^a-z0-9]+/gi, "_");
        const fileName = `${safeTitle}-${crypto.randomUUID()}.json`;
        writeFileSync(path.join(outputDir, fileName), JSON.stringify(coverage));
    }, { auto: true }]
});

export { expect };
export type { Page } from "@playwright/test";
