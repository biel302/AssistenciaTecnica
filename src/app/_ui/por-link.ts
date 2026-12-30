"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Resultado } from "@/modules/avisos";

const ouvir = (avisar: () => void) => {
  window.addEventListener("hashchange", avisar);
  return () => { window.removeEventListener("hashchange", avisar); };
};

type Conferencia<T> = { estado: "conferindo" } | { estado: "recusado"; codigo: string; aviso: string } | { estado: "pronto"; link: T };

/**
 * O segredo do link vem depois do #: o navegador não o envia ao servidor ao abrir a página,
 * então ele não fica em registros de acesso nem é gasto pela prévia do WhatsApp.
 */
export function useLink<T>(conferir: (token: string) => Promise<Resultado<T>>) {
  const token = useSyncExternalStore(ouvir, () => window.location.hash.slice(1), () => null);
  const [lido, setLido] = useState<{ token: string; conferencia: Conferencia<T> } | null>(null);
  useEffect(() => {
    if (token === null) return;
    let valendo = true;
    const guardar = (conferencia: Conferencia<T>) => { if (valendo) setLido({ token, conferencia }); };
    conferir(token).then(
      (r) => { guardar(r.ok ? { estado: "pronto", link: r.valor } : { estado: "recusado", codigo: r.codigo, aviso: r.aviso }); },
      () => { guardar({ estado: "recusado", codigo: "rede", aviso: "Sem resposta do servidor. Confira a internet e recarregue a página." }); },
    );
    return () => { valendo = false; };
  }, [token, conferir]);
  const conferencia: Conferencia<T> = lido !== null && lido.token === token ? lido.conferencia : { estado: "conferindo" };
  return { token: token ?? "", conferencia };
}
