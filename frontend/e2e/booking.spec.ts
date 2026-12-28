import { expect, Locator, Page, test } from '@playwright/test';

const id = Date.now().toString(36);
const slug = `e2e-${id}`;
const owner = { email: `${slug}@example.com`, password: `only-for-this-test-${id}` };

/** Next week's Wednesday, always in the future. */
const wednesday = (() => {
  const day = new Date();
  day.setDate(day.getDate() + 7 + ((3 - day.getDay() + 7) % 7));
  return day.toLocaleDateString('en-CA');
})();
const next = (day: string) => new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10);
const thursday = next(wednesday);

let page: Page;
const column = (day: string) => page.locator(`.column[data-day="${day}"]`);
const event = (day: string, name: string) => column(day).getByRole('button', { name });
const center = async (target: Locator) => {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ browser }) => { page = await browser.newPage(); });
test.afterAll(() => page.close());

test('an owner opens a barbershop', async () => {
  await page.goto('/sign-up');
  await page.getByLabel('Email').fill(owner.email);
  await page.getByLabel('Password').fill(owner.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Your barbershop' })).toBeVisible();

  await page.getByLabel('Name').fill('E2E Barber');
  await page.getByLabel('Web address').fill(slug);
  await page.getByLabel('Phone').fill('(48) 90000-1000');
  await page.getByLabel('City').fill('Test city');
  await page.getByRole('button', { name: 'Create barbershop' }).click();

  await page.getByLabel('Service', { exact: true }).fill('Haircut');
  await page.getByLabel('Price in reais').fill('50');
  await page.getByRole('button', { name: 'Add service' }).click();
  await expect(page.getByText('Service added')).toBeVisible();

  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) await page.getByRole('switch', { name: day }).check();
  await page.getByRole('group', { name: 'Monday' }).getByRole('switch', { name: 'Break' }).check();
  await page.getByRole('button', { name: 'Copy Monday to the other open days' }).click();
  await page.getByRole('button', { name: 'Save hours' }).click();
  await expect(page.getByText('Hours saved')).toBeVisible();
  await expect(page.getByLabel('Break starts')).toHaveCount(5);
});

test('a customer books with the keyboard and gets a private link', async ({ browser }) => {
  const customer = await browser.newPage();
  await customer.goto(`/b/${slug}`);
  const cursor = customer.getByRole('grid').locator('[tabindex="0"]');
  await cursor.focus();
  for (let day = (await cursor.getAttribute('data-day'))!; day < wednesday;) {
    day = next(day);
    await customer.keyboard.press('ArrowRight');
    await expect(customer.locator(`[data-day="${day}"]`)).toBeFocused();
  }
  await customer.keyboard.press('Enter');
  await customer.getByRole('button', { name: '10:00' }).click();
  await customer.getByRole('link', { name: 'Continue with 10:00' }).click();
  await customer.getByLabel('Your name').fill('Ana Souza');
  await customer.getByLabel('Phone').fill('(48) 90000-0001');
  await customer.getByRole('button', { name: 'Book' }).click();

  await expect(customer.getByRole('heading', { name: 'Booked, Ana.' })).toBeVisible();
  await expect(customer.getByLabel('Link to cancel')).toHaveValue(/\/cancel\/.+#.+/);
  await customer.close();
});

test('the owner fills a free time by clicking on it', async () => {
  await page.goto(`/agenda?view=week&date=${wednesday}`);
  await expect(event(wednesday, 'Ana Souza')).toBeVisible();

  // The day opens at 9:00 and every quarter of an hour has 24 pixels, so 14:00 starts at 480.
  await page.locator('.scroll').evaluate((area) => { area.scrollTop = 0; });
  const box = (await column(wednesday).boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 484);
  await page.mouse.click(box.x + 40, box.y + 484);
  const panel = page.getByRole('dialog', { name: 'New booking' });
  await panel.getByLabel('Customer').fill('Bruno Alves');
  await panel.getByLabel('Phone').fill('48900000002');
  await panel.getByRole('button', { name: /^Save for .+, 14:00$/ }).click();

  await expect(event(wednesday, 'Bruno Alves')).toHaveAccessibleName('14:00 to 14:45, Bruno Alves, Haircut');
});

test('dragging moves a booking only after a confirmation', async () => {
  const from = await center(event(wednesday, 'Ana Souza'));
  const target = (await column(thursday).boundingBox())!;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(target.x + 40, from.y + 96, { steps: 6 });
  await expect(page.locator('.landing')).toHaveText('11:00');
  await page.mouse.up();

  const panel = page.getByRole('dialog', { name: 'Change time' });
  await expect(event(wednesday, 'Ana Souza')).toHaveCount(1);
  await panel.getByRole('button', { name: /^Save for Thursday.+, 11:00$/ }).click();
  await expect(event(thursday, 'Ana Souza')).toHaveAccessibleName(/^11:00 to 11:45/);
  await expect(event(wednesday, 'Ana Souza')).toHaveCount(0);
});

test('a booking can not land on another one', async () => {
  const from = await center(event(thursday, 'Ana Souza'));
  const to = await center(event(wednesday, 'Bruno Alves'));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await expect(page.locator('.landing')).toHaveClass(/refused/);
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the owner cancels, and the time is free again', async () => {
  await event(thursday, 'Ana Souza').click();
  const panel = page.getByRole('dialog');
  await panel.getByRole('button', { name: 'Cancel booking' }).click();
  await panel.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('Booking canceled')).toBeVisible();
  await expect(event(thursday, 'Ana Souza')).toHaveCount(0);
});

test('the address keeps the view, and closes to whoever signed out', async () => {
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Month', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Open your agenda' })).toBeVisible();
  await page.goto('/agenda');
  await expect(page).toHaveURL(/sign-in/);
});
