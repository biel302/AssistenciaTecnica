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
`.env.local`. Entre com `ana@exemplo.test` (dona), `gil@exemplo.test`
(gerente), `beto@exemplo.test` (atendente), `teo@exemplo.test` (técnico) ou `operador@exemplo.test` (administração), senha `senha-de-teste`.

## Quem entra e como

- **Administração**: quem libera lojas. É uma linha em `privado.administradores`, posta à
  mão no editor SQL do Supabase: `insert into privado.administradores values ('<id do usuário>')`.
  Abre `/administracao`, convida lojas novas e gera link de senha para um dono. Não vê
  clientes, OS nem caixa das lojas dos outros.

Dentro da loja, os papéis são uma escada: cada um pode tudo o que o de baixo pode.

- **Dono**: nasce do convite de loja nova. Muda os dados da loja, escolhe o papel de cada
  pessoa, convida gerentes e gera link de senha nova para a equipe.
- **Gerente**: estorna, dá baixa em dívida, convida e remove atendentes e técnicos.
- **Atendente**: abre e entrega OS, cadastra clientes, recebe e cuida do caixa.
- **Técnico**: atualiza situação, checklist, fotos, peças e serviços. Não vê o dinheiro da
  loja. Do cliente, só o nome e o telefone que estão na OS.

O banco impede (`privado.exigir_papel`) e `src/modules/acesso/papeis.ts` decide o que a tela
mostra; `tests/banco/papeis.test.ts` confere, papel por papel, que os dois concordam.

Não há e-mail automático: os links são enviados por quem convida. A senha de um administrador
se recupera no painel do Supabase.

## Antes de usar com clientes de verdade

No painel do Supabase, em Authentication:

- deixe **desligado o cadastro de novos usuários** (as contas nascem dos convites);
- exija 8 caracteres na senha e a senha atual para trocá-la (não ligue exigências além
  dessas: a senha recusada por elas gastaria o link de senha nova);
- aumente o limite de tentativas de entrada por IP: todas saem do IP da Hostinger.

Sirva o sistema só por HTTPS: o cookie da sessão não é enviado sem ele. O plano gratuito do
Supabase não tem cópia de segurança e pausa sem uso; passe para o pago antes.

## Publicar

A versão de teste fica em `sistema.seusitepe.com.br` (Hostinger, app Node.js 22) com o
projeto `assistencia-tecnica-teste` do Supabase. Nada é publicado sozinho a cada push.

O build usa `next build --webpack` porque o Linux da Hostinger é antigo demais para o
Turbopack; o CI usa o mesmo comando. O pacote é o `git archive` do commit, e as duas
variáveis do `.env.example` ficam nas configurações do site.

A ordem é: migrações, Edge Function `acesso` (`supabase/functions/acesso`, com a conferência
de JWT desligada, porque quem usa um convite ainda não tem sessão) e por fim o site.

## Rodar o sistema

Copie `.env.example` para `.env.local`, preencha com os dados do projeto Supabase e
rode `npm run dev`.
