-- Gerado por server/scripts/gerar-seed.ts a partir de src/domain/seed.ts. Não editar à mão.
-- Usuários de teste (um por perfil, e mais viajantes): senha "Svd@2026" para todos.
PRAGMA foreign_keys = ON;
BEGIN;
PRAGMA defer_foreign_keys = ON; -- usuários e setores se referenciam

-- setores (o gestor é preenchido depois dos usuários)
INSERT INTO setores (id, nome) VALUES ('s1', 'Projetos');
INSERT INTO setores (id, nome) VALUES ('s2', 'Logística');
INSERT INTO setores (id, nome) VALUES ('s3', 'Financeiro');
INSERT INTO setores (id, nome) VALUES ('s4', 'Comercial');
INSERT INTO setores (id, nome) VALUES ('s5', 'Diretoria');

-- usuários
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_renata', 'Renata Alves', 'renata.alves@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'VIA', 's1', 'u_carlos', 1);
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_carlos', 'Carlos Menezes', 'carlos.menezes@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'GES', 's1', NULL, 1);
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_paula', 'Paula Rocha', 'paula.rocha@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'AGV', 's2', NULL, 1);
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_marcos', 'Marcos Lima', 'marcos.lima@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'FIN', 's3', NULL, 1);
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_helena', 'Helena Duarte', 'helena.duarte@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'DFI', 's5', NULL, 1);
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_admin', 'Admin Nexa', 'admin@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'ADM', 's3', NULL, 1);
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_joao', 'João Pires', 'joao.pires@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'VIA', 's1', 'u_carlos', 1);
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_ana', 'Ana Bastos', 'ana.bastos@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'VIA', 's4', 'u_carlos', 1);
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_lucas', 'Lucas Reis', 'lucas.reis@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'VIA', 's1', 'u_carlos', 1);
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, setor_id, gestor_id, ativo) VALUES ('u_pedro', 'Pedro Nogueira', 'pedro.nogueira@nexa.com.br', '$2b$10$30zRjvspF5XwLHyl0vDSCuWfx6PMILody1lkOOAAGf4nSU/8mLKqC', 'VIA', 's4', NULL, 0);
UPDATE setores SET gestor_id = 'u_carlos' WHERE id = 's1';
UPDATE setores SET gestor_id = 'u_paula' WHERE id = 's2';
UPDATE setores SET gestor_id = 'u_marcos' WHERE id = 's3';
UPDATE setores SET gestor_id = 'u_helena' WHERE id = 's5';

-- projetos, categorias e política
INSERT INTO projetos (id, codigo, nome, cliente, ativo) VALUES ('p14', 'PRJ-014', 'Migração ERP', 'Grupo Aurora', 1);
INSERT INTO projetos (id, codigo, nome, cliente, ativo) VALUES ('p21', 'PRJ-021', 'Portal B2B', 'Delta Atacado', 1);
INSERT INTO projetos (id, codigo, nome, cliente, ativo) VALUES ('p30', 'PRJ-030', 'App de campo', 'AgroVale', 1);
INSERT INTO projetos (id, codigo, nome, cliente, ativo) VALUES ('p33', 'PRJ-033', 'BI comercial', 'Mercantil Sol', 1);
INSERT INTO projetos (id, codigo, nome, cliente, ativo) VALUES ('p09', 'PRJ-009', 'Auditoria TI', 'Banco Meridional', 1);
INSERT INTO categorias (nome, exige_comprovante, limite_diario) VALUES ('Passagem aérea', 1, NULL);
INSERT INTO categorias (nome, exige_comprovante, limite_diario) VALUES ('Hospedagem', 1, 450);
INSERT INTO categorias (nome, exige_comprovante, limite_diario) VALUES ('Alimentação', 1, 150);
INSERT INTO categorias (nome, exige_comprovante, limite_diario) VALUES ('Transporte local', 1, 120);
INSERT INTO categorias (nome, exige_comprovante, limite_diario) VALUES ('Quilometragem', 0, NULL);
INSERT INTO categorias (nome, exige_comprovante, limite_diario) VALUES ('Outros', 1, NULL);
INSERT INTO categorias (nome, exige_comprovante, limite_diario) VALUES ('Despesa pessoal', 0, NULL);
INSERT INTO politica (id, valor_km, limite_gestor, antecedencia_aereo, prazo_prestacao_dias_uteis, perc_adiantamento, diaria, diaria_intl, alimentacao_dia, alimentacao_dia_intl, transporte_local_dia, passagem_aereo, passagem_rodoviario, passagem_carro, passagem_intl) VALUES (1, 1.1, 6000, 10, 5, 0.8, 380, 900, 120, 300, 70, 1450, 280, 0, 6500);
INSERT INTO parametros (chave, valor) VALUES ('seq', '122');
INSERT INTO parametros (chave, valor) VALUES ('hoje', '2026-12-10');

-- viagens de demonstração (uma em cada status)
-- VG-2026-00110 (aguardando_gestor)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v110', 'VG-2026-00110', 'u_joao', 'p21', 'Workshop com o cliente Delta', 0, 2, 1, 1, 2900, 760, 360, 210, 4230, 300, 0, NULL, 'aguardando_gestor', NULL, '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v110';
DELETE FROM reservas WHERE viagem_id = 'v110';
DELETE FROM despesas WHERE viagem_id = 'v110';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-12-28', 'v110', 0, 'São Paulo/SP', 'Curitiba/PR', '2026-12-28', 'aereo');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-12-30', 'v110', 1, 'Curitiba/PR', 'São Paulo/SP', '2026-12-30', 'aereo');
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v110', '2026-11-10T09:00', 'João Pires', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00111 (aguardando_diretoria)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v111', 'VG-2026-00111', 'u_ana', 'p33', 'Congresso de varejo em Lisboa', 1, 4, 1, 1, 13000, 3600, 1500, 350, 18450, 1500, 0, NULL, 'aguardando_diretoria', NULL, '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v111';
DELETE FROM reservas WHERE viagem_id = 'v111';
DELETE FROM despesas WHERE viagem_id = 'v111';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12027-01-20', 'v111', 0, 'São Paulo/SP', 'Lisboa/PT', '2027-01-20', 'aereo');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22027-01-24', 'v111', 1, 'Lisboa/PT', 'São Paulo/SP', '2027-01-24', 'aereo');
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v111', '2026-11-10T09:00', 'Ana Bastos', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00112 (aprovada)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v112', 'VG-2026-00112', 'u_lucas', 'p30', 'Implantação do app em campo', 0, 2, 1, 1, 2900, 760, 360, 210, 4230, 400, 0, NULL, 'aprovada', NULL, '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v112';
DELETE FROM reservas WHERE viagem_id = 'v112';
DELETE FROM despesas WHERE viagem_id = 'v112';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-12-21', 'v112', 0, 'São Paulo/SP', 'Cuiabá/MT', '2026-12-21', 'aereo');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-12-23', 'v112', 1, 'Cuiabá/MT', 'São Paulo/SP', '2026-12-23', 'aereo');
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1120', 'v112', 'Passagem', 'São Paulo/SP → Cuiabá/MT', '', '', 0, 1450, NULL, 0, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1121', 'v112', 'Passagem', 'Cuiabá/MT → São Paulo/SP', '', '', 0, 1450, NULL, 0, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('rh112', 'v112', 'Hospedagem', '2 noites', '', '', 0, 760, NULL, 0, NULL);
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v112', '2026-11-10T09:00', 'Lucas Reis', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00113 (reservas_emitidas)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v113', 'VG-2026-00113', 'u_ana', 'p33', 'Reunião comercial em Porto Alegre', 0, 2, 1, 1, 2900, 760, 360, 210, 4230, 350, 350, NULL, 'reservas_emitidas', NULL, '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v113';
DELETE FROM reservas WHERE viagem_id = 'v113';
DELETE FROM despesas WHERE viagem_id = 'v113';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-12-14', 'v113', 0, 'São Paulo/SP', 'Porto Alegre/RS', '2026-12-14', 'aereo');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-12-16', 'v113', 1, 'Porto Alegre/RS', 'São Paulo/SP', '2026-12-16', 'aereo');
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1130', 'v113', 'Passagem', 'São Paulo/SP → Porto Alegre/RS', 'LATAM', 'XK1130Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1131', 'v113', 'Passagem', 'Porto Alegre/RS → São Paulo/SP', 'LATAM', 'XK1131Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('rh113', 'v113', 'Hospedagem', '2 noites', 'Hotel Central', 'HC113', 760, 760, NULL, 1, NULL);
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v113', '2026-11-10T09:00', 'Ana Bastos', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00114 (em_viagem)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v114', 'VG-2026-00114', 'u_lucas', 'p14', 'Go-live ERP', 0, 4, 1, 1, 2900, 1520, 600, 350, 5370, 500, 500, NULL, 'em_viagem', NULL, '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v114';
DELETE FROM reservas WHERE viagem_id = 'v114';
DELETE FROM despesas WHERE viagem_id = 'v114';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-12-08', 'v114', 0, 'São Paulo/SP', 'Belo Horizonte/MG', '2026-12-08', 'aereo');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-12-12', 'v114', 1, 'Belo Horizonte/MG', 'São Paulo/SP', '2026-12-12', 'aereo');
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1140', 'v114', 'Passagem', 'São Paulo/SP → Belo Horizonte/MG', 'LATAM', 'XK1140Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1141', 'v114', 'Passagem', 'Belo Horizonte/MG → São Paulo/SP', 'LATAM', 'XK1141Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('rh114', 'v114', 'Hospedagem', '4 noites', 'Hotel Central', 'HC114', 1520, 1520, NULL, 1, NULL);
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v114', '2026-11-10T09:00', 'Lucas Reis', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00115 (aguardando_prestacao)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v115', 'VG-2026-00115', 'u_joao', 'p09', 'Auditoria presencial', 0, 3, 1, 1, 2900, 1140, 480, 280, 4800, 400, 400, NULL, 'aguardando_prestacao', '2026-11-20', '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v115';
DELETE FROM reservas WHERE viagem_id = 'v115';
DELETE FROM despesas WHERE viagem_id = 'v115';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-11-17', 'v115', 0, 'São Paulo/SP', 'Brasília/DF', '2026-11-17', 'aereo');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-11-20', 'v115', 1, 'Brasília/DF', 'São Paulo/SP', '2026-11-20', 'aereo');
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1150', 'v115', 'Passagem', 'São Paulo/SP → Brasília/DF', 'LATAM', 'XK1150Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1151', 'v115', 'Passagem', 'Brasília/DF → São Paulo/SP', 'LATAM', 'XK1151Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('rh115', 'v115', 'Hospedagem', '3 noites', 'Hotel Central', 'HC115', 1140, 1140, NULL, 1, NULL);
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v115', '2026-11-10T09:00', 'João Pires', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00116 (prestacao_enviada)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v116', 'VG-2026-00116', 'u_ana', 'p33', 'Visita a cliente em Campinas', 0, 2, 1, 1, 560, 760, 360, 210, 1890, 400, 400, NULL, 'prestacao_enviada', '2026-11-27', '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v116';
DELETE FROM reservas WHERE viagem_id = 'v116';
DELETE FROM despesas WHERE viagem_id = 'v116';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-11-25', 'v116', 0, 'São Paulo/SP', 'Campinas/SP', '2026-11-25', 'rodoviario');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-11-27', 'v116', 1, 'Campinas/SP', 'São Paulo/SP', '2026-11-27', 'rodoviario');
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1161', 'v116', 0, 'Hospedagem', '2026-11-26', 920, 'Hotel 2 noites', 'hotel.pdf', NULL, 'lancada', 0, 0, 0, NULL);
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1162', 'v116', 1, 'Alimentação', '2026-11-27', 310, 'Refeições', 'refeicoes.pdf', NULL, 'lancada', 0, 0, 0, NULL);
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1163', 'v116', 2, 'Quilometragem', '2026-11-27', 132, 'Deslocamento cliente', NULL, 120, 'lancada', 0, 0, 0, NULL);
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v116', '2026-11-10T09:00', 'Ana Bastos', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00117 (em_conferencia)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v117', 'VG-2026-00117', 'u_lucas', 'p21', 'Treinamento do Portal B2B', 0, 2, 1, 1, 560, 760, 360, 210, 1890, 400, 400, NULL, 'em_conferencia', '2026-11-26', '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v117';
DELETE FROM reservas WHERE viagem_id = 'v117';
DELETE FROM despesas WHERE viagem_id = 'v117';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-11-24', 'v117', 0, 'São Paulo/SP', 'Ribeirão Preto/SP', '2026-11-24', 'rodoviario');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-11-26', 'v117', 1, 'Ribeirão Preto/SP', 'São Paulo/SP', '2026-11-26', 'rodoviario');
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1171', 'v117', 0, 'Hospedagem', '2026-11-26', 920, 'Hotel 2 noites', 'hotel.pdf', NULL, 'lancada', 0, 0, 0, NULL);
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1172', 'v117', 1, 'Alimentação', '2026-11-27', 310, 'Refeições', 'refeicoes.pdf', NULL, 'lancada', 0, 0, 0, NULL);
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1173', 'v117', 2, 'Quilometragem', '2026-11-27', 132, 'Deslocamento cliente', NULL, 120, 'lancada', 0, 0, 0, NULL);
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v117', '2026-11-10T09:00', 'Lucas Reis', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00118 (devolvida)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v118', 'VG-2026-00118', 'u_ana', 'p30', 'Feira agro', 0, 3, 1, 1, 2900, 1140, 480, 280, 4800, 400, 400, NULL, 'devolvida', '2026-12-04', '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v118';
DELETE FROM reservas WHERE viagem_id = 'v118';
DELETE FROM despesas WHERE viagem_id = 'v118';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-12-01', 'v118', 0, 'São Paulo/SP', 'Goiânia/GO', '2026-12-01', 'aereo');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-12-04', 'v118', 1, 'Goiânia/GO', 'São Paulo/SP', '2026-12-04', 'aereo');
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1180', 'v118', 'Passagem', 'São Paulo/SP → Goiânia/GO', 'LATAM', 'XK1180Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1181', 'v118', 'Passagem', 'Goiânia/GO → São Paulo/SP', 'LATAM', 'XK1181Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('rh118', 'v118', 'Hospedagem', '3 noites', 'Hotel Central', 'HC118', 1140, 1140, NULL, 1, NULL);
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1181', 'v118', 0, 'Hospedagem', '2026-11-25', 1100, 'Hotel', NULL, NULL, 'devolvida', 0, 0, 0, 'Comprovante ilegível, anexar novamente.');
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1182', 'v118', 1, 'Alimentação', '2026-11-25', 280, 'Refeições', 'refeicoes.pdf', NULL, 'aceita', 280, 0, 0, NULL);
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v118', '2026-11-10T09:00', 'Ana Bastos', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00119 (aguardando_acerto)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v119', 'VG-2026-00119', 'u_lucas', 'p14', 'Homologação ERP', 0, 3, 1, 1, 2900, 1140, 480, 280, 4800, 800, 800, NULL, 'aguardando_acerto', '2026-11-19', '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v119';
DELETE FROM reservas WHERE viagem_id = 'v119';
DELETE FROM despesas WHERE viagem_id = 'v119';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-11-16', 'v119', 0, 'São Paulo/SP', 'Salvador/BA', '2026-11-16', 'aereo');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-11-19', 'v119', 1, 'Salvador/BA', 'São Paulo/SP', '2026-11-19', 'aereo');
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1190', 'v119', 'Passagem', 'São Paulo/SP → Salvador/BA', 'LATAM', 'XK1190Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('r1191', 'v119', 'Passagem', 'Salvador/BA → São Paulo/SP', 'LATAM', 'XK1191Q', 1450, 1450, NULL, 1, NULL);
INSERT INTO reservas (id, viagem_id, tipo, descricao, fornecedor, localizador, valor, estimado, voucher, emitida, justificativa) VALUES ('rh119', 'v119', 'Hospedagem', '3 noites', 'Hotel Central', 'HC119', 1140, 1140, NULL, 1, NULL);
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1191', 'v119', 0, 'Hospedagem', '2026-11-25', 500, '', 'hotel.pdf', NULL, 'aceita', 500, 0, 0, NULL);
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1192', 'v119', 1, 'Alimentação', '2026-11-25', 150, '', 'refeicoes.pdf', NULL, 'aceita', 150, 0, 0, NULL);
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v119', '2026-11-10T09:00', 'Lucas Reis', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00120 (encerrada)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v120', 'VG-2026-00120', 'u_renata', 'p14', 'Kick-off ERP', 0, 2, 1, 1, 560, 760, 360, 210, 1890, 300, 300, NULL, 'encerrada', '2026-10-07', '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v120';
DELETE FROM reservas WHERE viagem_id = 'v120';
DELETE FROM despesas WHERE viagem_id = 'v120';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-10-05', 'v120', 0, 'Marília/SP', 'São Paulo/SP', '2026-10-05', 'rodoviario');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-10-07', 'v120', 1, 'São Paulo/SP', 'Marília/SP', '2026-10-07', 'rodoviario');
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1201', 'v120', 0, 'Hospedagem', '2026-11-25', 760, '', 'hotel.pdf', NULL, 'aceita', 760, 0, 0, NULL);
INSERT INTO despesas (id, viagem_id, ordem, categoria, data, valor, descricao, comprovante, km, situacao, aceito, glosa, glosa_automatica, justificativa) VALUES ('d1202', 'v120', 1, 'Alimentação', '2026-11-25', 260, '', 'refeicoes.pdf', NULL, 'glosada', 240, 20, 0, 'Bebida alcoólica não reembolsável.');
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v120', '2026-11-10T09:00', 'Renata Alves', 'Viajante', 'Solicitação enviada', NULL);
-- VG-2026-00121 (cancelada)
INSERT INTO viagens (id, numero, viajante_id, projeto_id, motivo, internacional, noites, com_alimentacao, com_transporte_local, est_passagem, est_hospedagem, est_alimentacao, est_transporte_local, est_total, adiantamento_solicitado, adiantamento_liberado, justificativa_urgencia, status, data_retorno, criada_em) VALUES ('v121', 'VG-2026-00121', 'u_joao', 'p33', 'Reunião cancelada pelo cliente', 0, 1, 1, 1, 2900, 380, 240, 140, 3660, 0, 0, NULL, 'cancelada', NULL, '2026-11-10T09:00');
DELETE FROM trechos WHERE viagem_id = 'v121';
DELETE FROM reservas WHERE viagem_id = 'v121';
DELETE FROM despesas WHERE viagem_id = 'v121';
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t12026-12-02', 'v121', 0, 'São Paulo/SP', 'Rio de Janeiro/RJ', '2026-12-02', 'aereo');
INSERT INTO trechos (id, viagem_id, ordem, origem, destino, data, transporte) VALUES ('t22026-12-03', 'v121', 1, 'Rio de Janeiro/RJ', 'São Paulo/SP', '2026-12-03', 'aereo');
INSERT INTO eventos (viagem_id, quando, quem, perfil, decisao, comentario) VALUES ('v121', '2026-11-10T09:00', 'João Pires', 'Viajante', 'Solicitação enviada', NULL);

-- notificações
INSERT INTO notificacoes (id, para, texto, viagem_id, rota, quando, lida) VALUES ('n1', 'GES', 'VG-2026-00110 aguarda sua aprovação', 'v110', '/aprovacoes?v=v110', '2026-11-10T09:00', 0);

COMMIT;
