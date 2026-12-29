import { expect, test } from '@playwright/test';

// Exercise the compiled artifact at the exact GitHub Pages repository path.
test('carrega o pacote, navega e preserva o contexto musical', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400 && response.url().includes('/assets/'))
      errors.push(`${response.status()} ${response.url()}`);
  });

  const response = await page.goto('./');
  expect(response?.ok()).toBe(true);
  await expect(
    page.getByRole('heading', { name: 'Estudo', exact: true }),
  ).toBeVisible();
  await expect(page).toHaveTitle(/PraticLab/);
  await page.getByLabel('Tônica').selectOption('8');
  await page.getByLabel('Intervalo').selectOption('quinta');
  await page.getByRole('button', { name: '7 semitons' }).click();
  await expect(page.getByRole('status')).toContainText('Isso!');

  const noOverflow = async () => {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  };
  await noOverflow();

  // Navigate with the current tone and interval; the practice page loads the
  // same exercise and the diagnostic screen requires no capture permission.
  await page.getByRole('link', { name: 'Praticar', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Praticar', exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Tônica')).toHaveValue('8');
  await expect(page.getByLabel('Intervalo')).toHaveValue('quinta');
  await noOverflow();

  await page.getByRole('link', { name: 'Diagnóstico de áudio' }).click();
  await expect(
    page.getByRole('heading', { name: 'Diagnóstico de áudio' }),
  ).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Desconectado');
  await noOverflow();

  // A reload of the hash route must also work at the deployed base path.
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Diagnóstico de áudio' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Voltar ao treino' }).click();
  await expect(page.getByLabel('Tônica')).toHaveValue('8');
  await expect(page.getByLabel('Intervalo')).toHaveValue('quinta');
  expect(errors).toEqual([]);
});

test('reproduz o WAV e interrompe pelo botão da lição', async ({ page }) => {
  await page.goto('./#/estudo');
  const player = page.locator('audio');
  await expect(player).toHaveAttribute('src', /^data:audio\/wav;base64,/);
  await page.getByRole('button', { name: 'Ouvir as duas notas' }).click();
  await page.waitForFunction(() => {
    const audio = document.querySelector('audio');
    return audio && audio.currentTime > 0 && !audio.paused && !audio.error;
  });
  await page.getByRole('button', { name: 'Parar áudio' }).click();
  await expect
    .poll(() => player.evaluate((audio) => (audio as HTMLAudioElement).paused))
    .toBe(true);
});
