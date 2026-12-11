# 0002 — "Dia" é o dia da agência, não o dia UTC

**Status:** aceita

## Contexto

Os servidores rodam em UTC. Às 21h de Brasília já é o dia seguinte em UTC, e isso
já fez relatório mostrar "hoje" errado.

## Decisão

Toda data de negócio ("coleta do dia", "métricas de ontem") é calculada no fuso
`America/Sao_Paulo`. Colunas de dia usam tipo `date`, sem hora.
