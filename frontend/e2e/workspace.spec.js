import { test, expect } from '@playwright/test';

test('login and open project and client directories', async ({ page }) => {
  await page.route('http://127.0.0.1:5000/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
      'access-control-allow-headers': 'authorization,content-type',
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const user = { id: 'test-user', username: 'tester', full_name: 'Test User', role: 'admin' };
    let body = { success: true, data: [], pagination: { totalPages: 1 } };
    if (path.endsWith('/health')) body = { status: 'healthy' };
    if (path.endsWith('/auth/login')) body = { success: true, token: 'test-token', user };
    if (path.endsWith('/auth/me')) body = { success: true, user };
    return route.fulfill({ status: 200, headers, json: body });
  });
  await page.goto('/login');
  await expect(page.locator('body')).toHaveCSS('font-family', /Inter Variable/);
  await expect(page.locator('h2').first()).toHaveCSS('font-family', /Manrope Variable/);
  await page.locator('input[type="text"]').fill('tester');
  await page.locator('input[type="password"]').fill('test-password');
  await page.locator('button[type="submit"]').click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto('/projects');
  await expect(page.getByText('Project Portfolio Directory')).toBeVisible();
  await page.goto('/clients');
  await expect(page.getByText('Client Directory & CRM')).toBeVisible();
});

test('project edit, BOQ, BOM and quotation routes render a saved estimate', async ({ page }) => {
  const { BLANK_PROJECT_DATA } = await import('../src/data/blankProjectData.js');
  const { DEFAULT_RATES } = await import('../src/data/initialData.js');
  const user = { id: 'test-user', username: 'tester', fullName: 'Test User', role: 'admin' };
  const estimateData = structuredClone(BLANK_PROJECT_DATA);
  estimateData.builtup.floors[0] = { name: 'Ground Floor', length: 24, breadth: 25 };
  const project = {
    id: 'test-project', title: 'Fraction Test Residence', project_code: 'TEST-01',
    project_type: 'Residential Villa (Framed RCC)', status: 'In Estimation',
    estimate_data: estimateData, schedule_rates: DEFAULT_RATES,
  };
  await page.addInitScript((session) => {
    sessionStorage.setItem('rmc_auth_token', 'test-token');
    sessionStorage.setItem('rmc_user', JSON.stringify(session));
  }, user);
  await page.route('http://127.0.0.1:5000/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
      'access-control-allow-headers': 'authorization,content-type',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    let body = { success: true, data: [], pagination: { totalPages: 1 } };
    if (path.endsWith('/health')) body = { status: 'healthy' };
    if (path.endsWith('/auth/me')) body = { success: true, user };
    if (path.endsWith('/projects/test-project')) body = { success: true, data: project };
    return route.fulfill({ status: 200, headers, json: body });
  });
  await page.goto('/projects/test-project/edit');
  await expect(page.getByText('Edit Project Estimate')).toBeVisible();
  await page.goto('/projects/test-project/boq');
  await expect(page.getByText(/Full Civil BOQ/)).toBeVisible();
  await page.goto('/projects/test-project/bom');
  await expect(page.getByText('Materials Requisition & Takeoff (BOM)')).toBeVisible();
  await page.goto('/projects/test-project/quotation');
  await expect(page.getByText('Engineering Civil Contract Quotation & Technical BOQ')).toBeVisible();
});
