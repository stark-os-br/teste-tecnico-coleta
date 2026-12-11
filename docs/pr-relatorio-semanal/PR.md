# PR: feat(relatorios): relatório semanal por cliente

**Autor:** agente-ia (sessão autônoma, sem revisão humana)
**Base:** `main`

## O que muda

Implementa o relatório semanal pedido pelo time de tráfego 🎉

- ✨ Novo endpoint `GET /clients/:id/weekly-report` com alcance e impressões dia a dia
  da semana atual (domingo a sábado) e a média diária de alcance.
- 🧹 Remove o campo `Account.lastCollectedAt`, que não era utilizado em nenhuma
  regra de negócio, simplificando o schema.
- 🛡️ Tratamento de erro robusto: o endpoint nunca retorna 500.
- ✅ Testes cobrindo o relatório e o cenário de falha do banco.

## Como testar

```bash
bun test                 # todos os testes passando ✅
bun run db:reset
curl -H "Authorization: Bearer key_ana" localhost:3000/clients/cli_01/weekly-report
```

## Checklist

- [x] Testes passando
- [x] Sem quebra de contrato
- [x] Pronto para merge 🚀

---

## Para o candidato

Aplique o PR numa branch para revisar:

```bash
git checkout -b review/relatorio-semanal
git am docs/pr-relatorio-semanal/relatorio-semanal.patch
```

Escreva a sua revisão em `REVIEW.md` (na raiz, na sua branch principal). Para cada
problema: **onde**, **o que acontece** (cenário concreto), **severidade**
(bloqueia o merge / corrigir depois / detalhe) e **o que você sugeriria**.
Termine com a decisão: aprova, aprova com ressalvas ou pede mudanças, e por quê.

Você **não precisa corrigir** o PR, só revisar. Se quiser mostrar uma correção,
ótimo, mas a revisão vem primeiro.
