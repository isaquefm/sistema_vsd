import { calcularEstimativa } from './regras'
import type { Auditoria, CategoriaCfg, Despesa, Notificacao, Projeto, Setor, Status, Trecho, Transporte, Usuario, Viagem } from './tipos'

export const HOJE_DEMO = '2026-12-10'

export const USUARIOS: Usuario[] = [
  { id: 'u_renata', nome: 'Renata Alves', email: 'renata.alves@nexa.com.br', perfil: 'VIA', setor: 'Projetos', gestorId: 'u_carlos', ativo: true },
  { id: 'u_carlos', nome: 'Carlos Menezes', email: 'carlos.menezes@nexa.com.br', perfil: 'GES', setor: 'Projetos', ativo: true },
  { id: 'u_paula', nome: 'Paula Rocha', email: 'paula.rocha@nexa.com.br', perfil: 'AGV', setor: 'Logística', ativo: true },
  { id: 'u_marcos', nome: 'Marcos Lima', email: 'marcos.lima@nexa.com.br', perfil: 'FIN', setor: 'Financeiro', ativo: true },
  { id: 'u_helena', nome: 'Helena Duarte', email: 'helena.duarte@nexa.com.br', perfil: 'DFI', setor: 'Diretoria', ativo: true },
  { id: 'u_admin', nome: 'Admin Nexa', email: 'admin@nexa.com.br', perfil: 'ADM', setor: 'Financeiro', ativo: true },
  { id: 'u_joao', nome: 'João Pires', email: 'joao.pires@nexa.com.br', perfil: 'VIA', setor: 'Projetos', gestorId: 'u_carlos', ativo: true },
  { id: 'u_ana', nome: 'Ana Bastos', email: 'ana.bastos@nexa.com.br', perfil: 'VIA', setor: 'Comercial', gestorId: 'u_carlos', ativo: true },
  { id: 'u_lucas', nome: 'Lucas Reis', email: 'lucas.reis@nexa.com.br', perfil: 'VIA', setor: 'Projetos', gestorId: 'u_carlos', ativo: true },
  { id: 'u_pedro', nome: 'Pedro Nogueira', email: 'pedro.nogueira@nexa.com.br', perfil: 'VIA', setor: 'Comercial', ativo: false },
]

export const SETORES: Setor[] = [
  { id: 's1', nome: 'Projetos', gestorId: 'u_carlos' },
  { id: 's2', nome: 'Logística', gestorId: 'u_paula' },
  { id: 's3', nome: 'Financeiro', gestorId: 'u_marcos' },
  { id: 's4', nome: 'Comercial' },
  { id: 's5', nome: 'Diretoria', gestorId: 'u_helena' },
]

export const PROJETOS: Projeto[] = [
  { id: 'p14', codigo: 'PRJ-014', nome: 'Migração ERP', cliente: 'Grupo Aurora', ativo: true },
  { id: 'p21', codigo: 'PRJ-021', nome: 'Portal B2B', cliente: 'Delta Atacado', ativo: true },
  { id: 'p30', codigo: 'PRJ-030', nome: 'App de campo', cliente: 'AgroVale', ativo: true },
  { id: 'p33', codigo: 'PRJ-033', nome: 'BI comercial', cliente: 'Mercantil Sol', ativo: true },
  { id: 'p09', codigo: 'PRJ-009', nome: 'Auditoria TI', cliente: 'Banco Meridional', ativo: true },
]

export const CATEGORIAS: CategoriaCfg[] = [
  { nome: 'Passagem aérea', exigeComprovante: true },
  { nome: 'Hospedagem', exigeComprovante: true, limiteDiario: 450 },
  { nome: 'Alimentação', exigeComprovante: true, limiteDiario: 150 },
  { nome: 'Transporte local', exigeComprovante: true, limiteDiario: 120 },
  { nome: 'Quilometragem', exigeComprovante: false },
  { nome: 'Outros', exigeComprovante: true },
  { nome: 'Despesa pessoal', exigeComprovante: false }, // não reembolsável: sempre glosada 100%
]

const tr = (n: number, origem: string, destino: string, data: string, transporte: Transporte = 'aereo'): Trecho => ({ id: `t${n}${data}`, origem, destino, data, transporte })
const desp = (n: number, o: Partial<Despesa>): Despesa => ({
  id: `d${n}`, categoria: 'Outros', data: '2026-11-25', valor: 0, descricao: '', situacao: 'lancada', aceito: 0, glosa: 0, ...o,
})

interface Def {
  n: number; viajanteId: string; projetoId: string; status: Status; motivo: string; trechos: Trecho[]
  noites: number; internacional?: boolean; adiantamento: number; liberado?: number; despesas?: Despesa[]; retorno?: string; emitidas?: boolean
  quem?: string
}

function mk(d: Def): Viagem {
  const internacional = !!d.internacional
  const estimativa = calcularEstimativa({ trechos: d.trechos, noites: d.noites, internacional, comAlimentacao: true, comTransporteLocal: true })
  // aprovada: reservas criadas pela aprovação, ainda pendentes; emitidas: já com fornecedor e valor
  const pendentes = d.status === 'aprovada'
  const reservas = d.emitidas || pendentes
    ? [
        ...d.trechos.filter((t) => t.transporte === 'aereo').map((t, i) => ({
          id: `r${d.n}${i}`, tipo: 'Passagem' as const, descricao: `${t.origem} → ${t.destino}`, fornecedor: pendentes ? '' : 'LATAM', localizador: pendentes ? '' : `XK${d.n}${i}Q`,
          valor: pendentes ? 0 : internacional ? 6500 : 1450, estimado: internacional ? 6500 : 1450, emitida: !pendentes,
        })),
        { id: `rh${d.n}`, tipo: 'Hospedagem' as const, descricao: `${d.noites} noites`, fornecedor: pendentes ? '' : 'Hotel Central', localizador: pendentes ? '' : `HC${d.n}`, valor: pendentes ? 0 : estimativa.hospedagem, estimado: estimativa.hospedagem, emitida: !pendentes },
      ]
    : []
  return {
    id: `v${d.n}`, numero: `VG-2026-${String(d.n).padStart(5, '0')}`, viajanteId: d.viajanteId, projetoId: d.projetoId, motivo: d.motivo, internacional,
    trechos: d.trechos, noites: d.noites, comAlimentacao: true, comTransporteLocal: true, estimativa,
    adiantamentoSolicitado: d.adiantamento, adiantamentoLiberado: d.liberado ?? 0, status: d.status, reservas,
    despesas: d.despesas ?? [], dataRetorno: d.retorno, criadaEm: '2026-11-10T09:00',
    historico: [{ quando: '2026-11-10T09:00', quem: d.quem ?? 'Solicitante', perfil: 'Viajante', decisao: 'Solicitação enviada' }],
  }
}

const comp = (n: string) => `${n}.pdf`
const DESP_FECHADA = (n: number): Despesa[] => [
  desp(n * 10 + 1, { categoria: 'Hospedagem', valor: 920, descricao: 'Hotel 2 noites', comprovante: comp('hotel'), data: '2026-11-26' }),
  desp(n * 10 + 2, { categoria: 'Alimentação', valor: 310, descricao: 'Refeições', comprovante: comp('refeicoes'), data: '2026-11-27' }),
  desp(n * 10 + 3, { categoria: 'Quilometragem', valor: 132, km: 120, descricao: 'Deslocamento cliente', data: '2026-11-27' }),
]

export const VIAGENS_SEED: Viagem[] = [
  mk({ n: 110, viajanteId: 'u_joao', projetoId: 'p21', status: 'aguardando_gestor', motivo: 'Workshop com o cliente Delta', trechos: [tr(1, 'São Paulo/SP', 'Curitiba/PR', '2026-12-28'), tr(2, 'Curitiba/PR', 'São Paulo/SP', '2026-12-30')], noites: 2, adiantamento: 300 }),
  mk({ n: 111, viajanteId: 'u_ana', projetoId: 'p33', status: 'aguardando_diretoria', motivo: 'Congresso de varejo em Lisboa', internacional: true, trechos: [tr(1, 'São Paulo/SP', 'Lisboa/PT', '2027-01-20'), tr(2, 'Lisboa/PT', 'São Paulo/SP', '2027-01-24')], noites: 4, adiantamento: 1500 }),
  mk({ n: 112, viajanteId: 'u_lucas', projetoId: 'p30', status: 'aprovada', motivo: 'Implantação do app em campo', trechos: [tr(1, 'São Paulo/SP', 'Cuiabá/MT', '2026-12-21'), tr(2, 'Cuiabá/MT', 'São Paulo/SP', '2026-12-23')], noites: 2, adiantamento: 400 }),
  mk({ n: 113, viajanteId: 'u_ana', projetoId: 'p33', status: 'reservas_emitidas', motivo: 'Reunião comercial em Porto Alegre', trechos: [tr(1, 'São Paulo/SP', 'Porto Alegre/RS', '2026-12-14'), tr(2, 'Porto Alegre/RS', 'São Paulo/SP', '2026-12-16')], noites: 2, adiantamento: 350, liberado: 350, emitidas: true }),
  mk({ n: 114, viajanteId: 'u_lucas', projetoId: 'p14', status: 'em_viagem', motivo: 'Go-live ERP', trechos: [tr(1, 'São Paulo/SP', 'Belo Horizonte/MG', '2026-12-08'), tr(2, 'Belo Horizonte/MG', 'São Paulo/SP', '2026-12-12')], noites: 4, adiantamento: 500, liberado: 500, emitidas: true }),
  mk({ n: 115, viajanteId: 'u_joao', projetoId: 'p09', status: 'aguardando_prestacao', motivo: 'Auditoria presencial', trechos: [tr(1, 'São Paulo/SP', 'Brasília/DF', '2026-11-17'), tr(2, 'Brasília/DF', 'São Paulo/SP', '2026-11-20')], noites: 3, adiantamento: 400, liberado: 400, emitidas: true, retorno: '2026-11-20' }),
  mk({ n: 116, viajanteId: 'u_ana', projetoId: 'p33', status: 'prestacao_enviada', motivo: 'Visita a cliente em Campinas', trechos: [tr(1, 'São Paulo/SP', 'Campinas/SP', '2026-11-25', 'rodoviario'), tr(2, 'Campinas/SP', 'São Paulo/SP', '2026-11-27', 'rodoviario')], noites: 2, adiantamento: 400, liberado: 400, retorno: '2026-11-27', despesas: DESP_FECHADA(116) }),
  mk({ n: 117, viajanteId: 'u_lucas', projetoId: 'p21', status: 'em_conferencia', motivo: 'Treinamento do Portal B2B', trechos: [tr(1, 'São Paulo/SP', 'Ribeirão Preto/SP', '2026-11-24', 'rodoviario'), tr(2, 'Ribeirão Preto/SP', 'São Paulo/SP', '2026-11-26', 'rodoviario')], noites: 2, adiantamento: 400, liberado: 400, retorno: '2026-11-26', despesas: DESP_FECHADA(117) }),
  mk({ n: 118, viajanteId: 'u_ana', projetoId: 'p30', status: 'devolvida', motivo: 'Feira agro', trechos: [tr(1, 'São Paulo/SP', 'Goiânia/GO', '2026-12-01'), tr(2, 'Goiânia/GO', 'São Paulo/SP', '2026-12-04')], noites: 3, adiantamento: 400, liberado: 400, emitidas: true, retorno: '2026-12-04', despesas: [desp(1181, { categoria: 'Hospedagem', valor: 1100, descricao: 'Hotel', situacao: 'devolvida', justificativa: 'Comprovante ilegível, anexar novamente.' }), desp(1182, { categoria: 'Alimentação', valor: 280, descricao: 'Refeições', comprovante: comp('refeicoes'), situacao: 'aceita', aceito: 280 })] }),
  mk({ n: 119, viajanteId: 'u_lucas', projetoId: 'p14', status: 'aguardando_acerto', motivo: 'Homologação ERP', trechos: [tr(1, 'São Paulo/SP', 'Salvador/BA', '2026-11-16'), tr(2, 'Salvador/BA', 'São Paulo/SP', '2026-11-19')], noites: 3, adiantamento: 800, liberado: 800, emitidas: true, retorno: '2026-11-19', despesas: [desp(1191, { categoria: 'Hospedagem', valor: 500, comprovante: comp('hotel'), situacao: 'aceita', aceito: 500 }), desp(1192, { categoria: 'Alimentação', valor: 150, comprovante: comp('refeicoes'), situacao: 'aceita', aceito: 150 })] }),
  mk({ n: 120, viajanteId: 'u_renata', projetoId: 'p14', status: 'encerrada', motivo: 'Kick-off ERP', trechos: [tr(1, 'Marília/SP', 'São Paulo/SP', '2026-10-05', 'rodoviario'), tr(2, 'São Paulo/SP', 'Marília/SP', '2026-10-07', 'rodoviario')], noites: 2, adiantamento: 300, liberado: 300, retorno: '2026-10-07', despesas: [desp(1201, { categoria: 'Hospedagem', valor: 760, comprovante: comp('hotel'), situacao: 'aceita', aceito: 760 }), desp(1202, { categoria: 'Alimentação', valor: 260, comprovante: comp('refeicoes'), situacao: 'glosada', aceito: 240, glosa: 20, justificativa: 'Bebida alcoólica não reembolsável.' })] }),
  mk({ n: 121, viajanteId: 'u_joao', projetoId: 'p33', status: 'cancelada', motivo: 'Reunião cancelada pelo cliente', trechos: [tr(1, 'São Paulo/SP', 'Rio de Janeiro/RJ', '2026-12-02'), tr(2, 'Rio de Janeiro/RJ', 'São Paulo/SP', '2026-12-03')], noites: 1, adiantamento: 0 }),
]

export const NOTIFICACOES_SEED: Notificacao[] = [
  { id: 'n1', para: 'GES', texto: 'VG-2026-00110 aguarda sua aprovação', viagemId: 'v110', rota: '/aprovacoes?v=v110', quando: '2026-11-10T09:00', lida: false },
]
export const AUDITORIA_SEED: Auditoria[] = []
