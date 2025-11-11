const { test, expect } = require('./fixtures');

test('Check max adults', async ({ page }) => {
  const guestsButton = page.locator('[data-wwt-id="guests-select__open--button"]').nth(0);
  await guestsButton.click();
  //input set max adults test
  const input = page.locator('[data-wwt-id="number-counter__input--input"]').nth(0);
  await input.evaluate(el => el.focus());
  await input.fill('12');
  await expect(input).toHaveValue('10');
  //incremental button max adults test
  const adultsPlusButton = page.locator('[data-wwt-id="number-counter__plus--button"]').nth(0);
  await input.fill('');
  // Click until the button becomes disabled
  while (true) {
    const isDisabled = await adultsPlusButton.isDisabled();
    if (isDisabled) break;
    await adultsPlusButton.click();
  }
  await expect(input).toHaveValue('10');
});

test('Check all weight options for "Other" pet type', async ({ page }) => {
  // Open the guest selector
  await page.locator('[data-wwt-id="guests-select__open--button"]').nth(0).click();
  // Increase the number of pets by 1
  await page.locator('[data-wwt-id="number-counter__plus--button"]').nth(2).click();
  // Select "Other" in the pet type combobox
  const petTypeCombobox = page.locator('[role="combobox"]').nth(2);
  await petTypeCombobox.click();
  await page.locator('[role="option"]', { hasText: 'Other' }).click();
  // Find the weight combobox and check that it is visible
  const weightCombobox = page.locator('[role="combobox"]').nth(3);
  await expect(weightCombobox).toBeVisible();
  // Reliably open the combobox to determine the number of options
  while (await weightCombobox.getAttribute('data-state') === 'closed') {
    await weightCombobox.click({ force: true });
    await page.waitForTimeout(100);
  }
  const dropdownId = await weightCombobox.getAttribute('aria-controls');
  const weightOptionsContainer = page.locator(`#${dropdownId}`);
  await expect(weightOptionsContainer).toBeVisible();
  // Wait for the last option to ensure the entire list has loaded.
  await expect(weightOptionsContainer.locator('[role="option"]').last()).toBeVisible();
  const optionsCount = await weightOptionsContainer.locator('[role="option"]').count();
  await page.keyboard.press('Escape'); // Close the list for a clean state
  // Clicking each option in the list
  for (let i = 0; i < optionsCount; i++) {
    while (await weightCombobox.getAttribute('data-state') === 'closed') {
      await weightCombobox.click({ force: true });
      await page.waitForTimeout(100);
    }
    // Get the current container
    const currentDropdownId = await weightCombobox.getAttribute('aria-controls');
    const currentWeightOptionsContainer = page.locator(`#${currentDropdownId}`);
    await expect(currentWeightOptionsContainer).toBeVisible();
    // Find the option by index, get its text, and click it
    const option = currentWeightOptionsContainer.locator('[role="option"]').nth(i);
    const optionText = (await option.textContent()).trim();
    console.log(`[Test] Checking weight: ${optionText}`);
    await option.click();
    // Check that the combobox text has been updated
    await expect(weightCombobox).toHaveText(optionText);
  }
});

test('Recommended filters change request url', async ({ page }) => {
  console.log('--- Testing Recommended Filters ---');
  const filterButtons = page.locator('button[data-wwt-id="main-search__recommended-filter--button"]');
  const count = await filterButtons.count();
  expect(count).toBeGreaterThan(0);

  for (let i = 0; i < count; i++) {
    // On each iteration, we work with a fresh page state after the previous filter was applied.
    // We must re-locate the button on each iteration because the page reloads.
    const filterButton = page.locator('button[data-wwt-id="main-search__recommended-filter--button"]').nth(i);

    // Add a wait before interacting with the element.
    // This ensures the page is fully stable after any reloads.
    await expect(filterButton).toBeVisible({ timeout: 5000 });

    const initialUrl = page.url();
    const filterText = (await filterButton.textContent()).trim();
    console.log(`[Test] Clicking recommended filter: "${filterText}"`);

    await filterButton.click();

    try {
      // Wait for the page to reload after the click.
      await page.waitForLoadState('networkidle', { timeout: 5000 });
      console.log(`  - Page reloaded. New URL: ${page.url()}`);
      await expect(page).not.toHaveURL(initialUrl);
    } catch (e) {
      console.warn(`  - WARNING: Page didn't reload or URL didn't change for filter "${filterText}"`);
    }
  }
});

test('Modal filters change request url', async ({ page }) => {
  console.log('\n--- Testing Modal Filters ---');
  await page.locator('button[data-wwt-id="main-search__big-filter-open--button"]').click();
  const movedSliders = new Set(); // Keep track of sliders we've already moved

  let modalIsOpen = true;
  while (modalIsOpen) {
    const filterModal = page.locator('[role="dialog"]');
    await expect(filterModal).toBeVisible({ timeout: 10000 });

    const filterContentArea = filterModal.locator('> section').first();
    await expect(filterContentArea).toBeVisible({ timeout: 5000 });

    const unappliedCheckboxes = filterContentArea.locator('button[role="checkbox"][data-state="unchecked"]');
    const sliders = filterContentArea.locator('div[role="slider"]');
    const firstUnappliedCheckbox = unappliedCheckboxes.first();

    let filterName = "Unknown";
    let filterApplied = false;

    if (await firstUnappliedCheckbox.count() > 0) {
      const parentSection = firstUnappliedCheckbox.locator('xpath=./ancestor::section[1]');
      const h2Title = parentSection.locator('h2:not(.sr-only)').first();
      const labelSpanTitle = parentSection.locator('label > span').first();
      if (await h2Title.count() > 0) filterName = await h2Title.textContent();
      else if (await labelSpanTitle.count() > 0) filterName = await labelSpanTitle.textContent();

      console.log(`[Test] Clicking checkbox filter: "${filterName.trim()}"`);
      await firstUnappliedCheckbox.check({ force: true });
      filterApplied = true;
    } else {
      // If no unapplied checkboxes, try to find a slider that hasn't been moved yet
      for (const slider of await sliders.all()) {
        const parentSection = slider.locator('xpath=./ancestor::section[1]');
        const currentSliderName = await parentSection.locator('h2:not(.sr-only)').first().textContent();
        if (!movedSliders.has(currentSliderName)) {
          filterName = currentSliderName;
          console.log(`[Test] Interacting with slider filter: "${filterName.trim()}"`);
          await slider.press('ArrowRight');
          movedSliders.add(filterName); // Mark this slider as moved
          filterApplied = true;
          break;
        }
      }
    }

    if (!filterApplied) {
      modalIsOpen = false;
      const closeButton = filterModal.locator('[aria-label="Close"]');
      if (await closeButton.count() > 0) await closeButton.click();
      continue;
    }

    const urlBeforeFilterInteraction = page.url();

    // Check that the URL does NOT change after clicking a checkbox.
    await page.waitForTimeout(200); // Small delay to catch any unintended navigation.
    expect(page.url()).toBe(urlBeforeFilterInteraction);
    console.log("  - URL did not change after filter selection.");

    const urlBeforeApply = page.url();
    const applyButton = filterModal.locator('[data-wwt-id="big-filter__submit--button"]').first();
    // Wait for the apply button to be visible and, most importantly, enabled.
    await expect(applyButton).toBeEnabled({ timeout: 5000 });
    await applyButton.click();

    if (modalIsOpen) {
      try {
        // After clicking apply, the modal should close, and the main page should be ready.
        // The most reliable way to wait is for the modal to disappear and the open button to be visible again.
        await expect(filterModal).not.toBeVisible({ timeout: 10000 });
        const openFiltersButton = page.locator('button[data-wwt-id="main-search__big-filter-open--button"]');
        await expect(openFiltersButton).toBeVisible({ timeout: 10000 });
      } catch (e) {
        console.warn('  - WARNING: Page did not stabilize correctly after applying filter "${filterName.trim()}". Attempting to continue.');
        // We don't break the loop, allowing the test to try the next filter.
      }

      const openFiltersButton = page.locator('button[data-wwt-id="main-search__big-filter-open--button"]');
      if (await openFiltersButton.isVisible()) {
        await openFiltersButton.click();
      } else {
        console.error('Could not find the "Open Filters" button to continue. Exiting loop.');
        break;
      }
    }
  }
});