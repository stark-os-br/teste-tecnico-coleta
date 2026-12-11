# Vocabulário do domínio

- **Cliente** — uma clínica ou médico atendido pela agência. Tem uma ou mais contas.
- **Carteira** — o conjunto de clientes de um gestor. Um gestor **só pode ver** os
  clientes da própria carteira. Dados de um cliente são sigilosos para os outros
  gestores (e mais ainda para fora da agência).
- **Gestor de tráfego** — quem usa o painel no dia a dia. Não é técnico: precisa de um
  motivo legível ("token revogado — pedir ao cliente para reconectar"), não de stack trace.
- **Admin** — vê todas as carteiras.
- **Conta** — perfil do cliente numa rede social, conectado por OAuth (access token +
  refresh token) que o próprio cliente autorizou. O cliente pode revogar a qualquer
  momento (troca de senha, remoção do app).
- **Coleta** — busca diária das métricas de todas as contas na API externa.
  Roda às 6h (horário de Brasília) via worker.
- **Última coleta** — `Account.lastCollectedAt`. O painel mostra para o gestor
  "atualizado há X horas" em cada conta; é o primeiro lugar que ele olha quando um
  cliente reclama de número desatualizado.
- **Snapshot** — as métricas de uma conta num dia. Existe no máximo um por conta por dia.
- **Egress externo** — qualquer chamada que sai da nossa infraestrutura para um
  serviço de terceiro. Custa cota, às vezes dinheiro, e pode afetar a conta do cliente.
