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

## Testar as telas

Sobe um Supabase completo no Docker, com dados fictícios, e percorre as telas no
navegador (computador, celular e várias larguras):

```bash
npm run banco:local && npm run banco:exemplo
```

```bash
npm run build && npm run test:telas
```

`banco:exemplo` apaga os dados locais antes de criar os novos e escreve o
`.env.local`. Entre com `ana@exemplo.test` e `senha-de-teste`.

## Antes de usar com clientes de verdade

- No painel do Supabase, em Authentication, **desligue o cadastro de novos usuários**
  e crie os acessos por convite. Com ele ligado, qualquer pessoa cria conta e loja
  (sem ver as outras lojas).
- O primeiro usuário cadastra a loja ao entrar. Para incluir os demais, por enquanto:
  `insert into membros (loja_id, usuario_id, nome) values (...)`.
- Sirva o sistema só por HTTPS: o cookie da sessão não é enviado sem ele.

## Publicar

A versão de teste fica em `sistema.seusitepe.com.br` (Hostinger, app Node.js 22) com o
projeto `assistencia-tecnica-teste` do Supabase. Nada é publicado sozinho a cada push.

O build usa `next build --webpack` porque o Linux da Hostinger é antigo demais para o
Turbopack; o CI usa o mesmo comando. O pacote é o `git archive` do commit, e as duas
variáveis do `.env.example` ficam nas configurações do site.

## Rodar o sistema

Copie `.env.example` para `.env.local`, preencha com os dados do projeto Supabase e
rode `npm run dev`.
