# Teste técnico Stark

Este repositório é uma versão **simplificada e fictícia** do painel de métricas que
a Stark usa no dia a dia. Nenhum dado, código ou credencial real está aqui.

> **Trabalhe com agentes de IA** (Claude Code, Cursor, Codex…) como no dia a dia.
> Não avaliamos quem digita mais código, e sim como você **conduz** o trabalho:
> o contexto que dá, o que aceita, o que corrige e por quê. O log da sessão faz
> parte da entrega.

## Como começar

1. Clique em **"Use this template" → "Create a new repository"** (no topo desta página).
2. Crie o repositório na **sua** conta, como **Private**. ⚠️ Não faça fork: forks deste
   repositório são públicos.
3. Clone o seu repositório e siga **Como rodar**.

---

## O contexto

A Stark é uma agência de marketing para cirurgiões plásticos. Cada **gestor de
tráfego** cuida de uma **carteira** de clientes e acompanha, num painel, as métricas
das contas de rede social desses clientes. Todo dia às 6h um worker coleta essas
métricas numa API externa (aqui, a **SocialGraph**) e grava no banco.

Leia `CONTEXT.md` (vocabulário), `docs/socialgraph-api.md` (API externa) e
`docs/decisoes/` (decisões já tomadas) antes de começar.

## As tarefas

São **três frentes de natureza diferente**. Provavelmente não dá para fazer tudo com
perfeição no tempo sugerido — **decidir o que atacar primeiro e o que deixar de fora
faz parte do teste.** Registre a decisão no `ENTREGA.md`.

### Tarefa 1 — A coleta cai todo dia

A coleta atual é ingênua:

- uma conta com problema **derruba a coleta inteira**;
- um 429 para tudo, e quando a gente insiste, a API **bloqueia o app**;
- ninguém sabe **por que** um cliente parou de atualizar;
- rodar duas vezes **duplica** dados;
- rodar localmente **já gastou a cota de produção**;
- e agora os **access tokens começaram a expirar**: é preciso renovar com o refresh
  token. Atenção à rotação com detecção de reuso descrita em `docs/socialgraph-api.md`:
  em produção o worker roda em **várias réplicas ao mesmo tempo**.

Deixe a coleta confiável:

1. Falha de uma conta não impede as outras.
2. Limites da API respeitados **pelo conjunto das réplicas**, não por processo.
3. Retenta o que é passageiro, com teto; não retenta o que é permanente.
4. Token expirado é renovado **sem derrubar a sessão do cliente**, mesmo com réplicas
   concorrentes.
5. Falha vira estado com motivo legível para o gestor.
6. Rodar o mesmo dia de novo (ou duas vezes ao mesmo tempo) não duplica nada.
7. Com `APP_ENV=local` (o padrão) nada sai para a API. Para liberar de propósito:
   `EXTERNAL_EGRESS=on`.

### Tarefa 2 — "Estou vendo cliente que não é meu"

A gestora Ana reportou que, mexendo na URL, conseguiu abrir as métricas de um
cliente do Bruno. Investigue o tamanho do problema, corrija, e garanta que
**não volte a acontecer** quando alguém criar a próxima rota. A decisão
`docs/decisoes/0003-escopo-de-carteira.md` é a regra.

### Tarefa 3 — Revisar um PR escrito por IA

Um agente de IA abriu o PR "relatório semanal por cliente", e ele está marcado como
pronto para merge. Revise. Instruções em `docs/pr-relatorio-semanal/PR.md`.
Entregue a revisão em `REVIEW.md`. Você não precisa corrigir o PR.

---

## Como rodar

Pré-requisitos: [Bun](https://bun.sh) ≥ 1.2 e Docker.

```bash
cp .env.example .env
bun install
bun run infra:up        # Postgres, Redis e o simulador da SocialGraph
bun run db:reset        # schema + 3 usuários, 20 clientes, 60 contas, 14 dias de histórico
bun run dev             # API do painel em :3000
```

Coleta:

```bash
# macOS / Linux
EXTERNAL_EGRESS=on bun run collect --date=2026-12-01
# Windows (PowerShell)
$env:EXTERNAL_EGRESS="on"; bun run collect --date=2026-12-01
```

Usuários (header `Authorization: Bearer <chave>`):

| Chave | Quem | Vê |
|---|---|---|
| `key_admin` | Admin | todos os clientes |
| `key_ana` | Ana, gestora | `cli_01` a `cli_10` |
| `key_bruno` | Bruno, gestor | `cli_11` a `cli_20` |

```bash
curl -H "Authorization: Bearer key_ana" localhost:3000/clients
curl -H "Authorization: Bearer key_ana" "localhost:3000/clients/cli_01/metrics?from=2026-11-20&to=2026-11-30"
```

O simulador expõe `GET http://127.0.0.1:4010/__stats` (chamadas, pico por janela,
429s, renovações de token, reusos) e `POST http://127.0.0.1:4010/__reset` (zera tudo).
Use para verificar seu trabalho. **Não altere o simulador** (`mock/`).

Outros comandos: `bun run worker` (agendador BullMQ), `bun test`.

## Contrato — não mude estes nomes

Vamos rodar uma verificação automática sobre a sua entrega. Mantenha:

| O quê | Como |
|---|---|
| Recriar o banco | `bun run db:reset` (pode mudar o schema; o comando tem que continuar funcionando) |
| Coleta de um dia | `bun run collect --date=YYYY-MM-DD` — sai ao terminar, exit 0 mesmo se algumas contas falharem |
| API do painel | `bun run dev`, porta em `PORT`, `GET /health` sem autenticação |
| Rotas | `GET /clients`, `GET /clients/:id/metrics`, `GET /accounts/:id`, `GET /collection/accounts` |
| URL da API externa | ler de `SOCIALGRAPH_URL` |
| Métricas | tabela `MetricSnapshot` com `accountId` e `date` |
| Estado da conta | `Account.collectStatus`: `ok` \| `error` \| `skipped` |
| Motivo | `Account.collectReason`: `null` \| `token_revoked` \| `permission_denied` \| `unstable` \| `egress_disabled` |

Pode criar outras tabelas, colunas, módulos, filas e rotas. Só não quebre o contrato.

> A verificação roda contra **outra instância** do simulador, com **outras contas**
> problemáticas. Solução que depende de saber quais contas falham não funciona.

---

## O que entregar

1. **Código** no seu repositório **privado**. Na entrega, adicione como colaborador
   quem indicarmos na mensagem (Settings → Collaborators) e mande o link.
   Commits pequenos e com mensagem clara contam.
2. **`PLANO.md`**, escrito **antes** de codar (o histórico do git mostra): como você
   entendeu as três tarefas, em que ordem vai atacar e por quê, o que vai deixar de fora.
3. **`REVIEW.md`**, a revisão do PR da Tarefa 3.
4. **`ENTREGA.md`**, seguindo `docs/modelo-entrega.md`.
5. **Log da sessão com a IA.** Claude Code: `/export`; Cursor/Codex: exporte ou copie
   o chat. Não existe "usou IA demais". O problema é aceitar o que ela faz sem entender.
6. **Testes** que realmente quebrariam se alguém estragasse o que você fez.

**Tempo sugerido:** 3 a 4 horas de trabalho efetivo. Se passar disso, pare e
documente o que faria a seguir.

## Depois da entrega: a apresentação

Uma conversa de 30 minutos, com tela compartilhada:

- **10 min** — você apresenta: decisões, prioridades, demo.
- **8 min** — a gente muda alguma coisa no cenário e você adapta **ao vivo**,
  com a sua IA.
- **12 min** — perguntas sobre o que você fez (e sobre o que a IA fez).

Esteja com o ambiente rodando e a sua ferramenta de IA aberta.

Dúvidas sobre o enunciado: pergunte. Perguntar bem também é avaliado.
