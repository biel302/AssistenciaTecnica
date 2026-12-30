const DESENHOS = {
  os: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h3",
  caixa: "M3 7h18v13H3zM3 12h18M7 16h4M7 7V4h10v3",
  clientes: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-3.5 3.5-5.5 8-5.5s8 2 8 5.5",
  ajustes: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  mais: "M12 5v14M5 12h14",
  voltar: "M15 5l-7 7 7 7",
  sair: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9",
  troca: "M4 8h15l-4-4M20 16H5l4 4",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  relogio: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  chave:
    "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
  certo: "M5 13l4 4L19 7",
  certoDuplo: "M3 12l4 4 8-9M12 16l1 1 8-10",
  traco: "M6 12h12",
  exclamacao: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v6M12 16.5v.5",
  xis: "M6 6l12 12M18 6L6 18",
  inicio: "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6",
  seguir: "M9 5l7 7-7 7",
  alerta: "M12 4L2.5 20h19zM12 10v5M12 17.4v.1",
  dica: "M9 18h6M10 21h4M8.5 15c-1.6-1.2-2.5-2.8-2.5-5a6 6 0 0 1 12 0c0 2.2-.9 3.8-2.5 5z",
  calendario: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  dinheiro: "M3 6h18v12H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 9.5v.1M18 14.5v.1",
  equipe: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 19c0-3 2.8-4.8 6.5-4.8s6.5 1.8 6.5 4.8M16 4.6a3.5 3.5 0 0 1 0 6M18 14.8c2.2.7 3.5 2.200 3.500 4.200",
  loja: "M4 10v10h16V10M3 9l2-5h14l2 5M3 9c0 3 4.500 3 4.500 0 0 3 4.500 3 4.500 0 0 3 4.500 3 4.500 0 0 3 4.500 3 4.500 0M10 20v-5h4v5",
  cadeado: "M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3",
} as const;

export type NomeDeIcone = keyof typeof DESENHOS;

export function Icone({ nome, tamanho = 18 }: { nome: NomeDeIcone; tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={DESENHOS[nome]} />
    </svg>
  );
}
