# Manual rápido do usuário — SVD

O SVD acompanha a viagem a trabalho do pedido até o acerto de contas.
Ao entrar, cada pessoa vê **Minhas pendências**: a lista do que está esperando por ela, com prazo e prioridade.
O sino no topo mostra as notificações. Toda ação fica registrada no histórico da viagem.

**Meu perfil:** clique no seu nome, no topo, para ver seus dados e trocar a senha.
**Histórico:** no detalhe da viagem, o histórico pode ser filtrado por texto (ação, comentário ou pessoa) e por perfil.

**Entrar:** use seu e-mail e senha. Se esquecer a senha, clique em *Esqueci minha senha*: você recebe um link válido por 1 hora.
(Na demonstração, a senha de todos é `Svd@2026`, e o link aparece no console do servidor.)

## O ciclo de uma viagem, por perfil

### 1. Viajante — solicitar
1. **Viagens → Solicitar viagem.** Preencha em 4 passos: dados (projeto e motivo), trechos, hospedagem e necessidades, revisão.
2. A estimativa de custo e quem vai aprovar aparecem ao lado, calculadas na hora.
3. **Aéreo com menos de 10 dias de antecedência** exige uma justificativa de urgência.
4. As **noites** são calculadas pelas datas dos trechos (pode ajustar).
5. O **adiantamento** é limitado a 80% de alimentação + transporte local; se pedir mais, o valor é ajustado com aviso.
6. Quem tem prestação de contas **vencida** vê o formulário bloqueado e o botão *Prestar contas agora*.

Se o aprovador **devolver para ajuste**, a pendência *Corrigir solicitação* mostra o que foi pedido.
Corrija e clique em *Reenviar solicitação*.

### 2. Gestor e diretor financeiro — aprovar
1. **Aprovações** lista as viagens esperando sua decisão, com o prazo (2 dias úteis desde a chegada na sua alçada). O gestor vê só as viagens da própria equipe.
2. Confira roteiro, estimativa e histórico. Depois **Aprovar**, **Reprovar** (justificativa obrigatória) ou **Devolver para ajuste** (diga o que corrigir).
3. Acima de **R$ 6.000** ou **internacional**, a aprovação do gestor encaminha a viagem ao **diretor financeiro**.
4. Ninguém aprova a própria viagem. Quando o viajante é gestor, a viagem vai direto à diretoria.

### 3. Agente de viagens — reservar
1. **Reservas** mostra as viagens aprovadas.
2. Para cada passagem e hospedagem, informe fornecedor, localizador e valor e clique em *Registrar e emitir*.
3. Se o valor passar da estimativa em mais de 10%, escreva a justificativa: o gestor é avisado.
4. Com tudo emitido, clique em **Marcar reservas como emitidas**. O viajante e o financeiro são avisados.

### 4. Financeiro — adiantamento
Em **Reservas (adiantamento)**, libere o adiantamento solicitado das viagens com reservas emitidas.

### 5. Viajante — viajar e prestar contas
1. No detalhe da viagem: **Iniciar viagem** a partir da data de ida e **Registrar retorno** a partir da data de volta (antes disso os botões ficam desativados).
2. A partir do retorno, você tem **5 dias úteis** para prestar contas (barra de prazo em **Despesas**).
3. **Lançar despesa:** categoria, data, valor, descrição e comprovante (PDF, imagem ou *Tirar foto* no celular). A categoria diz se o comprovante é obrigatório.
   A data precisa estar dentro da viagem; 1 dia antes da ida ou depois da volta ainda é aceito, mas aparece como *Fora do período* para o financeiro.
4. **Quilometragem:** informe os km. O valor é calculado pela política (ex.: 120 km × R$ 1,10 = R$ 132,00).
5. O que passar do **limite diário** da categoria (ex.: alimentação R$ 150/dia) é glosado automaticamente: o aviso aparece na linha e o resumo já mostra o glosado e o saldo **previstos**.
6. **Despesa pessoal** pode ser registrada, mas nunca é reembolsada: aparece à parte no resumo.
7. Clique em **Enviar prestação**. O botão só libera quando todos os comprovantes obrigatórios estão anexados.

### 6. Financeiro — conferir e fazer o acerto
1. **Conferência:** *Iniciar conferência* e, para cada despesa, **Aceitar**, **Glosar parcial** (valor e justificativa) ou **Devolver ao viajante** (comprovante ilegível, por exemplo).
2. **Concluir conferência** calcula o saldo = adiantamento − aprovado:
   - comprovante devolvido → volta ao viajante para corrigir;
   - saldo positivo → o viajante devolve (ex.: 800 − 650 = **R$ 150**). Depois clique em **Confirmar devolução e encerrar**;
   - saldo zero ou negativo → a viagem é encerrada (negativo = a empresa reembolsa).

### 7. Diretor financeiro, gestor e financeiro — acompanhar custos
**Relatórios** mostra custo total, aprovado, estimado, glosas e prestações atrasadas. Os filtros são por projeto e setor.
O gráfico *Estimado × realizado por projeto* abre as viagens de cada projeto.
A tabela **Custos reembolsáveis por cliente** tem o botão **Exportar CSV** (abre no Excel).

### 8. Administrador — cadastros e política
**Administração** tem três abas:
- **Usuários e perfis:** criar e editar usuários, perfil, setor, gestor e situação. A senha inicial é obrigatória para um usuário novo.
- **Setores e projetos:** não é possível excluir setor com pessoas nem projeto com viagens.
- **Categorias e políticas:** se a categoria exige comprovante, o limite diário e o valor por km.

## Dúvidas comuns

- **“Solicitação bloqueada (RN05)”**: há prestação de contas vencida. Abra *Minhas pendências* e envie a prestação.
- **Não consigo cancelar**: depois da emissão das reservas, o cancelamento ainda não tem regra definida.
- **A tela mostra “Regra em aberto”**: são pontos que o cliente ainda precisa decidir. A lista completa fica com o administrador (*Regras em aberto*, no menu dele).
- **Que dia é hoje no sistema?** Na demonstração, a data aparece no topo, ao lado do botão *+1 dia*.
