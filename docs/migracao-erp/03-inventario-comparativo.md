# Inventário comparativo inicial de rotas

Referência: `origin/cliente/design` (`d9c48cb`) da origem contra `main2` (`b99a08b`) do destino. A comparação por caminho encontrou 85 rotas na origem e 57 no destino. Das rotas presentes na origem, 29 não existem no destino. Outras 20 rotas que mudaram na origem desde a base comum também existem no destino. **Caminho igual não comprova regra equivalente.** A análise por API, banco, permissões e fluxo permanece pendente.

| Grupo | Rotas ausentes no destino | Estado |
|---|---|---|
| Pessoas/RH | `/admissao/[token]`, `/aprovacoes-pendentes`, `/comprovante-ponto`, `/funcionarios`, `/pessoas/cargos`, `/pessoas/contra-cheques`, `/pessoas/contratacao`, `/pessoas/controle-ponto`, `/pessoas/desempenho`, `/pessoas/feriados`, `/pessoas/ferias`, `/pessoas/salarios`, `/pessoas/vale-transporte`, `/terminal-ponto` | `/pessoas/jornadas`, `/pessoas/cargos`, `/funcionarios`, `/pessoas/desempenho` manual e `/pessoas/feriados` integradas em etapas base; ponto, folha e demais fluxos pendentes |
| Vendas e logística | `/confirmar-devolucao`, `/devolucoes-venda`, `/entregas`, `/totem-retirada` | PENDENTE: dependem de venda, estoque, financeiro e permissões |
| Fiscal | `/notas-fiscais/apuracao`, `/notas-fiscais/emissao`, `/notas-fiscais/manual` | PENDENTE: comparar com Entrada de Notas e Focus NFe existentes |
| Compras | `/sugestao-compras` | PENDENTE: depende de produtos, estoque, pedidos e histórico |
| Relatórios | `/dashboard`, `/relatorios/comissao`, `/relatorios/dre`, `/relatorios/estoque`, `/relatorios/vendas` | PENDENTE: métricas dependem de dados operacionais persistidos |
| Raiz | `/` | PENDENTE: verificar redirecionamento/navegação; não é necessariamente uma funcionalidade nova |

Rotas existentes no destino que sofreram alteração na origem: `/clientes/aprovacao`, `/clientes`, `/configuracoes`, `/contas-a-pagar`, `/contas-a-receber`, `/enderecos-wms`, `/fornecedores`, `/guardar-mercadorias`, `/login`, `/orcamentos`, `/papeis`, `/pedidos-venda/[id]`, `/produtos`, `/receber-pagamento`, `/receber-pagamento/totem`, `/requisicoes/[id]/executar`, `/separacao`, `/transportadoras`, `/users`. A origem também remove `/relatorios-financeiros`; isso **não autoriza** remover a rota do destino antes de estudar o fluxo atual.

Cada linha acima precisa ganhar ID `MIG-*`, situação funcional, regra de origem e destino, telas, serviços, contratos, entidades, dependências, risco e aceite antes da implementação. O agrupamento é preliminar e não define sozinho a ordem de entrega.
