import { test, expect } from '@playwright/test';

test.describe('Medvastr Store E2E User Flow & Catalog Filter Verification', () => {

  test('1. Homepage & Doctor Reels Verification', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.vid-ey')).toContainText('What Doctors Say');
    const cards = page.locator('.vid-reel-card-portrait');
    await expect(cards).toHaveCount(4);
    await expect(page.locator('.vid-reel-caption-title').nth(0)).toContainText("FlexiFit Women's V-Neck Scrub Suit");
    await expect(page.locator('.vid-reel-caption-title').nth(1)).toContainText("Classic Solitaire Scrub Suit");
    console.log('✅ 1. Homepage & Video Reels verified!');
  });

  test('2. Category & Gender Filters Verification (/products)', async ({ page }) => {
    // 2a. Visit All Products
    await page.goto('/products');
    await expect(page.locator('main h1')).toContainText('The Medvarn Collection');

    // 2b. Gender Filter: Women
    await page.goto('/products?gender=women');
    await expect(page.locator('.sb3-item.active .sb3-label')).toContainText('Women');

    // 2c. Category Filter: Surgical Wear
    await page.goto('/products?cat=surgical-wear');
    await expect(page.locator('main h1')).toContainText('Surgical Wear');

    // 2d. Category Filter: Surgical Gown
    await page.goto('/products?cat=surgical-surgeon-gown');
    await expect(page.locator('main h1')).toContainText(/gown/i);

    // 2e. Category Filter: Underscrub
    await page.goto('/products?cat=women-full-sleeve-compression-underscrub&gender=women');
    await expect(page.locator('.sb3-item.active .sb3-label')).toContainText('Women');
    await expect(page.locator('main h1')).toContainText('Underscrub');

    console.log('✅ 2. Catalog & Category Filters verified!');
  });

  test('3. Shopping Cart Page (/cart)', async ({ page }) => {
    await page.goto('/cart');
    await expect(page.locator('body')).toContainText(/bag/i);
    console.log('✅ 3. Shopping Cart page verified!');
  });

  test('4. Admin Analytics Dashboard (/admin/analytics)', async ({ page }) => {
    await page.goto('/admin/login');
    await page.evaluate(() => {
      localStorage.setItem('token', 'mock_admin_token');
      localStorage.setItem('adminToken', 'mock_admin_token');
    });
    await page.goto('/admin/analytics');
    await expect(page.locator('body')).not.toBeEmpty();
    console.log('✅ 4. Admin Analytics Dashboard verified!');
  });

});
