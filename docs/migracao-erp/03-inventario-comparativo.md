# Inventário comparativo atual de rotas

Referência: `cliente/design` (`519979d`). A comparação da árvore com a unidade de missões encontrou 89 rotas na origem e 72 no destino. Ainda faltam 18 rotas da origem. O destino mantém `/relatorios-financeiros`. A presença de uma rota é conferida separadamente da paridade funcional.

| Grupo | Rotas ausentes no destino | Estado |
|---|---|---|
| Pessoas/RH | `/admissao/[token]`, `/aprovacoes-pendentes`, `/comprovante-ponto`, `/pessoas/contra-cheques`, `/pessoas/contratacao`, `/pessoas/controle-ponto`, `/pessoas/ferias`, `/pessoas/salarios`, `/pessoas/vale-transporte`, `/terminal-ponto` | `/pessoas/jornadas`, `/pessoas/cargos`, `/funcionarios`, `/pessoas/desempenho` manual e `/pessoas/feriados` estão em etapas base; ponto, folha, benefícios e complementos permanecem pendentes |
| Vendas e logística | `/confirmar-devolucao`, `/devolucoes-venda` | As três rotas de separação existem com fila manual, alocação por posição, conferência cega e indicadores de eventos. Na comparação com a origem, convocação automática, lote de pedidos, leitura por embalagem, metas e produtividade detalhada permanecem pendentes. A emissão fiscal na saída também segue pendente. |
| Fiscal | `/notas-fiscais/apuracao`, `/notas-fiscais/emissao`, `/notas-fiscais/manual` | PENDENTE: comparar com Entrada de Notas e Focus NFe existentes |
| Relatórios | `/dashboard`, `/relatorios/comissao`, `/relatorios/vendas` | PENDENTE: métricas dependem de dados operacionais persistidos. Estoque e DRE já estão integrados. |

Rotas compartilhadas com mudanças relevantes na origem incluem `/clientes`, `/configuracoes`, `/funcionarios`, `/notas-fiscais/emissao`, `/notas-fiscais/manual`, `/orcamentos`, `/pedidos-venda/[id]`, `/pessoas/cargos`, `/pessoas/desempenho`, `/produtos`, `/receber-pagamento`, `/separacao` e `/totem-retirada`, além das 17 telas já registradas no inventário anterior. A origem não possui `/relatorios-financeiros`; a rota permanece preservada na `main2` até substituição funcional explícita.

## Delta incorporado ao recorte em 04/12/2026

O intervalo `d9c48cb..519979d` contém 27 commits e altera 109 arquivos, com 13.128 adições e 684 remoções. O escopo inclui emissão NF-e Focus em homologação, turno e pagamento dividido, missões e conferência WMS, melhorias de Orçamentos, foto de Produto, link público do orçamento, CRM, permissões detalhadas, crédito do cliente, prazo de retirada e desconto máximo por Cargo. A integração deve considerar o estado final completo em `519979d`, não somente o último commit isolado.

Cada linha acima precisa ganhar ID `MIG-*`, situação funcional, regra de origem e destino, telas, serviços, contratos, entidades, dependências, risco e aceite antes da implementação. O agrupamento é preliminar e não define sozinho a ordem de entrega.
