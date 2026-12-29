"use client";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Girando } from "@/app/_ui/espera";
import type { Filtro } from "@/modules/ordem-servico/regras";

/** Busca enquanto digita, dentro do filtro que a pessoa escolheu (se escolheu um). */
export function CampoDeBusca({ inicial, filtro }: { inicial: string; filtro: Filtro | null }) {
  const caminho = usePathname();
  const router = useRouter();
  const [texto, setTexto] = useState(inicial);
  const [enviado, setEnviado] = useState(inicial);
  const [visto, setVisto] = useState(inicial);
  const [buscando, iniciar] = useTransition();
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => { clearTimeout(espera.current); }, []);

  // O endereço mudou sem passar por aqui (menu, voltar): o campo acompanha.
  if (inicial !== visto && !buscando) {
    setVisto(inicial);
    if (inicial !== enviado) {
      setTexto(inicial);
      setEnviado(inicial);
    }
  }

  function buscar(valor: string) {
    clearTimeout(espera.current);
    const busca = valor.trim();
    setEnviado(busca);
    const query = new URLSearchParams({ ...(busca ? { busca } : {}), ...(filtro ? { filtro } : {}) }).toString();
    iniciar(() => {
      router.replace((query ? `${caminho}?${query}` : caminho) as Route, { scroll: false });
    });
  }

  return (
    <form
      role="search"
      className="busca"
      onSubmit={(e) => {
        e.preventDefault();
        // Do campo, e não do estado: pode ter sido digitado antes de a página carregar.
        const valor = new FormData(e.currentTarget).get("busca");
        if (typeof valor !== "string") return;
        setTexto(valor);
        buscar(valor);
      }}
    >
      <label className="campo">
        <span>
          Buscar <Girando ativo={buscando} />
        </span>
        <input
          type="search"
          name="busca"
          value={texto}
          maxLength={100}
          placeholder="Número, cliente, telefone ou aparelho"
          autoComplete="off"
          onChange={(e) => {
            const valor = e.target.value;
            setTexto(valor);
            clearTimeout(espera.current);
            espera.current = setTimeout(() => { buscar(valor); }, 250);
          }}
        />
      </label>
    </form>
  );
}
