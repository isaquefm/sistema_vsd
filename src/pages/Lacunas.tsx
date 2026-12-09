import { Card, PageHeader, Tag } from '../components/ui'

const ITENS = [
  ['Devolver para ajuste antes da aprovação', 'A T06 tem o botão, mas o fluxo não possui status de retorno antes da aprovação ("Devolvida ao viajante" só existe para a prestação). Botão desabilitado com a etiqueta "Regra em aberto".'],
  ['Cancelamento depois da emissão das reservas', 'O documento não diz quem pode cancelar nem como tratar custos. O protótipo só cancela antes da emissão; depois mostra "Regra em aberto".'],
  ['Diretor financeiro como viajante', 'A RN03 não cobre este caso. O sistema exibe aviso "Regra em aberto" e bloqueia a solicitação/aprovação.'],
  ['Matriz de permissões (C/V/E/A/I/*)', 'Ilegível na cópia disponível; as duas leituras se contradisseram. Permissões em src/domain/permissoes.ts, com // CONFIRMAR NA MATRIZ: quem registra reservas, quem vê/cria prestação (FIN) e quem cancela e quando.'],
  ['RN06, RN07, RN08 e RN11', 'Texto original indisponível. Deixadas como TODO em src/domain/regras.ts, sem comportamento inventado.'],
  ['Nomes das telas T02 a T04', 'Deduzidos; centralizados em NOMES_TELAS (src/domain/permissoes.ts).'],
  ['Limite diário de hospedagem', 'A glosa automática soma os lançamentos do mesmo dia e categoria. Uma conta de hotel de várias noites lançada numa só data é glosada pelo limite de 1 diária. Confirmar se o viajante deve lançar por noite ou se o limite deve multiplicar pelas noites.'],
]
export default function Lacunas() {
  return (
    <>
      <PageHeader titulo="Regras em aberto" sub="Pontos para levar ao professor/cliente. Nada foi decidido por conta própria." />
      <div className="space-y-3">{ITENS.map(([t, d], i) => <Card key={t}><div className="flex items-start gap-3"><Tag tom="pendente">{i + 1}</Tag><div><h2 className="font-semibold">{t}</h2><p className="mt-1 text-sm text-muted">{d}</p></div></div></Card>)}</div>
    </>
  )
}
