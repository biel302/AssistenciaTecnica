// Cada pasta em src/modules é um módulo: os arquivos na raiz dela são a entrada
// pública; qualquer subpasta (lib/) é privada.
const M = "src/modules";
const INTERNO = `^${M}/[^/]+/[^/]+/`;

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "modulo-so-pela-entrada",
      comment:
        "Motivo: quem importa o interior de um módulo pula as regras dele (caixa, OS). Alternativa: importe de src/modules/<nome>/index.ts e, se faltar algo, exporte lá.",
      severity: "error",
      from: { pathNot: `^${M}/` },
      to: { path: INTERNO },
    },
    {
      name: "modulo-nao-invade-outro",
      comment:
        "Motivo: um módulo que usa o interior de outro quebra quando o outro muda. Alternativa: importe a entrada pública do outro módulo.",
      severity: "error",
      from: { path: `^${M}/([^/]+)/` },
      to: { path: INTERNO, pathNot: `^${M}/$1/` },
    },
    {
      name: "tela-nao-acessa-banco",
      comment:
        "Motivo: consulta na tela espalha regra de negócio e escapa das proteções. Alternativa: crie ou use uma função na entrada de um módulo em src/modules.",
      severity: "error",
      from: { path: "^src/", pathNot: `^(${M}|src/platform)/` },
      to: { path: "^src/platform/|node_modules/@supabase/" },
    },
    {
      name: "supabase-so-na-plataforma",
      comment:
        "Motivo: um cliente criado fora de src/platform pode usar a chave errada e furar a separação entre lojas. Alternativa: use bancoDaSessao() de src/platform/banco.ts.",
      severity: "error",
      from: { path: `^${M}/` },
      to: { path: "node_modules/@supabase/" },
    },
    {
      name: "dependencia-aponta-para-baixo",
      comment:
        "Motivo: as camadas são app -> modules -> platform. Alternativa: mova o código compartilhado para a camada de baixo.",
      severity: "error",
      from: { path: `^(src/platform|${M})/` },
      to: { path: "^src/app/" },
    },
    {
      name: "plataforma-nao-conhece-modulos",
      comment:
        "Motivo: a plataforma serve a todos os módulos e não pode depender de um. Alternativa: receba o que precisa por parâmetro.",
      severity: "error",
      from: { path: "^src/platform/" },
      to: { path: `^${M}/` },
    },
    {
      name: "sem-ciclo",
      comment:
        "Motivo: em um ciclo, nenhum dos arquivos pode ser entendido ou mudado sozinho. Alternativa: extraia a parte comum para um módulo do qual os dois dependam.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: { extensions: [".ts", ".tsx", ".js", ".mjs", ".json"] },
  },
};
