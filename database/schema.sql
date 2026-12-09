-- SVD – Sistema de Viagens Corporativas e Reembolso de Despesas (Nexa Consultoria)
-- Esquema do banco (SQLite 3.45+). Também roda no PostgreSQL trocando
-- "INTEGER PRIMARY KEY AUTOINCREMENT" por "SERIAL PRIMARY KEY" e REAL por NUMERIC(12,2).
-- Valores monetários em reais (REAL, 2 casas). Datas em texto ISO-8601 (AAAA-MM-DD ou AAAA-MM-DDTHH:MM).

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------- cadastros (T02–T04)
CREATE TABLE setores (
  id        TEXT PRIMARY KEY,
  nome      TEXT NOT NULL UNIQUE,
  gestor_id TEXT REFERENCES usuarios (id) ON DELETE SET NULL
);

CREATE TABLE usuarios (
  id         TEXT PRIMARY KEY,
  nome       TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  senha_hash TEXT NOT NULL,                                  -- bcrypt
  perfil     TEXT NOT NULL CHECK (perfil IN ('VIA', 'GES', 'AGV', 'FIN', 'DFI', 'ADM')),
  setor_id   TEXT NOT NULL REFERENCES setores (id),
  gestor_id  TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  ativo      INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1))
);

CREATE TABLE projetos (
  id      TEXT PRIMARY KEY,
  codigo  TEXT NOT NULL UNIQUE,
  nome    TEXT NOT NULL,
  cliente TEXT NOT NULL,
  ativo   INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1))
);

CREATE TABLE categorias (
  nome              TEXT PRIMARY KEY CHECK (nome IN ('Passagem aérea', 'Hospedagem', 'Alimentação', 'Transporte local', 'Quilometragem', 'Outros', 'Despesa pessoal')),
  exige_comprovante INTEGER NOT NULL CHECK (exige_comprovante IN (0, 1)),
  limite_diario     REAL CHECK (limite_diario IS NULL OR limite_diario > 0)   -- critério 4: glosa automática do excedente
);

-- Política de viagens: uma única linha (id = 1).
CREATE TABLE politica (
  id                         INTEGER PRIMARY KEY CHECK (id = 1),
  valor_km                   REAL NOT NULL CHECK (valor_km > 0),            -- RN09
  limite_gestor              REAL NOT NULL CHECK (limite_gestor > 0),       -- RN02
  antecedencia_aereo         INTEGER NOT NULL CHECK (antecedencia_aereo >= 0),  -- RN01
  prazo_prestacao_dias_uteis INTEGER NOT NULL CHECK (prazo_prestacao_dias_uteis > 0),  -- RN05
  perc_adiantamento          REAL NOT NULL CHECK (perc_adiantamento BETWEEN 0 AND 1), -- RN04
  diaria                     REAL NOT NULL,
  diaria_intl                REAL NOT NULL,
  alimentacao_dia            REAL NOT NULL,
  alimentacao_dia_intl       REAL NOT NULL,
  transporte_local_dia       REAL NOT NULL,
  passagem_aereo             REAL NOT NULL,
  passagem_rodoviario        REAL NOT NULL,
  passagem_carro             REAL NOT NULL,
  passagem_intl              REAL NOT NULL,
  folga_despesa_dias         INTEGER NOT NULL DEFAULT 1 CHECK (folga_despesa_dias >= 0),      -- despesa fora do período
  prazo_aprovacao_dias_uteis INTEGER NOT NULL DEFAULT 2 CHECK (prazo_aprovacao_dias_uteis > 0), -- prazo do aprovador
  tolerancia_reserva         REAL NOT NULL DEFAULT 0.1 CHECK (tolerancia_reserva >= 0)        -- reserva acima da estimativa
);

-- Parâmetros do sistema: 'seq' (próximo número de viagem) e 'hoje' (data simulada da demonstração).
CREATE TABLE parametros (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

-- ---------------------------------------------------------------- viagem (T05–T10)
CREATE TABLE viagens (
  id                      TEXT PRIMARY KEY,
  numero                  TEXT NOT NULL UNIQUE,                -- VG-AAAA-NNNNN
  viajante_id             TEXT NOT NULL REFERENCES usuarios (id),
  projeto_id              TEXT NOT NULL REFERENCES projetos (id),
  motivo                  TEXT NOT NULL,
  internacional           INTEGER NOT NULL CHECK (internacional IN (0, 1)),
  noites                  INTEGER NOT NULL CHECK (noites >= 0),
  com_alimentacao         INTEGER NOT NULL CHECK (com_alimentacao IN (0, 1)),
  com_transporte_local    INTEGER NOT NULL CHECK (com_transporte_local IN (0, 1)),
  est_passagem            REAL NOT NULL,
  est_hospedagem          REAL NOT NULL,
  est_alimentacao         REAL NOT NULL,
  est_transporte_local    REAL NOT NULL,
  est_total               REAL NOT NULL,
  adiantamento_solicitado REAL NOT NULL DEFAULT 0 CHECK (adiantamento_solicitado >= 0),
  adiantamento_liberado   REAL NOT NULL DEFAULT 0 CHECK (adiantamento_liberado >= 0),
  justificativa_urgencia  TEXT,                                -- RN01
  status                  TEXT NOT NULL CHECK (status IN (
                            'aguardando_gestor', 'aguardando_diretoria', 'devolvida_ajuste', 'aprovada', 'reservas_emitidas',
                            'em_viagem', 'aguardando_prestacao', 'prestacao_enviada', 'em_conferencia', 'devolvida',
                            'aguardando_acerto', 'encerrada', 'cancelada')),
  data_retorno            TEXT,                                -- RN05: início do prazo da prestação
  criada_em               TEXT NOT NULL
);
CREATE INDEX ix_viagens_viajante ON viagens (viajante_id);
CREATE INDEX ix_viagens_projeto ON viagens (projeto_id);
CREATE INDEX ix_viagens_status ON viagens (status);

CREATE TABLE trechos (
  viagem_id  TEXT NOT NULL REFERENCES viagens (id) ON DELETE CASCADE,
  ordem      INTEGER NOT NULL,
  id         TEXT NOT NULL,                                   -- identificador do trecho dentro da viagem
  origem     TEXT NOT NULL,
  destino    TEXT NOT NULL,
  data       TEXT NOT NULL,
  transporte TEXT NOT NULL CHECK (transporte IN ('aereo', 'rodoviario', 'carro')),
  PRIMARY KEY (viagem_id, ordem)
);

CREATE TABLE reservas (
  id          TEXT PRIMARY KEY,
  viagem_id   TEXT NOT NULL REFERENCES viagens (id) ON DELETE CASCADE,
  tipo        TEXT NOT NULL CHECK (tipo IN ('Passagem', 'Hospedagem')),
  descricao   TEXT NOT NULL,
  fornecedor  TEXT NOT NULL DEFAULT '',
  localizador TEXT NOT NULL DEFAULT '',
  valor       REAL NOT NULL DEFAULT 0 CHECK (valor >= 0),
  estimado    REAL NOT NULL DEFAULT 0,
  voucher     TEXT,
  emitida     INTEGER NOT NULL DEFAULT 0 CHECK (emitida IN (0, 1)),
  justificativa TEXT  -- obrigatória quando o valor passa da estimativa além da tolerância
);

CREATE TABLE despesas (
  id               TEXT PRIMARY KEY,
  viagem_id        TEXT NOT NULL REFERENCES viagens (id) ON DELETE CASCADE,
  ordem            INTEGER NOT NULL,                          -- a glosa automática soma na ordem de lançamento
  categoria        TEXT NOT NULL REFERENCES categorias (nome),
  data             TEXT NOT NULL,
  valor            REAL NOT NULL CHECK (valor >= 0),
  descricao        TEXT NOT NULL DEFAULT '',
  comprovante      TEXT,                                      -- arquivo em server/uploads
  km               REAL CHECK (km IS NULL OR km > 0),         -- RN09
  situacao         TEXT NOT NULL CHECK (situacao IN ('lancada', 'aceita', 'glosada', 'devolvida')),
  aceito           REAL NOT NULL DEFAULT 0 CHECK (aceito >= 0),
  glosa            REAL NOT NULL DEFAULT 0 CHECK (glosa >= 0),
  glosa_automatica REAL NOT NULL DEFAULT 0 CHECK (glosa_automatica >= 0),
  justificativa    TEXT,
  CHECK (aceito + glosa <= valor + 0.005)
);
CREATE INDEX ix_despesas_viagem ON despesas (viagem_id);

-- Histórico da viagem (painel de aprovações, T06/T09): todo evento fica registrado.
CREATE TABLE eventos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  viagem_id  TEXT NOT NULL REFERENCES viagens (id) ON DELETE CASCADE,
  quando     TEXT NOT NULL,
  quem       TEXT NOT NULL,
  perfil     TEXT NOT NULL,
  decisao    TEXT NOT NULL,
  comentario TEXT
);
CREATE INDEX ix_eventos_viagem ON eventos (viagem_id);

-- ---------------------------------------------------------------- notificações, auditoria e senha
CREATE TABLE notificacoes (
  id        TEXT PRIMARY KEY,
  para      TEXT NOT NULL,                                     -- id do usuário ou código do perfil (GES, FIN...)
  texto     TEXT NOT NULL,
  viagem_id TEXT REFERENCES viagens (id) ON DELETE CASCADE,
  rota      TEXT NOT NULL,
  quando    TEXT NOT NULL,
  lida      INTEGER NOT NULL DEFAULT 0 CHECK (lida IN (0, 1))
);
CREATE INDEX ix_notificacoes_para ON notificacoes (para);

CREATE TABLE auditoria (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  quando     TEXT NOT NULL,
  usuario_id TEXT REFERENCES usuarios (id) ON DELETE SET NULL,
  quem       TEXT NOT NULL,
  acao       TEXT NOT NULL,
  viagem     TEXT                                              -- número da viagem, quando houver
);

CREATE TABLE tokens_senha (
  token      TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  expira_em  TEXT NOT NULL,
  usado      INTEGER NOT NULL DEFAULT 0 CHECK (usado IN (0, 1))
);
