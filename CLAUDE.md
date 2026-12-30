# Assistência Técnica

Sistema web para lojas de assistência técnica: ordens de serviço e caixa.
Next.js, TypeScript e Supabase (Postgres). Textos e nomes de domínio em português.

`npm run verificar` roda tudo o que o CI roda, menos o build. Precisa de um
Postgres descartável; veja o README. `npm run test:telas` percorre as telas no navegador.

## Onde cada coisa fica

- `supabase/migrations`: as regras de negócio que não podem ser violadas
  (saldo, situação da OS, garantia, separação entre lojas).
- `supabase/functions/acesso`: único lugar com a chave de serviço, que ignora a separação
  entre lojas. Só age com um link que o banco aceitou.
- `src/modules/<nome>`: a entrada pública de cada assunto; o interior fica em `lib/`.
- `src/platform`: acesso ao banco com a sessão do usuário.
- `src/app`: telas. Chamam módulos, nunca o banco. Recusa nova no banco
  (`raise exception 'codigo'`) ganha texto em `src/modules/avisos`.

Migração já aplicada em um projeto Supabase não se edita: crie outra. Depois de
mudar o banco, rode `npm run banco:tipos`.

## Vocabulário

- **Situação**: em que ponto a OS está. Não use "status".
- **Dias na loja**: da abertura até a retirada do aparelho.
- **Prazo**: dia prometido ao cliente para o conserto ficar pronto. Não é a garantia.
- **Garantia**: conta da entrega, nunca da abertura.
- **Retirada**: o aparelho saiu da loja, com ou sem conserto. **Entregue**: saiu consertado.
- **Estorno**: lançamento contrário que anula outro. Lançamento não se edita nem apaga.
- **Baixa**: desistir de receber o que falta de uma OS entregue. Não é estorno e não mexe no caixa.
- **Dono**, **Gerente**, **Atendente** e **Técnico**: papéis na loja, do que pode mais para o que pode menos; cada um pode tudo o que o seguinte pode. **Administração**: quem libera lojas, sem ver o interior delas.

## Como trabalhar aqui

- Ao corrigir um bug ou receber uma correção do usuário: ache a causa raiz, busque
  outras ocorrências e proponha a proteção mais forte viável, nesta ordem: API ou
  tipos que impeçam o erro, lint no CI, teste, instrução neste arquivo. Se não
  valer a pena automatizar, diga por quê em uma frase.
- Antes de mudar mais de um módulo: verifique onde a responsabilidade deve ficar,
  se cria dependência nova, se já existe solução e qual é a forma mais simples.
- No resumo final, destaque decisões de arquitetura, trade-offs e riscos, em vez de
  descrever o diff.
- Regra, tipo ou teste não se enfraquece para o CI passar. Se a regra estiver
  errada, mostre o caso ao usuário e mude-a em um commit próprio.
- Estas instruções valem mais que as skills em `.claude/skills`.
