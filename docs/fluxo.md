# Fluxo da viagem

Ciclo solicitação → aprovação → reservas → adiantamento → viagem → prestação → conferência → acerto → encerramento.
As raias indicam quem age em cada etapa. Os status são os de `src/domain/status.ts`.

## Fluxograma por perfil

```mermaid
flowchart TD
    subgraph VIA[Viajante]
        A([Início]) --> B{Prestação de contas<br/>vencida? RN05}
        B -- sim --> B1[/Bloqueado: regularizar a prestação/]
        B -- não --> C[Preenche a solicitação<br/>projeto, trechos, noites, adiantamento]
        C --> D{Aéreo com menos de<br/>10 dias? RN01}
        D -- sim --> D1[Justifica a urgência]
        D -- não --> E
        D1 --> E[Envia a solicitação]
        AJ[Corrige e reenvia] --> E
        V1[Inicia a viagem] --> V2[Registra o retorno]
        V2 --> P1[Lança despesas com comprovante<br/>até 5 dias úteis]
        P1 --> P2[Envia a prestação de contas]
        PC[Corrige os comprovantes] --> P2
        DV[Devolve o saldo ao financeiro]
    end

    subgraph GES[Gestor]
        G1{Analisa}
    end

    subgraph DFI[Diretor financeiro]
        F1{Analisa}
    end

    subgraph AGV[Agente de viagens]
        R1[Registra passagens e hospedagem<br/>fornecedor, localizador, valor]
        R1 --> R2[Marca as reservas como emitidas]
    end

    subgraph FIN[Financeiro]
        AD[Libera o adiantamento<br/>até 80% de alimentação + transporte RN04]
        K1[Confere despesa a despesa<br/>aceita, glosa ou devolve]
        K1 --> K2{Pendência de<br/>comprovante?}
        K2 -- não --> K3{Saldo = adiantamento − aprovado RN10}
        K4[Confirma a devolução]
    end

    E --> X{Viajante é gestor? RN03}
    X -- não --> G1
    X -- sim --> F1
    G1 -- devolve para ajuste --> AJ
    G1 -- reprova --> Z1([Cancelada])
    G1 -- aprova --> Y{Acima de R$ 6.000<br/>ou internacional? RN02}
    Y -- sim --> F1
    Y -- não --> R1
    F1 -- devolve para ajuste --> AJ
    F1 -- reprova --> Z1
    F1 -- aprova --> R1
    R2 --> AD
    R2 --> V1
    P2 --> K1
    K2 -- sim --> PC
    K3 -- "> 0: viajante devolve" --> DV
    DV --> K4 --> Z2([Encerrada])
    K3 -- "≤ 0: empresa reembolsa ou zera" --> Z2
```

Automático na prestação e na conferência: o excedente ao **limite diário** da categoria é glosado (critério 4),
**despesa pessoal** é glosada 100%, e categorias que exigem comprovante não aceitam lançamento sem anexo (critério 6).
Cancelar só é possível antes da emissão das reservas. Depois disso a regra está em aberto (veja *Regras em aberto*).

## Máquina de estados

```mermaid
stateDiagram-v2
    [*] --> aguardando_gestor: solicitação (VIA)
    [*] --> aguardando_diretoria: solicitação (gestor viajante, RN03)
    aguardando_gestor --> aguardando_diretoria: gestor aprova (RN02)
    aguardando_gestor --> aprovada: gestor aprova
    aguardando_gestor --> devolvida_ajuste: devolve para ajuste
    aguardando_diretoria --> aprovada: diretor aprova
    aguardando_diretoria --> devolvida_ajuste: devolve para ajuste
    devolvida_ajuste --> aguardando_gestor: viajante reenvia
    devolvida_ajuste --> aguardando_diretoria: gestor viajante reenvia
    aguardando_gestor --> cancelada: reprova / cancela
    aguardando_diretoria --> cancelada: reprova / cancela
    devolvida_ajuste --> cancelada: cancela
    aprovada --> cancelada: cancela
    aprovada --> reservas_emitidas: AGV emite
    reservas_emitidas --> em_viagem: viajante inicia
    em_viagem --> aguardando_prestacao: registra retorno
    aguardando_prestacao --> prestacao_enviada: envia prestação
    prestacao_enviada --> em_conferencia: FIN inicia
    em_conferencia --> devolvida: comprovante pendente
    devolvida --> prestacao_enviada: viajante corrige
    em_conferencia --> aguardando_acerto: saldo a devolver
    em_conferencia --> encerrada: sem saldo ou reembolso
    aguardando_acerto --> encerrada: FIN confirma devolução
    encerrada --> [*]
    cancelada --> [*]
```
