# Inventário comparativo atual de rotas

Referência: `cliente/design` (`519979d`). A comparação exclui `/`, que redireciona. A origem tem 89 rotas e a árvore com Dashboard tem 88. Ainda faltam duas rotas da origem. O destino mantém `/relatorios-financeiros`. A presença de uma rota é conferida separadamente da paridade funcional.

| Grupo | Rotas ausentes no destino | Estado |
|---|---|---|
| Pessoas/RH | `/pessoas/contra-cheques`, `/pessoas/salarios` | Contratação, ponto interno, programação de férias e vale-transporte estão no destino. Biometria, arquivos oficiais de ponto, folha e complementos permanecem pendentes. |
| Vendas e logística | — | Devoluções recebe venda expedida, concilia estoque, lote e reembolso. Na separação, convocação automática, lote de pedidos, leitura por embalagem, metas e produtividade detalhada permanecem pendentes. Emissão fiscal na saída e na devolução segue pendente. |
| Fiscal | — | Existem emissão limitada à homologação, nota avulsa, entrada por XML e registro de apuração por competência. Homologação real, apuração automática, cancelamento fiscal, cenários tributários adicionais e emissão na saída seguem pendentes. |
| Relatórios | `/dashboard`, `/relatorios/comissao`, `/relatorios/vendas` | ROTAS INTEGRADAS: pedidos, devoluções, contas e missões no PostgreSQL. Paridade de indicadores e faixas de comissão pendente. |

Rotas compartilhadas com mudanças relevantes na origem incluem `/clientes`, `/configuracoes`, `/funcionarios`, `/notas-fiscais/emissao`, `/notas-fiscais/manual`, `/orcamentos`, `/pedidos-venda/[id]`, `/pessoas/cargos`, `/pessoas/desempenho`, `/produtos`, `/receber-pagamento`, `/separacao` e `/totem-retirada`, além das 17 telas já registradas no inventário anterior. A origem não possui `/relatorios-financeiros`; a rota permanece preservada na `main2` até substituição funcional explícita.

## Delta incorporado ao recorte em 04/12/2026

O intervalo `d9c48cb..519979d` contém 27 commits e altera 109 arquivos, com 13.128 adições e 684 remoções. O escopo inclui emissão NF-e Focus em homologação, turno e pagamento dividido, missões e conferência WMS, melhorias de Orçamentos, foto de Produto, link público do orçamento, CRM, permissões detalhadas, crédito do cliente, prazo de retirada e desconto máximo por Cargo. A integração deve considerar o estado final completo em `519979d`, não somente o último commit isolado.

Cada linha acima precisa ganhar ID `MIG-*`, situação funcional, regra de origem e destino, telas, serviços, contratos, entidades, dependências, risco e aceite antes da implementação. O agrupamento é preliminar e não define sozinho a ordem de entrega.
