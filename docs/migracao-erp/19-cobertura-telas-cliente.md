# Cobertura das telas do cliente na main2

Conferência inicial em 03/12/2026, atualizada em 04/12/2026 para a origem `D:\Area de Trabalho\erp-frontend-`, `cliente/design` em `519979d` (89 rotas `page.tsx`). Destino `main2` em `21c03f7`, com 64 rotas. Faltam 26 rotas da origem; `/relatorios-financeiros` existe somente na `main2` e será preservada. **Página copiada sem API Fastify, PostgreSQL, autorização e fluxo conectado não conta como integrada.**

## Recorte completo desta rodada

Esta rodada não se limita ao commit `519979d`. Ela cobre o estado completo da origem nesse commit: todos os commits anteriores, os 27 commits de `d9c48cb..519979d`, as 26 rotas ausentes e as diferenças das rotas já compartilhadas. O delta novo concentra alterações em Orçamentos/Vendas, Recebimento, Separação WMS, NF-e, Produtos, Funcionários/Cargos e permissões.

## 18 telas novas informadas pelo cliente

| Tela | Estado na main2 | Dependência funcional principal |
| --- | --- | --- |
| Dashboard | Pendente | Vendas, devoluções, contas, compras e separação |
| Confirmar devolução | Pendente | Venda e devolução com efeitos no estoque e financeiro |
| Devoluções de vendas | Pendente | Venda, estoque, financeiro e fiscal |
| Entregas | Pendente | Pedido, separação, retirada e entrega |
| Funcionários | MIG-008B na main2: cadastro base com CPF compartilhado, Cargo/Jornada e admissão/desligamento; acesso, dados bancários, múltiplas empresas e benefícios da origem pendentes | Pessoas, cargo, acesso, ponto e folha |
| Sugestão de compras | MIG-004A na main2: cálculo, tela e rascunho no PostgreSQL; MIG-004B (abatimento de devoluções) pendente | Produto, estoque, histórico, fornecedor e parâmetros de compras |
| Totem de retirada | Pendente | Pedido de retirada, pagamento e disparo de separação |
| Notas fiscais — Emissão | Pendente | Venda, fiscal e integração de emissão |
| Notas fiscais — Entrada manual | Pendente | Entrada, itens, CFOP e financeiro |
| Notas fiscais — Apuração | Pendente | Notas de entrada/saída e créditos fiscais |
| Pessoas — Cargos | MIG-008A na main2: cadastro de RH no PostgreSQL; vínculos com Funcionários e Desempenho manual integrados; Salários e acesso por cargo da origem pendentes; Papéis de acesso preservados | Permissões, usuários, métricas, salário e logística |
| Pessoas — Contracheques | Pendente | Funcionários, ponto, salário e benefícios |
| Pessoas — Contratação | Pendente | Funcionários, documentos e aprovação |
| Pessoas — Controle de ponto | Pendente | Funcionários, jornadas e feriados |
| Pessoas — Desempenho | MIG-008C na main2: metas e lançamentos manuais por mês no PostgreSQL; indicadores de ponto da origem pendentes | Cargos, métricas, ponto e lançamentos |
| Pessoas — Férias | Pendente | Funcionários, ponto e folha |
| Pessoas — Jornadas | MIG-011A na main2: cadastro no PostgreSQL e vínculo com Funcionários; ponto e folha pendentes | Funcionários, ponto e feriados |
| Pessoas — Salários | Pendente | Cargos, funcionários e folha |

## 17 telas existentes alteradas

**Clientes:** parcialmente integrada; apenas e-mail opcional com telefone obrigatório (MIG-003A). Comparação funcional restante pendente.

**Configurações:** MIG-003B integrada à `main2`: aba Compras, limites e metas manuais, acompanhamento e aprovação. Proposta automática e demais mudanças da origem ainda pendentes.

**Produtos:** MIG-003C integrada à `main2`: campos de reposição na aba Compras. As outras alterações da origem nesta tela ainda aguardam comparação funcional.

**Ainda sem integração das mudanças da origem:** Contas a pagar, Contas a receber, Endereços WMS, Fornecedores, Guardar mercadorias, Login, Orçamentos, Papéis, Detalhes do pedido de venda, Receber pagamento, Execução de requisição, Separação, Transportadoras e Usuários. A existência dessas rotas na `main` do ERP não comprova equivalência com `cliente/design`.

## Ordem por dependência

1. Configurações de compras, cadastros e condições de pagamento, com contrato próprio na API e PostgreSQL.
2. Vendas, logística e devoluções, incluindo efeitos no estoque e financeiro; depois Totem de retirada e Entregas.
3. Notas fiscais e apuração, preservando as regras fiscais existentes no ERP.
4. Pessoas e RH: Cargos/Funcionários → Jornadas/Feriados/Ponto → Salários/Contracheques/Férias/Desempenho.
5. Dashboard e demais relatórios após suas fontes operacionais estarem disponíveis.

**Já integradas fora da lista de 35:** Relatórios → Estoque (MIG-010A) e Pessoas → Feriados (MIG-008D, calendário base). A `main` do ERP e a origem permanecem preservadas.
