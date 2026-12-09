import { test, expect } from '@playwright/test';

test.describe('Custom Embroidery Feature End-to-End Test Flow', () => {

  test('Custom Embroidery Widget & Modal Full Interactive Flow', async ({ page }) => {
    test.setTimeout(90000);

    // Find a product with embroidery enabled instead of assuming the first item has it.
    await page.goto('/products');
    const productLinks = page.locator('a[href*="/product/"]');
    await expect(productLinks.first()).toBeVisible();
    const productHrefs = await productLinks.evaluateAll((links) =>
      Array.from(new Set(links.map((link) => (link as HTMLAnchorElement).href)))
    );

    let embroideryHeader = page.getByText('Custom Embroidery', { exact: true });
    let foundEmbroideryProduct = false;
    for (const productHref of productHrefs) {
      await page.goto(productHref);
      embroideryHeader = page.getByText('Custom Embroidery', { exact: true });
      if (await embroideryHeader.count()) {
        foundEmbroideryProduct = true;
        break;
      }
    }
    expect(foundEmbroideryProduct, 'Expected a listed product with embroidery enabled').toBe(true);

    // Verify the customization card is available on the product page.
    await expect(embroideryHeader).toBeVisible();
    console.log('✅ Custom Embroidery card visible on PDP');

    // Open the configurator from the embroidery card header.
    await page.getByRole('heading', { name: 'Custom Embroidery' }).click();
    // 4. Verify Modal opens with "Add Your Identity" heading
    const modalHeading = page.locator('h2:has-text("Add Your Identity")');
    await expect(modalHeading).toBeVisible();
    console.log('✅ Custom Embroidery modal opened successfully!');

    // 5. Select the full-set embroidery bundle.
    const bundleCard = page.getByText('Full Set Custom Embroidery', { exact: true });
    await bundleCard.click();

    // 6. Verify transition to Configuration screen
    const addTextHeader = page.locator('h3:has-text("Add Text")');
    await expect(addTextHeader).toBeVisible();

    // 7. Enter Line 1 (Name) and Line 2 (Designation)
    const line1Input = page.locator('input[placeholder^="Line 1 (Name)"]');
    await line1Input.fill('Dr. Vicky');

    const line2Input = page.locator('input[placeholder="Line 2 (Designation)"]');
    if (await line2Input.count() > 0) {
      await line2Input.fill('Cardiologist');
    }

    // 8. Verify character counter
    await expect(page.locator('text=9/22')).toBeVisible();

    // 9. Select font style: Aa Script
    const scriptFontBtn = page.locator('button:has-text("Aa Script")');
    await scriptFontBtn.click();

    // 10. Select Classic Icon (Caduceus or Heart)
    const caduceusBtn = page.locator('button[title="Caduceus"]').first();
    if (await caduceusBtn.count() > 0) {
      await caduceusBtn.click();
    }

    // 11. Click PROCEED
    const proceedBtn = page.locator('button:has-text("PROCEED")');
    await proceedBtn.click();

    // 12. Verify Modal closed and PDP shows "Custom Embroidery Configured"
    await expect(page.locator('text=Custom Embroidery Configured')).toBeVisible();
    console.log('✅ Custom Embroidery complete flow verified with Playwright!');
  });

});
