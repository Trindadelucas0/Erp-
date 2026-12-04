# Inventário comparativo atual de rotas

Referência atual: `cliente/design` (`519979d`) da origem contra `main2` (`21c03f7`) do destino. A comparação por caminho encontrou 89 rotas na origem e 64 na `main2`. Das rotas presentes na origem, 26 ainda não existem na `main2`. A `main2` mantém `/relatorios-financeiros`, ausente na origem. **Caminho igual não comprova regra equivalente:** toda rota compartilhada ainda precisa ser reconciliada por tela, API, PostgreSQL, permissões e fluxo.

| Grupo | Rotas ausentes no destino | Estado |
|---|---|---|
| Pessoas/RH | `/admissao/[token]`, `/aprovacoes-pendentes`, `/comprovante-ponto`, `/pessoas/contra-cheques`, `/pessoas/contratacao`, `/pessoas/controle-ponto`, `/pessoas/ferias`, `/pessoas/salarios`, `/pessoas/vale-transporte`, `/terminal-ponto` | `/pessoas/jornadas`, `/pessoas/cargos`, `/funcionarios`, `/pessoas/desempenho` manual e `/pessoas/feriados` estão em etapas base; ponto, folha, benefícios e complementos permanecem pendentes |
| Vendas e logística | `/confirmar-devolucao`, `/devolucoes-venda`, `/entregas`, `/orcamento-cliente/[token]`, `/saldos-endereco`, `/separacao/conferencia`, `/separacao/indicadores`, `/separacao/missao`, `/totem-retirada` | PENDENTE: dependem de venda, caixa, estoque por endereço/lote, financeiro e permissões |
| Fiscal | `/notas-fiscais/apuracao`, `/notas-fiscais/emissao`, `/notas-fiscais/manual` | PENDENTE: comparar com Entrada de Notas e Focus NFe existentes |
| Relatórios | `/dashboard`, `/relatorios/comissao`, `/relatorios/dre`, `/relatorios/vendas` | PENDENTE: métricas dependem de dados operacionais persistidos; `/relatorios/estoque` já está integrado |

Rotas compartilhadas com mudanças relevantes na origem incluem `/clientes`, `/configuracoes`, `/funcionarios`, `/notas-fiscais/emissao`, `/notas-fiscais/manual`, `/orcamentos`, `/pedidos-venda/[id]`, `/pessoas/cargos`, `/pessoas/desempenho`, `/produtos`, `/receber-pagamento`, `/separacao` e `/totem-retirada`, além das 17 telas já registradas no inventário anterior. A origem não possui `/relatorios-financeiros`; a rota permanece preservada na `main2` até substituição funcional explícita.

## Delta incorporado ao recorte em 04/12/2026

O intervalo `d9c48cb..519979d` contém 27 commits e altera 109 arquivos, com 13.128 adições e 684 remoções. O escopo inclui emissão NF-e Focus em homologação, turno e pagamento dividido, missões e conferência WMS, melhorias de Orçamentos, foto de Produto, link público do orçamento, CRM, permissões detalhadas, crédito do cliente, prazo de retirada e desconto máximo por Cargo. A integração deve considerar o estado final completo em `519979d`, não somente o último commit isolado.

Cada linha acima precisa ganhar ID `MIG-*`, situação funcional, regra de origem e destino, telas, serviços, contratos, entidades, dependências, risco e aceite antes da implementação. O agrupamento é preliminar e não define sozinho a ordem de entrega.
