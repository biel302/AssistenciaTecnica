import { defineConfig, devices } from "@playwright/test";

const LARGURAS = "**/larguras.telas.ts";
const CAIXA = "**/caixa.telas.ts";

export default defineConfig({
  testDir: "tests/telas",
  testMatch: "**/*.telas.ts",
  forbidOnly: true,
  retries: 0,
  reporter: "list",
  use: { baseURL: "http://localhost:3100", locale: "pt-BR", timezoneId: "America/Recife" },
  projects: [
    { name: "computador", testIgnore: [LARGURAS, CAIXA], use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } } },
    { name: "celular", testIgnore: [LARGURAS, CAIXA], use: { ...devices["Pixel 7"] } },
    // A loja tem um caixa só, e os testes de OS precisam dele aberto: este fecha, então roda sozinho.
    { name: "caixa", testMatch: CAIXA, dependencies: ["computador", "celular"], use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } } },
    { name: "caixa-celular", testMatch: CAIXA, dependencies: ["caixa"], use: { ...devices["Pixel 7"] } },
    // Muda as lojas do usuário de teste, então espera os outros terminarem.
    { name: "larguras", testMatch: LARGURAS, dependencies: ["caixa-celular"], use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: { command: "npx next start -p 3100", url: "http://localhost:3100/entrar", reuseExistingServer: true },
});
