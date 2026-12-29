import next from "@next/eslint-plugin-next";
import hooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

const testePulado = {
  selector:
    "MemberExpression[object.name=/^(it|test|describe)$/][property.name=/^(skip|only|todo|skipIf|runIf|fails)$/]",
  message:
    "Teste pulado passa no CI sem verificar nada. Conserte o teste ou apague-o explicando o motivo no commit.",
};

// O cliente do Supabase não lança erro: devolve { error }, e quem esquece de
// olhar segue em frente como se tivesse gravado.
const erroDoBancoIgnorado = {
  selector:
    ":matches(AwaitExpression, ReturnStatement, VariableDeclarator, ArrowFunctionExpression > CallExpression.body):has(CallExpression[callee.property.name=/^(from|rpc)$/]:not([callee.object.name=/^(Array|Buffer|Object)$/])):not(:has(CallExpression[callee.property.name='throwOnError']))",
  message:
    "Sem .throwOnError() uma falha do banco vira { error } e o código segue como se tivesse gravado. Termine a chamada com .throwOnError().",
};

const dinheiroQuebrado = {
  selector:
    ":matches(CallExpression[callee.name='parseFloat'], CallExpression[callee.property.name=/^(parseFloat|toFixed)$/])",
  message:
    "Ponto flutuante perde centavos (0.1 + 0.2). Leia com lerReais() e mostre com escreverReais(), de src/modules/dinheiro.",
};

export default defineConfig(
  globalIgnores(["test-results/**", ".next/", ".claude/", "next-env.d.ts", "src/platform/banco.types.ts"]),
  {
    // Comentário eslint-disable não tem efeito: regra errada se corrige aqui, à vista.
    linterOptions: { noInlineConfig: true },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { "@next/next": next, "react-hooks": hooks },
    rules: {
      ...next.configs.recommended.rules,
      ...next.configs["core-web-vitals"].rules,
      ...hooks.configs.recommended.rules,
      "@typescript-eslint/no-floating-promises": ["error", { checkThenables: true, ignoreVoid: false }],
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { considerDefaultExhaustiveForUnions: false },
      ],
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true },
      ],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "no-restricted-syntax": ["error", testePulado, erroDoBancoIgnorado, dinheiroQuebrado],
    },
  },
);
