const { test: base, expect } = require('@playwright/test');

const test = base.extend({
    page: async ({ page }, use) => {
        await page.setViewportSize({ width: 1920, height: 1080 }); // Set resolution for this test
        await page.goto('https://demo.winwin.travel/');

        const skipButton = page.locator('[data-wwt-id="tutorial__modal-skip--button"]');
        const box = await skipButton.boundingBox();

        if (box) {
            try {
                const handle = await skipButton.elementHandle();
                await page.evaluate(el => el.click(), handle);
                // console.log('[Fixture] Click on the Skip tutorial button was performed');
                await page.waitForTimeout(2000);
                // console.log('[Fixture] Wait finished, modal should have disappeared');
            } catch (err) {
                console.log('[Fixture] Error when clicking the Skip tutorial button:', err);
            }
        } else {
            console.log('[Fixture] Skip tutorial button has no dimensions - possibly hidden');
        }

        await use(page);
    },
});

module.exports = { test, expect };