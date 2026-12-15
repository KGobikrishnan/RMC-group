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

test('opening names can be cleared and edited without moving rows', async ({ page }) => {
  const { BLANK_PROJECT_DATA } = await import('../src/data/blankProjectData.js');
  const { DEFAULT_RATES } = await import('../src/data/initialData.js');
  const user = { id: 'test-user', username: 'tester', role: 'admin' };
  const project = {
    id: 'test-project', title: 'Opening Test', estimate_data: BLANK_PROJECT_DATA,
    schedule_rates: DEFAULT_RATES,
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
  const section = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Windows & Ventilators' }) });
  await section.getByRole('button', { name: 'Add Window' }).click();
  await section.getByRole('button', { name: 'Add Window' }).click();
  await section.getByRole('button', { name: 'Add Ventilator' }).click();
  await expect(section.getByRole('textbox', { name: 'Opening name' }).last()).toHaveValue('Ventilator 1');
  const windowName = section.locator('input[value="Window 1"]');
  await windowName.focus();
  await windowName.press('ControlOrMeta+A');
  await windowName.press('Backspace');
  const emptyName = section.getByRole('textbox', { name: 'Opening name' }).nth(4);
  await expect(emptyName).toHaveValue('');
  await emptyName.fill('Kitchen opening');
  await expect(emptyName).toHaveValue('Kitchen opening');
  await expect(section.locator('tbody tr')).toHaveCount(7);
});

test('wall surfaces can be deleted and stay deleted after saving', async ({ page }) => {
  const { BLANK_PROJECT_DATA } = await import('../src/data/blankProjectData.js');
  const { DEFAULT_RATES } = await import('../src/data/initialData.js');
  const user = { id: 'test-user', username: 'tester', role: 'admin' };
  const estimateData = structuredClone(BLANK_PROJECT_DATA);
  estimateData.plastering.rooms = [
    { id: 'k', name: 'Kitchen', length: 16, breadth: 8, height: 10 },
    { id: 'b1', name: 'Toilet 1', length: 9, breadth: 6, height: 10 },
    { id: 'b2', name: 'Toilet 2', length: 6, breadth: 4.5, height: 10 },
  ];
  const project = { id: 'test-project', title: 'Cladding Test', estimate_data: estimateData, schedule_rates: DEFAULT_RATES };
  await page.addInitScript((session) => {
    sessionStorage.setItem('rmc_auth_token', 'test-token');
    sessionStorage.setItem('rmc_user', JSON.stringify(session));
  }, user);
  await page.route('http://127.0.0.1:5000/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
      'access-control-allow-headers': 'authorization,content-type',
    };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    let body = { success: true, data: [], pagination: { totalPages: 1 } };
    if (path.endsWith('/health')) body = { status: 'healthy' };
    if (path.endsWith('/auth/me')) body = { success: true, user };
    if (path.endsWith('/projects/test-project')) body = { success: true, data: project };
    if (path.endsWith('/projects/save')) {
      project.estimate_data = request.postDataJSON().estimateData;
      body = { success: true, data: project };
    }
    return route.fulfill({ status: 200, headers, json: body });
  });
  await page.goto('/projects/test-project/edit');
  await page.getByText('4. Outer Wall Plastering Surfaces', { exact: false }).click();
  const outerTable = page.locator('details').filter({ has: page.getByText('4. Outer Wall Plastering Surfaces', { exact: false }) }).last().locator('table');
  await expect(outerTable.getByRole('columnheader')).toHaveCount(5);
  for (const name of ['Door Open', 'Window Open', 'Wall Open', 'Ventilator Open']) {
    await expect(outerTable.getByRole('columnheader', { name, exact: true })).toHaveCount(0);
  }
  await expect(outerTable.getByRole('columnheader', { name: 'Faces' })).toBeVisible();
  await page.getByText('5. Wall cladding & Dado Works', { exact: true }).click();
  await page.getByRole('button', { name: 'Remove Toilet 1 Wall Dado' }).click();
  await expect(page.getByRole('button', { name: 'Remove Toilet 1 Wall Dado' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add Wall Surface' }).click();
  await page.getByRole('button', { name: 'Remove Wall cladding' }).click();
  await page.getByRole('button', { name: 'Update Project & Recalculate' }).click();
  await expect(page).not.toHaveURL(/\/edit/);
  await page.goto('/projects/test-project/edit');
  await page.getByText('5. Wall cladding & Dado Works', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove Toilet 1 Wall Dado' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remove Toilet 2 Wall Dado' })).toBeVisible();
  await page.getByRole('button', { name: 'Restore linked surfaces' }).click();
  await expect(page.getByRole('button', { name: 'Remove Toilet 1 Wall Dado' })).toBeVisible();
});

test('new joinery descriptions start blank and existing entries remain editable', async ({ page }) => {
  const { BLANK_PROJECT_DATA } = await import('../src/data/blankProjectData.js');
  const { DEFAULT_RATES } = await import('../src/data/initialData.js');
  const user = { id: 'test-user', username: 'tester', role: 'admin' };
  const estimateData = structuredClone(BLANK_PROJECT_DATA);
  estimateData.joinery.items[0].name = 'Existing teak door';
  const project = { id: 'test-project', title: 'Joinery Test', estimate_data: estimateData, schedule_rates: DEFAULT_RATES };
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
  await page.getByRole('button', { name: '+ Add Door / Window' }).click();
  const descriptions = page.getByRole('textbox', { name: 'Joinery Description' });
  await expect(descriptions.first()).toHaveValue('Existing teak door');
  await expect(descriptions.nth(1)).toHaveValue('');
  await expect(descriptions.last()).toHaveValue('');
  await descriptions.last().fill('Bedroom door');
  await expect(descriptions.last()).toHaveValue('Bedroom door');
});

test('dashboard shows saved portfolio metrics and review actions', async ({ page }) => {
  const user = { id: 'test-user', username: 'tester', fullName: 'Test User', role: 'admin' };
  const project = {
    id: 'test-project', title: 'Dashboard Residence', client_id: 'client', client_name: 'Client',
    site_address: 'Site', total_builtup_sqft: 600, total_cost: 1200000, updated_at: '2026-12-15T10:00:00Z',
    dashboard_metrics: { materials: { cementBags: 100, steelKg: 250, flyashBricks: 0, chamberBricks: 200,
      mSandCft: 30, pSandCft: 10, aggregateCft: 40 }, sectionCosts: { 'Painting Work': 500 }, quantityWarnings: [] },
  };
  await page.addInitScript((session) => {
    sessionStorage.setItem('rmc_auth_token', 'test-token');
    sessionStorage.setItem('rmc_user', JSON.stringify(session));
  }, user);
  await page.route('http://127.0.0.1:5000/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'authorization,content-type' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const body = path.endsWith('/health') ? { status: 'healthy' } : path.endsWith('/auth/me')
      ? { success: true, user } : { success: true, data: path.endsWith('/projects') ? [project] : path.endsWith('/clients') ? [{ id: 'client', name: 'Client' }] : [], pagination: { totalPages: 1 } };
    return route.fulfill({ status: 200, headers, json: body });
  });
  await page.goto('/dashboard');
  for (const label of ['Total Estimation Value', 'Total Projects', 'Total Clients', 'Total Built-Up Area']) {
    await expect(page.getByRole('heading', { name: label })).toBeVisible();
  }
  await expect(page.getByText('600 sq.ft', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Material Requirements' })).toBeVisible();
  await expect(page.getByText('250 Kg')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Construction Cost Breakdown' })).toBeVisible();
  await expect(page.getByText('Painting Work')).toBeVisible();
  await expect(page.getByText('1 basic checks passed')).toBeVisible();
  await expect(page.getByRole('link', { name: /Dashboard Residence/ })).toHaveAttribute('href', '/projects/test-project');
});
