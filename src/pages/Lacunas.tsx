import { Card, PageHeader, Tag } from '../components/ui'

/** Regras que o documento do cliente não define: nada foi decidido por conta própria. */
const REGRAS = [
  ['Cancelamento depois da emissão das reservas', 'O documento não diz quem pode cancelar nem como tratar custos. O sistema só cancela antes da emissão; depois mostra "Regra em aberto".'],
  ['Diretor financeiro como viajante', 'A RN03 não cobre este caso. O sistema exibe aviso "Regra em aberto" e bloqueia a solicitação/aprovação.'],
  ['Matriz de permissões (C/V/E/A/I/*)', 'Ilegível na cópia disponível; as duas leituras se contradisseram. Permissões em src/domain/permissoes.ts, com // CONFIRMAR NA MATRIZ: quem registra reservas, quem vê/cria prestação (FIN) e quem cancela e quando. Na API, o viajante vê só as próprias viagens e o gestor só as da equipe (quem tem ele como gestor direto; viajante sem gestor fica visível a todos os gestores). Os demais perfis veem todas.'],
  ['Reserva acima da estimativa', 'O sistema pede justificativa quando a reserva passa da estimativa além de 10% (configurável) e avisa o gestor. Confirmar se o cliente quer, em vez disso, uma nova aprovação.'],
  ['Folga das datas de despesa', 'Despesas são aceitas de 1 dia antes da ida até 1 dia depois da volta (configurável), marcadas como fora do período. Confirmar o tamanho da folga com o cliente.'],
  ['RN06, RN07, RN08 e RN11', 'Texto original indisponível. Deixadas como TODO em src/domain/regras.ts, sem comportamento inventado.'],
  ['Nomes das telas T02 a T04', 'Deduzidos; centralizados em NOMES_TELAS (src/domain/permissoes.ts).'],
  ['Limite diário de hospedagem', 'A glosa automática soma os lançamentos do mesmo dia e categoria. Uma conta de hotel de várias noites lançada numa só data é glosada pelo limite de 1 diária. Confirmar se o viajante deve lançar por noite ou se o limite deve multiplicar pelas noites.'],
]

/** Itens pedidos que ficaram para depois (não são dúvidas de regra). */
const PENDENTES = [
  ['Modo escuro / claro', 'Extra sugerido, não implementado: as telas usam cores fixas e precisariam passar para variáveis de tema.'],
  ['OCR de comprovante (tesseract.js)', 'Desafio opcional, não implementado: preencheria valor e data na T08 a partir da imagem do comprovante.'],
  ['Envio real de e-mail', 'A recuperação de senha gera o link, mas o "e-mail" é simulado no console da API. Falta configurar um serviço de envio (SMTP).'],
]

const Lista = ({ itens, tom }: { itens: string[][]; tom: 'pendente' | 'cancelado' }) => (
  <div className="space-y-3">{itens.map(([t, d], i) => <Card key={t}><div className="flex items-start gap-3"><Tag tom={tom}>{i + 1}</Tag><div><h2 className="font-semibold">{t}</h2><p className="mt-1 text-sm text-muted">{d}</p></div></div></Card>)}</div>
)

export default function Lacunas() {
  return (
    <>
      <PageHeader titulo="Regras em aberto" sub="Pontos para levar ao professor/cliente. Nada foi decidido por conta própria." />
      <Lista itens={REGRAS} tom="pendente" />
      <h2 className="mt-8 mb-3 text-lg font-semibold">Pendências de implementação</h2>
      <Lista itens={PENDENTES} tom="cancelado" />
    </>
  )
}
