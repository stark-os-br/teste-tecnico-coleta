# 0001 — API e worker são processos separados, com réplicas

**Status:** aceita

## Contexto

A API HTTP atende o painel; o worker roda jobs agendados (BullMQ + Redis).
Em produção cada um roda com 2+ réplicas para não ter ponto único de falha.

## Decisão

- Trabalho pesado ou demorado (coletas, integrações) roda no **worker**, nunca dentro
  de uma requisição HTTP.
- A **UI nunca chama API externa** diretamente: ela lê o que a coleta já gravou.
- Todo job deve tolerar rodar **em mais de uma réplica ao mesmo tempo** e **ser
  reexecutado** (retry do BullMQ, deploy no meio da execução).

## Consequências

Estado compartilhado entre réplicas (contadores, travas, pausas) não pode viver na
memória do processo.
