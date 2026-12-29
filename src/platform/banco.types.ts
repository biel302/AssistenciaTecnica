export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      caixas: {
        Row: {
          aberto_em: string
          aberto_por: string
          fechado_em: string | null
          fechado_por: string | null
          id: string
          loja_id: string
        }
        ComputedFields: never
        Insert: {
          aberto_em?: string
          aberto_por?: string
          fechado_em?: string | null
          fechado_por?: string | null
          id?: string
          loja_id: string
        }
        Update: {
          aberto_em?: string
          aberto_por?: string
          fechado_em?: string | null
          fechado_por?: string | null
          id?: string
          loja_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "caixas_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_itens: {
        Row: {
          item: string
          ordem: number
          tipo_aparelho: Database["public"]["Enums"]["tipo_aparelho"]
        }
        ComputedFields: never
        Insert: {
          item: string
          ordem: number
          tipo_aparelho: Database["public"]["Enums"]["tipo_aparelho"]
        }
        Update: {
          item?: string
          ordem?: number
          tipo_aparelho?: Database["public"]["Enums"]["tipo_aparelho"]
        }
        Relationships: []
      }
      clientes: {
        Row: {
          cpf_cnpj: string | null
          criado_em: string
          email: string | null
          id: string
          loja_id: string
          nome: string
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          cpf_cnpj?: string | null
          criado_em?: string
          email?: string | null
          id?: string
          loja_id: string
          nome: string
          telefone?: string | null
        }
        Update: {
          cpf_cnpj?: string | null
          criado_em?: string
          email?: string | null
          id?: string
          loja_id?: string
          nome?: string
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clientes_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      contagens: {
        Row: {
          caixa_id: string
          contado_centavos: number
          forma: Database["public"]["Enums"]["forma_pagamento"]
          loja_id: string
        }
        ComputedFields: never
        Insert: {
          caixa_id: string
          contado_centavos: number
          forma: Database["public"]["Enums"]["forma_pagamento"]
          loja_id: string
        }
        Update: {
          caixa_id?: string
          contado_centavos?: number
          forma?: Database["public"]["Enums"]["forma_pagamento"]
          loja_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contagens_loja_id_caixa_id_fkey"
            columns: ["loja_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "contagens_loja_id_caixa_id_fkey"
            columns: ["loja_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas_lista"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "contagens_loja_id_caixa_id_fkey"
            columns: ["loja_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "conferencia_do_caixa"
            referencedColumns: ["loja_id", "caixa_id"]
          },
        ]
      }
      lancamentos: {
        Row: {
          caixa_id: string
          criado_em: string
          criado_por: string
          estorna_id: string | null
          forma: Database["public"]["Enums"]["forma_pagamento"]
          id: string
          loja_id: string
          motivo: string
          os_id: string | null
          tipo: Database["public"]["Enums"]["tipo_lancamento"]
          valor_centavos: number
        }
        ComputedFields: never
        Insert: {
          caixa_id: string
          criado_em?: string
          criado_por?: string
          estorna_id?: string | null
          forma: Database["public"]["Enums"]["forma_pagamento"]
          id?: string
          loja_id: string
          motivo: string
          os_id?: string | null
          tipo: Database["public"]["Enums"]["tipo_lancamento"]
          valor_centavos: number
        }
        Update: {
          caixa_id?: string
          criado_em?: string
          criado_por?: string
          estorna_id?: string | null
          forma?: Database["public"]["Enums"]["forma_pagamento"]
          id?: string
          loja_id?: string
          motivo?: string
          os_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_lancamento"]
          valor_centavos?: number
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_loja_id_caixa_id_fkey"
            columns: ["loja_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_caixa_id_fkey"
            columns: ["loja_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas_lista"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_caixa_id_fkey"
            columns: ["loja_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "conferencia_do_caixa"
            referencedColumns: ["loja_id", "caixa_id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_estorna_id_fkey"
            columns: ["loja_id", "estorna_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_estorna_id_fkey"
            columns: ["loja_id", "estorna_id"]
            isOneToOne: false
            referencedRelation: "lancamentos_lista"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "os_lista"
            referencedColumns: ["loja_id", "id"]
          },
        ]
      }
      lojas: {
        Row: {
          cpf_cnpj: string | null
          criada_em: string
          endereco: string | null
          id: string
          nome: string
          telefone: string | null
          ultimo_numero_os: number
        }
        ComputedFields: never
        Insert: {
          cpf_cnpj?: string | null
          criada_em?: string
          endereco?: string | null
          id?: string
          nome: string
          telefone?: string | null
          ultimo_numero_os?: number
        }
        Update: {
          cpf_cnpj?: string | null
          criada_em?: string
          endereco?: string | null
          id?: string
          nome?: string
          telefone?: string | null
          ultimo_numero_os?: number
        }
        Relationships: []
      }
      membros: {
        Row: {
          loja_id: string
          nome: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          loja_id: string
          nome: string
          usuario_id: string
        }
        Update: {
          loja_id?: string
          nome?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membros_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      ordens_servico: {
        Row: {
          aberta_em: string
          aberta_por: string
          acessorios: string | null
          cliente_id: string
          cliente_nome_na_retirada: string | null
          garantia_ate: string | null
          garantia_dias: number
          id: string
          loja_id: string
          modelo: string
          motivo_situacao: string | null
          numero: number
          numero_serie: string | null
          prazo: string | null
          relato: string
          retirado_em: string | null
          situacao: Database["public"]["Enums"]["situacao_os"]
          tipo_aparelho: Database["public"]["Enums"]["tipo_aparelho"]
        }
        ComputedFields: never
        Insert: {
          aberta_em?: string
          aberta_por?: string
          acessorios?: string | null
          cliente_id: string
          cliente_nome_na_retirada?: string | null
          garantia_ate?: never
          garantia_dias?: number
          id?: string
          loja_id: string
          modelo: string
          motivo_situacao?: string | null
          numero: number
          numero_serie?: string | null
          prazo?: string | null
          relato: string
          retirado_em?: string | null
          situacao?: Database["public"]["Enums"]["situacao_os"]
          tipo_aparelho: Database["public"]["Enums"]["tipo_aparelho"]
        }
        Update: {
          aberta_em?: string
          aberta_por?: string
          acessorios?: string | null
          cliente_id?: string
          cliente_nome_na_retirada?: string | null
          garantia_ate?: never
          garantia_dias?: number
          id?: string
          loja_id?: string
          modelo?: string
          motivo_situacao?: string | null
          numero?: number
          numero_serie?: string | null
          prazo?: string | null
          relato?: string
          retirado_em?: string | null
          situacao?: Database["public"]["Enums"]["situacao_os"]
          tipo_aparelho?: Database["public"]["Enums"]["tipo_aparelho"]
        }
        Relationships: [
          {
            foreignKeyName: "ordens_servico_loja_id_cliente_id_fkey"
            columns: ["loja_id", "cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "ordens_servico_loja_id_cliente_id_fkey"
            columns: ["loja_id", "cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes_busca"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "ordens_servico_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      os_checklist: {
        Row: {
          item: string
          loja_id: string
          momento: Database["public"]["Enums"]["momento_checklist"]
          os_id: string
          resultado: Database["public"]["Enums"]["resultado_teste"]
          tipo_aparelho: Database["public"]["Enums"]["tipo_aparelho"]
        }
        ComputedFields: never
        Insert: {
          item: string
          loja_id: string
          momento: Database["public"]["Enums"]["momento_checklist"]
          os_id: string
          resultado?: Database["public"]["Enums"]["resultado_teste"]
          tipo_aparelho: Database["public"]["Enums"]["tipo_aparelho"]
        }
        Update: {
          item?: string
          loja_id?: string
          momento?: Database["public"]["Enums"]["momento_checklist"]
          os_id?: string
          resultado?: Database["public"]["Enums"]["resultado_teste"]
          tipo_aparelho?: Database["public"]["Enums"]["tipo_aparelho"]
        }
        Relationships: [
          {
            foreignKeyName: "os_checklist_loja_id_os_id_tipo_aparelho_fkey"
            columns: ["loja_id", "os_id", "tipo_aparelho"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["loja_id", "id", "tipo_aparelho"]
          },
          {
            foreignKeyName: "os_checklist_loja_id_os_id_tipo_aparelho_fkey"
            columns: ["loja_id", "os_id", "tipo_aparelho"]
            isOneToOne: false
            referencedRelation: "os_lista"
            referencedColumns: ["loja_id", "id", "tipo_aparelho"]
          },
          {
            foreignKeyName: "os_checklist_tipo_aparelho_item_fkey"
            columns: ["tipo_aparelho", "item"]
            isOneToOne: false
            referencedRelation: "checklist_itens"
            referencedColumns: ["tipo_aparelho", "item"]
          },
        ]
      }
      os_correcoes: {
        Row: {
          antes: string | null
          campo: string
          depois: string | null
          em: string
          id: number
          loja_id: string
          os_id: string
          por: string
        }
        ComputedFields: never
        Insert: {
          antes?: string | null
          campo: string
          depois?: string | null
          em?: string
          id?: never
          loja_id: string
          os_id: string
          por?: string
        }
        Update: {
          antes?: string | null
          campo?: string
          depois?: string | null
          em?: string
          id?: never
          loja_id?: string
          os_id?: string
          por?: string
        }
        Relationships: [
          {
            foreignKeyName: "os_correcoes_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "os_correcoes_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "os_lista"
            referencedColumns: ["loja_id", "id"]
          },
        ]
      }
      os_historico: {
        Row: {
          em: string
          id: number
          loja_id: string
          motivo: string | null
          os_id: string
          por: string | null
          retirada: boolean
          situacao: Database["public"]["Enums"]["situacao_os"]
        }
        ComputedFields: never
        Insert: {
          em?: string
          id?: never
          loja_id: string
          motivo?: string | null
          os_id: string
          por?: string | null
          retirada?: boolean
          situacao: Database["public"]["Enums"]["situacao_os"]
        }
        Update: {
          em?: string
          id?: never
          loja_id?: string
          motivo?: string | null
          os_id?: string
          por?: string | null
          retirada?: boolean
          situacao?: Database["public"]["Enums"]["situacao_os"]
        }
        Relationships: [
          {
            foreignKeyName: "os_historico_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "os_historico_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "os_lista"
            referencedColumns: ["loja_id", "id"]
          },
        ]
      }
      os_itens: {
        Row: {
          criado_em: string
          criado_por: string
          descricao: string
          id: string
          loja_id: string
          os_id: string
          removido_em: string | null
          removido_por: string | null
          tipo: Database["public"]["Enums"]["tipo_item"]
          valor_centavos: number
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string
          descricao: string
          id?: string
          loja_id: string
          os_id: string
          removido_em?: string | null
          removido_por?: string | null
          tipo: Database["public"]["Enums"]["tipo_item"]
          valor_centavos: number
        }
        Update: {
          criado_em?: string
          criado_por?: string
          descricao?: string
          id?: string
          loja_id?: string
          os_id?: string
          removido_em?: string | null
          removido_por?: string | null
          tipo?: Database["public"]["Enums"]["tipo_item"]
          valor_centavos?: number
        }
        Relationships: [
          {
            foreignKeyName: "os_itens_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "os_itens_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "os_lista"
            referencedColumns: ["loja_id", "id"]
          },
        ]
      }
      os_senhas: {
        Row: {
          loja_id: string
          os_id: string
          senha: string
        }
        ComputedFields: never
        Insert: {
          loja_id: string
          os_id: string
          senha: string
        }
        Update: {
          loja_id?: string
          os_id?: string
          senha?: string
        }
        Relationships: [
          {
            foreignKeyName: "os_senhas_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: true
            referencedRelation: "ordens_servico"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "os_senhas_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: true
            referencedRelation: "os_lista"
            referencedColumns: ["loja_id", "id"]
          },
        ]
      }
      os_transicoes: {
        Row: {
          de: Database["public"]["Enums"]["situacao_os"]
          exige_motivo: boolean
          para: Database["public"]["Enums"]["situacao_os"]
        }
        ComputedFields: never
        Insert: {
          de: Database["public"]["Enums"]["situacao_os"]
          exige_motivo: boolean
          para: Database["public"]["Enums"]["situacao_os"]
        }
        Update: {
          de?: Database["public"]["Enums"]["situacao_os"]
          exige_motivo?: boolean
          para?: Database["public"]["Enums"]["situacao_os"]
        }
        Relationships: []
      }
    }
    Views: {
      caixas_lista: {
        Row: {
          aberto_em: string | null
          aberto_por_nome: string | null
          confere: boolean | null
          diferenca_centavos: number | null
          fechado_em: string | null
          fechado_por_nome: string | null
          id: string | null
          loja_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "caixas_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes_busca: {
        Row: {
          busca: string | null
          id: string | null
          loja_id: string | null
          nome: string | null
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          busca?: never
          id?: string | null
          loja_id?: string | null
          nome?: string | null
          telefone?: string | null
        }
        Update: {
          busca?: never
          id?: string | null
          loja_id?: string | null
          nome?: string | null
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clientes_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      conferencia_do_caixa: {
        Row: {
          caixa_id: string | null
          contado_centavos: number | null
          diferenca_centavos: number | null
          esperado_centavos: number | null
          forma: Database["public"]["Enums"]["forma_pagamento"] | null
          loja_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "caixas_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      lancamentos_lista: {
        Row: {
          caixa_id: string | null
          criado_em: string | null
          estornado: boolean | null
          forma: Database["public"]["Enums"]["forma_pagamento"] | null
          id: string | null
          loja_id: string | null
          motivo: string | null
          os_id: string | null
          os_numero: number | null
          por_nome: string | null
          tipo: Database["public"]["Enums"]["tipo_lancamento"] | null
          valor_centavos: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "lancamentos_loja_id_caixa_id_fkey"
            columns: ["loja_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_caixa_id_fkey"
            columns: ["loja_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas_lista"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_caixa_id_fkey"
            columns: ["loja_id", "caixa_id"]
            isOneToOne: false
            referencedRelation: "conferencia_do_caixa"
            referencedColumns: ["loja_id", "caixa_id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["loja_id", "id"]
          },
          {
            foreignKeyName: "lancamentos_loja_id_os_id_fkey"
            columns: ["loja_id", "os_id"]
            isOneToOne: false
            referencedRelation: "os_lista"
            referencedColumns: ["loja_id", "id"]
          },
        ]
      }
      os_contagem: {
        Row: {
          loja_id: string | null
          na_loja: boolean | null
          situacao: Database["public"]["Enums"]["situacao_os"] | null
          total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ordens_servico_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
      os_historico_lista: {
        Row: {
          antes: string | null
          campo: string | null
          chave: string | null
          depois: string | null
          em: string | null
          loja_id: string | null
          motivo: string | null
          os_id: string | null
          por: string | null
          por_nome: string | null
          retirada: boolean | null
          situacao: Database["public"]["Enums"]["situacao_os"] | null
        }
        ComputedFields: never
        Relationships: []
      }
      os_lista: {
        Row: {
          aberta_em: string | null
          acessorios: string | null
          busca: string | null
          cliente_id: string | null
          cliente_nome: string | null
          cliente_telefone: string | null
          dias_na_loja: number | null
          garantia_ate: string | null
          garantia_dias_restantes: number | null
          id: string | null
          loja_id: string | null
          modelo: string | null
          motivo_situacao: string | null
          numero: number | null
          numero_serie: string | null
          prazo: string | null
          prazo_dias_restantes: number | null
          relato: string | null
          retirado_em: string | null
          situacao: Database["public"]["Enums"]["situacao_os"] | null
          tipo_aparelho: Database["public"]["Enums"]["tipo_aparelho"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ordens_servico_loja_id_fkey"
            columns: ["loja_id"]
            isOneToOne: false
            referencedRelation: "lojas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      abrir_caixa: {
        Args: { p_fundo_centavos: number; p_loja_id: string }
        Returns: string
      }
      abrir_os: {
        Args: {
          p_acessorios?: string
          p_cliente_id?: string
          p_cliente_nome?: string
          p_cliente_telefone?: string
          p_id?: string
          p_loja_id: string
          p_modelo: string
          p_numero_serie?: string
          p_prazo?: string
          p_relato: string
          p_senha?: string
          p_testes?: Json
          p_tipo_aparelho: Database["public"]["Enums"]["tipo_aparelho"]
        }
        Returns: {
          id: string
          numero: number
        }[]
      }
      adicionar_item_os: {
        Args: {
          p_descricao: string
          p_loja_id: string
          p_os_id: string
          p_tipo: Database["public"]["Enums"]["tipo_item"]
          p_valor_centavos: number
        }
        Returns: string
      }
      corrigir_os: {
        Args: {
          p_acessorios?: string
          p_cliente_nome?: string
          p_cliente_telefone?: string
          p_loja_id: string
          p_modelo?: string
          p_numero_serie?: string
          p_os_id: string
          p_prazo?: string
          p_relato?: string
          p_senha?: string
        }
        Returns: undefined
      }
      criar_loja: {
        Args: { p_nome: string; p_seu_nome: string }
        Returns: string
      }
      estornar_lancamento: {
        Args: { p_lancamento_id: string; p_loja_id: string; p_motivo: string }
        Returns: string
      }
      fechar_caixa: {
        Args: { p_contado: Json; p_loja_id: string }
        Returns: string
      }
      lancar_no_caixa: {
        Args: {
          p_forma: Database["public"]["Enums"]["forma_pagamento"]
          p_id?: string
          p_loja_id: string
          p_motivo: string
          p_tipo: Database["public"]["Enums"]["tipo_lancamento"]
          p_valor_centavos: number
        }
        Returns: string
      }
      mudar_situacao_os: {
        Args: {
          p_loja_id: string
          p_motivo?: string
          p_os_id: string
          p_para: Database["public"]["Enums"]["situacao_os"]
        }
        Returns: undefined
      }
      receber_os: {
        Args: {
          p_forma: Database["public"]["Enums"]["forma_pagamento"]
          p_id?: string
          p_loja_id: string
          p_os_id: string
          p_valor_centavos: number
        }
        Returns: string
      }
      registrar_retirada_os: {
        Args: { p_loja_id: string; p_os_id: string }
        Returns: undefined
      }
      registrar_teste_os: {
        Args: {
          p_item: string
          p_loja_id: string
          p_momento: Database["public"]["Enums"]["momento_checklist"]
          p_os_id: string
          p_resultado: Database["public"]["Enums"]["resultado_teste"]
        }
        Returns: undefined
      }
      remover_item_os: {
        Args: { p_item_id: string; p_loja_id: string }
        Returns: undefined
      }
    }
    Enums: {
      forma_pagamento:
        | "dinheiro"
        | "cartao_credito"
        | "cartao_debito"
        | "link_pagamento"
        | "pix"
      momento_checklist: "entrada" | "saida"
      resultado_teste: "nao_testado" | "funciona" | "defeito"
      situacao_os:
        | "aberta"
        | "aguardando_aprovacao"
        | "em_reparo"
        | "pronta"
        | "entregue"
        | "nao_aprovada"
        | "sem_solucao"
        | "cancelada"
      tipo_aparelho: "celular" | "tablet" | "notebook" | "desktop" | "outro"
      tipo_item: "peca" | "servico"
      tipo_lancamento: "abertura" | "entrada" | "saida" | "estorno"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      forma_pagamento: [
        "dinheiro",
        "cartao_credito",
        "cartao_debito",
        "link_pagamento",
        "pix",
      ],
      momento_checklist: ["entrada", "saida"],
      resultado_teste: ["nao_testado", "funciona", "defeito"],
      situacao_os: [
        "aberta",
        "aguardando_aprovacao",
        "em_reparo",
        "pronta",
        "entregue",
        "nao_aprovada",
        "sem_solucao",
        "cancelada",
      ],
      tipo_aparelho: ["celular", "tablet", "notebook", "desktop", "outro"],
      tipo_item: ["peca", "servico"],
      tipo_lancamento: ["abertura", "entrada", "saida", "estorno"],
    },
  },
} as const
