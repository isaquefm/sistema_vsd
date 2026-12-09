# DER — Diagrama Entidade-Relacionamento

Corresponde a `database/schema.sql`. PK = chave primária, FK = chave estrangeira, UK = única.

```mermaid
erDiagram
    SETORES ||--o{ USUARIOS : "lota"
    USUARIOS |o--o{ SETORES : "gerencia"
    USUARIOS |o--o{ USUARIOS : "é gestor de"
    USUARIOS ||--o{ VIAGENS : "solicita"
    PROJETOS ||--o{ VIAGENS : "custeia"
    VIAGENS ||--|{ TRECHOS : "tem"
    VIAGENS ||--o{ RESERVAS : "tem"
    VIAGENS ||--o{ DESPESAS : "tem"
    CATEGORIAS ||--o{ DESPESAS : "classifica"
    VIAGENS ||--o{ EVENTOS : "registra"
    VIAGENS |o--o{ NOTIFICACOES : "gera"
    USUARIOS |o--o{ AUDITORIA : "executa"
    USUARIOS ||--o{ TOKENS_SENHA : "pede"

    SETORES {
        text id PK
        text nome UK
        text gestor_id FK
    }
    USUARIOS {
        text id PK
        text nome
        text email UK
        text senha_hash "bcrypt"
        text perfil "VIA GES AGV FIN DFI ADM"
        text setor_id FK
        text gestor_id FK
        int ativo
    }
    PROJETOS {
        text id PK
        text codigo UK
        text nome
        text cliente
        int ativo
    }
    CATEGORIAS {
        text nome PK
        int exige_comprovante
        real limite_diario
    }
    POLITICA {
        int id PK "sempre 1"
        real valor_km
        real limite_gestor
        int antecedencia_aereo
        int prazo_prestacao_dias_uteis
        real perc_adiantamento
        real diaria
        real diaria_intl
        real alimentacao_dia
        real alimentacao_dia_intl
        real transporte_local_dia
        real passagem_aereo
        real passagem_rodoviario
        real passagem_carro
        real passagem_intl
    }
    PARAMETROS {
        text chave PK "seq, hoje"
        text valor
    }
    VIAGENS {
        text id PK
        text numero UK
        text viajante_id FK
        text projeto_id FK
        text motivo
        int internacional
        int noites
        int com_alimentacao
        int com_transporte_local
        real est_passagem
        real est_hospedagem
        real est_alimentacao
        real est_transporte_local
        real est_total
        real adiantamento_solicitado
        real adiantamento_liberado
        text justificativa_urgencia
        text status "13 status"
        text data_retorno
        text criada_em
    }
    TRECHOS {
        text viagem_id PK, FK
        int ordem PK
        text id
        text origem
        text destino
        text data
        text transporte "aereo rodoviario carro"
    }
    RESERVAS {
        text id PK
        text viagem_id FK
        text tipo "Passagem Hospedagem"
        text descricao
        text fornecedor
        text localizador
        real valor
        real estimado
        text voucher
        int emitida
    }
    DESPESAS {
        text id PK
        text viagem_id FK
        int ordem
        text categoria FK
        text data
        real valor
        text descricao
        text comprovante
        real km
        text situacao "lancada aceita glosada devolvida"
        real aceito
        real glosa
        real glosa_automatica
        text justificativa
    }
    EVENTOS {
        int id PK
        text viagem_id FK
        text quando
        text quem
        text perfil
        text decisao
        text comentario
    }
    NOTIFICACOES {
        text id PK
        text para "usuário ou perfil"
        text texto
        text viagem_id FK
        text rota
        text quando
        int lida
    }
    AUDITORIA {
        int id PK
        text quando
        text usuario_id FK
        text quem
        text acao
        text viagem
    }
    TOKENS_SENHA {
        text token PK
        text usuario_id FK
        text expira_em
        int usado
    }
```

## Restrições (CHECK) principais

- `usuarios.perfil` ∈ {VIA, GES, AGV, FIN, DFI, ADM}
- `viagens.status` ∈ {aguardando_gestor, aguardando_diretoria, devolvida_ajuste, aprovada, reservas_emitidas, em_viagem,
  aguardando_prestacao, prestacao_enviada, em_conferencia, devolvida, aguardando_acerto, encerrada, cancelada}
- `trechos.transporte` ∈ {aereo, rodoviario, carro}; `reservas.tipo` ∈ {Passagem, Hospedagem}
- `despesas.situacao` ∈ {lancada, aceita, glosada, devolvida}; `aceito + glosa ≤ valor`; valores ≥ 0
- `categorias.nome` ∈ as 7 categorias; `limite_diario` > 0 quando informado
- `politica.id = 1` (linha única); `perc_adiantamento` entre 0 e 1
- Campos booleanos ∈ {0, 1}
