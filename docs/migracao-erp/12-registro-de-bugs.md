# Linha de base e problemas preexistentes

Em 03/12/2026, no checkout original do destino em `b99a08b`:

| Verificação | Resultado |
|---|---|
| `npm test -- --run` | 132 arquivos e 1.072 testes aprovados |
| `npx tsc --noEmit --incremental false` | Reprovado por erros de tipos preexistentes; exemplos em `scripts/criar-pedido-saint-gobain-teste.ts`, `scripts/preparar-teste-separacao.ts`, testes de configurações/contagens e repositório de recorrências financeiras |
| Build, lint e testes do frontend | Ainda não executados nesta etapa |
| Testes com PostgreSQL isolado | Aguardam provisionamento do banco próprio |

Os erros de tipos precisam ser levantados integralmente e tratados em unidade própria antes de usar TypeScript como gate de regressão da migração. Nenhum deles foi atribuído à `main2`, que ainda não contém alterações de código.
