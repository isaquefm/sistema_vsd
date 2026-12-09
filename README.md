# SVD — Sistema de Viagens Corporativas e Reembolso de Despesas

Sistema da **Nexa Consultoria** para o ciclo completo de uma viagem a trabalho:
solicitação → aprovação (gestor e, quando preciso, diretoria) → reservas → adiantamento →
viagem → prestação de contas → conferência → acerto → encerramento.

Cada perfil vê só o que lhe cabe (viajante, gestor, agente de viagens, financeiro,
diretor financeiro e administrador). Todo evento fica no histórico da viagem e na auditoria.

## Stack

| Camada | Tecnologia |
| --- | --- |
| Front-end | React 19, Vite, TypeScript, Tailwind CSS 4, Zustand, React Router, Recharts |
| Back-end | Node.js 22.13+ (testado no 26), Express 5, TypeScript (tsx) |
| Banco | SQLite pelo módulo nativo `node:sqlite` (sem compilação). O `database/schema.sql` também roda no PostgreSQL com pequenos ajustes, indicados no cabeçalho do arquivo. |
| Segurança | Senhas com bcrypt (`bcryptjs`), sessão com JWT, perfil checado no servidor |
| Testes | Vitest (domínio e critérios de aceite) e Supertest (API) |

As regras de negócio ficam em `src/domain/` e são **as mesmas no front e no back**:
o servidor importa esse código pelo alias `@dominio/*` (veja `server/tsconfig.json`).

```
src/domain/      regras (regras.ts), fluxo da viagem (fluxo.ts), status, permissões, tipos, seed
src/             telas React (pages/), componentes, store (Zustand) e cliente da API (api.ts)
server/src/      API Express: app.ts (rotas), auth.ts (login/JWT/senha), repo.ts (SQL), db.ts
server/test/     testes da API
database/        schema.sql e seed.sql (entregáveis)
docs/            manual do usuário, DER e fluxograma
```

## Como instalar

Pré-requisito: **Node.js 22.13 ou mais novo** (inclui o `npm`).

```bash
npm ci                    # dependências do front
npm ci --prefix server    # dependências do servidor
```

## Configurar o `.env`

```bash
cp server/.env.example server/.env
```

| Variável | Para quê | Padrão |
| --- | --- | --- |
| `PORT` | Porta da API | `3333` |
| `SVD_JWT_SEGREDO` | Segredo que assina o JWT. **Troque.** É obrigatório com `NODE_ENV=production` | valor de desenvolvimento |
| `SVD_JWT_VALIDADE` | Duração da sessão | `8h` |
| `SVD_DB` | Arquivo do banco SQLite | `server/dados/svd.db` |
| `SVD_URL_FRONT` | Endereço do front (CORS e link de redefinição de senha) | `http://localhost:5173` |
| `SVD_DEMO` | `1` usa a data simulada da demonstração (10/12/2026) e mostra o botão “+1 dia”; `0` usa a data real | `1` |

## Criar o banco

O banco é criado sozinho na primeira vez que a API sobe: ela roda `database/schema.sql` e depois `database/seed.sql`.
Para apagar e recriar com os dados de demonstração:

```bash
npm run db:reset
```

Para criar o banco à mão com o cliente do SQLite:

```bash
sqlite3 server/dados/svd.db < database/schema.sql
sqlite3 server/dados/svd.db < database/seed.sql
```

O `seed.sql` é gerado a partir de `src/domain/seed.ts` (`npm --prefix server run db:seed`). Assim o protótipo e o banco têm os mesmos dados.

## Rodar

Em dois terminais:

```bash
npm run dev:api   # API em http://localhost:3333/api
npm run dev       # front em http://localhost:5173 (o Vite encaminha /api para a API)
```

Os comprovantes enviados ficam em `server/uploads/`.

## Rodar os testes

```bash
npm test            # domínio e critérios de aceite (front)
npm run test:api    # API (Supertest, banco em memória)
npm run build       # checagem de tipos + build do front
npm run build:api   # checagem de tipos do servidor
```

## Usuários de teste

Senha de **todos**: `Svd@2026`

| Perfil | Nome | E-mail |
| --- | --- | --- |
| VIA — Viajante | Renata Alves | renata.alves@nexa.com.br |
| VIA — Viajante (com prestação atrasada: bloqueado pela RN05) | João Pires | joao.pires@nexa.com.br |
| GES — Gestor | Carlos Menezes | carlos.menezes@nexa.com.br |
| AGV — Agente de viagens | Paula Rocha | paula.rocha@nexa.com.br |
| FIN — Financeiro | Marcos Lima | marcos.lima@nexa.com.br |
| DFI — Diretor financeiro | Helena Duarte | helena.duarte@nexa.com.br |
| ADM — Administrador | Admin Nexa | admin@nexa.com.br |

Há ainda os viajantes Ana Bastos e Lucas Reis, e Pedro Nogueira (inativo, não entra).
A tela de login tem atalhos para esses usuários.

**Esqueci minha senha:** o sistema gera um link de uso único, válido por 1 hora. Como não há envio de
e-mail, o “e-mail” aparece no **console da API**. Abra o link para cadastrar a nova senha.

## Regras implementadas

| Regra | Onde |
| --- | --- |
| RN01 — aéreo com menos de 10 dias de antecedência exige justificativa de urgência | `exigeJustificativaUrgencia`, `fluxo.criar` |
| RN02 — acima de R$ 6.000 ou internacional: gestor e depois diretor financeiro | `exigeDiretoria`, `fluxo.decidir` |
| RN03 — viajante não aprova a própria viagem; gestor viajante vai direto à diretoria | `statusInicial`, `fluxo.decidir` |
| RN04 — adiantamento até 80% de alimentação + transporte local | `limiteAdiantamento` |
| RN05 — prestação em até 5 dias úteis; com prestação vencida não se solicita viagem | `prestacaoVencida`, `fluxo.criar` |
| RN09 — quilometragem pela política (R$/km configurável) | `calcularKm` |
| RN10 — saldo = adiantamento − aprovado (devolver ou reembolsar) | `calcularSaldo`, `resumoAcerto` |
| Glosa automática do excedente ao limite diário da categoria | `aplicarLimiteDiario` |
| Comprovante obrigatório conforme a categoria (configurável) | `exigeComprovante` |
| Despesa pessoal: sempre glosada 100%, mostrada à parte no acerto | `aplicarGlosasAutomaticas`, `resumoAcerto` |
| Custo por projeto e por cliente (com exportação CSV) | `custoPorProjeto`, `custoPorCliente` |
| Devolver a solicitação para ajuste antes da aprovação (T06) | status `devolvida_ajuste`, `fluxo.devolverParaAjuste` |

Pontos que o documento do cliente não define estão na tela **Regras em aberto** (`src/pages/Lacunas.tsx`).

**Fora de escopo:** integração com companhias aéreas e agências, sistema contábil e faturamento.

## Documentação

- [Manual do usuário](docs/manual-usuario.md)
- [DER (Mermaid)](docs/der.md)
- [Fluxograma do ciclo da viagem (Mermaid)](docs/fluxo.md)
