# 0003 — Escopo de carteira é regra de segurança, não de tela

**Status:** aceita

## Contexto

O painel filtra os clientes pela carteira do gestor. Mas filtro na listagem não
protege nada: quem souber (ou adivinhar) o id de um cliente consegue chamar as
rotas de detalhe direto.

## Decisão

- Toda rota que devolve dado de cliente, conta ou métrica aplica o escopo de carteira
  **no servidor**: gestor só acessa clientes onde `managerId` é ele; admin acessa todos.
- Cliente fora do escopo responde **404** (não 403): não confirmamos que o id existe.
- Segredos (tokens de acesso, refresh tokens) **nunca** saem em resposta da API nem em log.
- Rota nova nasce com escopo. Um teste deve impedir que alguém esqueça.

## Consequências

Esquecer o escopo numa rota nova é o erro mais provável e mais caro do sistema.
A proteção precisa ser difícil de esquecer, não depender de cada pessoa lembrar.
