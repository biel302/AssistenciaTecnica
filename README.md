# Assistência Técnica

Ordens de serviço e caixa para lojas de assistência técnica.

## Rodar as verificações

Os testes criam e apagam bancos próprios em um Postgres descartável:

```bash
docker run -d --name assistencia-teste -e POSTGRES_PASSWORD=postgres -p 54329:5432 postgres:17
```

```bash
npm ci && npm run verificar
```

Para usar outro servidor, defina `TESTE_DATABASE_URL`. Nunca aponte para um banco
com dados reais.

## Rodar o sistema

Copie `.env.example` para `.env.local`, preencha com os dados do projeto Supabase e
rode `npm run dev`.
