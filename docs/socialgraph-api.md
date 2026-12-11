# SocialGraph API — contrato

Base (local): `http://127.0.0.1:4010`

## Autenticação

Toda chamada de dados envia:

- `Authorization: Bearer <access token da conta>`
- `X-App-Id: <id do app>` (o nosso: `stark-sandbox`)

Cada conta tem um par de tokens obtido quando o cliente autorizou o app:
um **access token** (curta duração) e um **refresh token**.

## Insights de uma conta

```
GET /v1/accounts/{externalId}/insights?date=YYYY-MM-DD
```

Resposta de sucesso (`200`):

```json
{ "data": { "followers": 4210, "reach": 1830, "impressions": 5120 } }
```

Todas as respostas trazem o header `X-App-Usage: {"call_count": 47}` — o percentual
do limite do app já consumido na janela atual.

## Renovação de token (OAuth 2.0, refresh com rotação)

```
POST /v1/oauth/token
Content-Type: application/json
X-App-Id: stark-sandbox

{ "grant_type": "refresh_token", "refresh_token": "<refresh token atual>" }
```

Resposta (`200`):

```json
{ "access_token": "...", "refresh_token": "...", "expires_in": 3600 }
```

- **Rotação:** cada renovação devolve um **novo refresh token** e invalida o anterior.
  Guarde os dois tokens novos.
- **Detecção de reuso:** se um refresh token que já foi trocado for usado de novo,
  a API entende como token vazado e **revoga a sessão inteira da conta**. A partir
  daí, o cliente precisa reconectar a conta manualmente.
- Erros: `400 { "error": "invalid_grant", "error_description": "..." }`.

## Limites

| Escopo | Limite |
|---|---|
| Por app (`X-App-Id`) | **30 chamadas a cada 10 segundos** (inclui `/oauth/token`) |
| Por conta | **3 chamadas a cada 10 segundos** |

As janelas são fixas, alinhadas ao relógio (00s–09s, 10s–19s, …).

Acima do limite: `429` com header `Retry-After` (segundos). **Insistir depois do 429
agrava**: muitas chamadas rejeitadas na mesma janela bloqueiam o app inteiro por
alguns minutos (`429`, código `368`).

## Erros

O corpo de erro tem o formato `{ "error": { "code": <n>, "error_subcode": <n>?, "message": "<texto>" } }`.

| HTTP | code | subcode | Significado |
|---|---|---|---|
| 400 | 100 | | Requisição inválida |
| 401 | 190 | 463 | Access token expirado — renove com o refresh token |
| 401 | 190 | 460 | Sessão revogada (pelo cliente ou por reuso de refresh token) — reconectar |
| 403 | 10 | | O app não tem permissão nesta conta |
| 404 | 803 | | Conta não encontrada |
| 429 | 4 / 32 / 368 | | Limite do app / limite da conta / app bloqueado |
| 500, 503 | 1, 2 | | Instabilidade do lado da API |

## Observações de quem já integrou

- A API às vezes demora muito para responder. Não há garantia de resposta.
- Já vimos `200` com corpo que não era JSON válido.
- A documentação oficial nem sempre descreve tudo o que a API faz.
