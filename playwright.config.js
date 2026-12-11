import {defineConfig} from '@playwright/test';

// Testes de navegador (RNF-04). Rodam sobre dist/index.html por file://, o mesmo arquivo único que o usuário abre:
// por isso `npm run test:e2e` constrói antes. Sem servidor e sem rede.
// Navegador: por padrão o Edge já instalado (sem download). Use PW_CHANNEL=chrome para o Chrome,
// ou PW_CHANNEL= (vazio) para o Chromium do cache do Playwright (exige `npx playwright install chromium`).
const channel = process.env.PW_CHANNEL ?? 'msedge';
// Homologação em outros motores: PW_BROWSER=firefox ou PW_BROWSER=webkit (exige `npx playwright install firefox webkit`).
// WebKit do Playwright é um motor automatizado, não o Safari real. Sem PW_BROWSER nada muda.
const engine = process.env.PW_BROWSER;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [['list']],
  use: {
    ...(engine ? {browserName: engine} : channel ? {channel} : {}),
    trace: 'retain-on-failure',
    locale: 'pt-BR',
    acceptDownloads: true,
  },
  projects: [
    {name: 'desktop-1440', use: {viewport: {width: 1440, height: 900}}},
    {name: 'mobile-375', use: {viewport: {width: 375, height: 812}}},
  ],
});
