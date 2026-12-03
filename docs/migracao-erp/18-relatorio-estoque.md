# MIG-010A — Relatórios → Estoque

Referência da origem: `cliente/design` em `d9c48cb`. Estado: análise de contrato; **não integrado**.

## O que a tela da origem mostra

`/relatorios/estoque` exibe seis totais (produtos, valores de custo e venda, zerados, sem giro em 90 dias e cobertura abaixo de sete dias), posição por produto, busca por SKU/nome, filtros de situação e curva ABC e exportação CSV. O endpoint `GET /relatorios/estoque` responde `{ data, linhas, totais }`. A origem calcula o relatório sobre produtos, saldos e itens de pedidos de venda do JSON.

## Equivalentes existentes no destino

- `Produto` guarda SKU, nome de venda, unidade, preços, `ativo` e `controlaEstoque`.
- `EstoqueSaldo` guarda quantidade física, reservada e bloqueada por empresa e produto; o disponível precisa seguir a regra do Kardex (§7.10), não uma subtração local divergente.
- `PedidoVenda` e `PedidoVendaItem` guardam data, produto e quantidade. O destino não tem o mesmo campo `status` de pedido usado no filtro de cancelados da origem; a regra de vendas válidas precisa ser resolvida antes de chamar um número de “vendidos”.
- A API Fastify já protege `/estoque` por sessão, empresa ativa e `estoque:view`. A nova rota deve aplicar as mesmas verificações no servidor e restringir todas as consultas por `companyId`.

## Aceite desta unidade

1. Página nova com os seis totais, tabela, busca, filtros e CSV, sem depender de JSON local.
2. API lê somente dados da empresa ativa no PostgreSQL e calcula giro, cobertura e ABC conforme regras verificadas.
3. Acesso à página e à API respeita permissões; o menu só mostra a página para quem a possui.
4. Testes cobrem isolamento entre empresas, cálculos e rota HTTP; teste com PostgreSQL isolado confirma leitura e ausência de dados cruzados.
5. `DOCUMENTACAO-SISTEMA.md` (mapa, ficha, guia e versão) é atualizado junto com a implementação, seguido de testes pós-merge na `main2`.
