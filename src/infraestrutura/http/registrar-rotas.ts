/**
 * Registra todas as rotas da API 
 */
import { FastifyInstance } from 'fastify'
import { rotasDeAutenticacao } from '../../modulos/autenticacao/rotas-autenticacao.js'
import { rotasDeUsuarios } from '../../modulos/usuarios/rotas-usuarios.js'
import { rotasDePapeis } from '../../modulos/papeis/rotas-papeis.js'
import { rotasDePermissoes } from '../../modulos/permissoes/rotas-permissoes.js'
import { rotasDeEmpresas } from '../../modulos/empresas/rotas-empresas.js'
import { rotasDePaginas } from '../../modulos/paginas/rotas-paginas.js'
import { rotasDeAuditoria } from '../../modulos/auditoria/rotas-auditoria.js'
import { rotasDeClientes } from '../../modulos/clientes/rotas-clientes.js'
import { rotasDeFornecedores } from '../../modulos/fornecedores/rotas-fornecedores.js'
import { rotasDeTransportadoras } from '../../modulos/transportadoras/rotas-transportadoras.js'
import { rotasDeConfiguracoes } from '../../modulos/configuracoes/rotas-configuracoes.js'
import { rotasConfiguracaoCompras } from '../../modulos/configuracoes/rotas-configuracao-compras.js'
import { rotasDeCatalogos } from '../../modulos/catalogos/rotas-catalogos.js'
import { rotasDePlanosFinanceiros } from '../../modulos/planos-financeiros/rotas-planos-financeiros.js'
import { rotasDeRecorrenciasFinanceiras } from '../../modulos/recorrencias-financeiras/rotas-recorrencias-financeiras.js'
import { rotasDeAdquirentes } from '../../modulos/adquirentes/rotas-adquirentes.js'
import { rotasDeCartoesPagamento } from '../../modulos/cartoes-pagamento/rotas-cartoes-pagamento.js'
import { rotasParametrosBoleto } from '../../modulos/parametros-boleto/rotas-parametros-boleto.js'
import { rotasDeTiposVeiculo } from '../../modulos/tipos-veiculo/rotas-tipos-veiculo.js'
import { rotasDeCfops } from '../../modulos/cfops/rotas-cfops.js'
import { rotasDeAssinaturaZapsign } from '../../modulos/assinatura-zapsign/rotas-assinatura-zapsign.js'
import { rotasFocusNfe } from '../../modulos/focus-nfe/rotas-focus-nfe.js'
import { rotasEntradaNotas } from '../../modulos/entrada-notas/rotas-entrada-notas.js'
import { rotasContagens } from '../../modulos/contagens/rotas-contagens.js'
import { rotasDeIntegracoes } from '../../modulos/integracoes/rotas-integracoes.js'
import { rotasDeProdutos } from '../../modulos/produtos/rotas-produtos.js'
import { rotasDePedidosCompra } from '../../modulos/pedidos-compra/rotas-pedidos-compra.js'
import { rotasDeOrcamentos } from '../../modulos/orcamentos/rotas-orcamentos.js'
import { rotasPedidosVenda } from '../../modulos/pedidos-venda/rotas-pedidos-venda.js'
import { rotasDeVendasCaixa } from '../../modulos/vendas-caixa/rotas-vendas-caixa.js'
import { rotasDeEstoque } from '../../modulos/estoque/rotas-estoque.js'
import { rotasDeContasAPagar } from '../../modulos/contas-a-pagar/rotas-contas-a-pagar.js'
import { rotasDeContasAReceber } from '../../modulos/contas-a-receber/rotas-contas-a-receber.js'
import { rotasDeContas } from '../../modulos/contas/rotas-contas.js'
import { rotasDePendencias } from '../../modulos/pendencias/rotas-pendencias.js'
import { rotasDeEnderecosWms } from '../../modulos/enderecos-wms/rotas-enderecos-wms.js'
import { rotasDeEstruturaWms } from '../../modulos/estrutura-wms/rotas-estrutura-wms.js'
import { rotasDeRequisicoesWms } from '../../modulos/requisicoes-wms/rotas-requisicoes-wms.js'
import { rotasJobs } from '../../modulos/jobs/rotas-jobs.js'
import { rotasDeUploads } from './rotas-uploads.js'
import { rotasDoPortalFornecedor } from '../../modulos/portal-fornecedor/rotas-portal-fornecedor.js'
import { rotasConciliacaoBancaria } from '../../modulos/conciliacao-bancaria/rotas-conciliacao-bancaria.js'
import { rotasRelatorioEstoque } from '../../modulos/relatorios-estoque/rotas-relatorio-estoque.js'
import { rotasJornadas } from '../../modulos/jornadas/rotas-jornadas.js'
import { rotasSugestaoCompras } from '../../modulos/sugestao-compras/rotas-sugestao-compras.js'
import { rotasCargos } from '../../modulos/cargos/rotas-cargos.js'
import { rotasFuncionarios } from '../../modulos/funcionarios/rotas-funcionarios.js'
import { rotasDesempenho } from '../../modulos/desempenho/rotas-desempenho.js'
import { rotasFeriados } from '../../modulos/feriados/rotas-feriados.js'

/**
 * Conecta cada módulo às suas rotas HTTP.
 */
export async function registrarRotas(aplicacao: FastifyInstance): Promise<void> {
  await aplicacao.register(rotasDeAutenticacao, { prefix: '/auth' })
  await aplicacao.register(rotasDeUsuarios, { prefix: '/users' })
  await aplicacao.register(rotasDePapeis, { prefix: '/roles' })
  await aplicacao.register(rotasDePermissoes, { prefix: '/permissions' })
  await aplicacao.register(rotasDeEmpresas, { prefix: '/companies' })
  await aplicacao.register(rotasDeClientes, { prefix: '/clientes' })
  await aplicacao.register(rotasDeFornecedores, { prefix: '/fornecedores' })
  await aplicacao.register(rotasDeTransportadoras, { prefix: '/transportadoras' })
  await aplicacao.register(rotasDeProdutos, { prefix: '/produtos' })
  await aplicacao.register(rotasDePedidosCompra, { prefix: '/pedidos-compra' })
  await aplicacao.register(rotasDeOrcamentos, { prefix: '/orcamentos' })
  await aplicacao.register(rotasPedidosVenda, { prefix: '/pedidos-venda' })
  await aplicacao.register(rotasDeVendasCaixa, { prefix: '/receber-pagamento' })
  await aplicacao.register(rotasDeEstoque, { prefix: '/estoque' })
  await aplicacao.register(rotasDeContasAPagar, { prefix: '/contas-a-pagar' })
  await aplicacao.register(rotasDeContasAReceber, { prefix: '/contas-a-receber' })
  await aplicacao.register(rotasDeContas, { prefix: '/contas' })
  await aplicacao.register(rotasConciliacaoBancaria)
  await aplicacao.register(rotasRelatorioEstoque, { prefix: '/relatorios' })
  await aplicacao.register(rotasJornadas, { prefix: '/jornadas' })
  await aplicacao.register(rotasCargos, { prefix: '/cargos' })
  await aplicacao.register(rotasFuncionarios, { prefix: '/funcionarios' })
  await aplicacao.register(rotasDesempenho, { prefix: '/desempenho-lancamentos' })
  await aplicacao.register(rotasFeriados, { prefix: '/feriados' })
  await aplicacao.register(rotasSugestaoCompras, { prefix: '/sugestao-compras' })
  await aplicacao.register(rotasDePendencias, { prefix: '/pendencias' })
  await aplicacao.register(rotasDeEnderecosWms, { prefix: '/enderecos-wms' })
  await aplicacao.register(rotasDeEstruturaWms, { prefix: '/estrutura-wms' })
  await aplicacao.register(rotasDeRequisicoesWms, { prefix: '/requisicoes' })
  await aplicacao.register(rotasDePaginas, { prefix: '/paginas' })
  await aplicacao.register(rotasDeAuditoria, { prefix: '/auditoria' })
  await aplicacao.register(rotasDeConfiguracoes, { prefix: '/configuracoes' })
  await aplicacao.register(rotasConfiguracaoCompras, { prefix: '/configuracoes-compras' })
  await aplicacao.register(rotasDePlanosFinanceiros, { prefix: '/planos-financeiros' })
  await aplicacao.register(rotasDeRecorrenciasFinanceiras, { prefix: '/recorrencias-financeiras' })
  await aplicacao.register(rotasDeAdquirentes, { prefix: '/adquirentes' })
  await aplicacao.register(rotasDeCartoesPagamento, { prefix: '/cartoes-pagamento' })
  await aplicacao.register(rotasParametrosBoleto, { prefix: '/parametros-boleto' })
  await aplicacao.register(rotasDeTiposVeiculo, { prefix: '/tipos-veiculo' })
  await aplicacao.register(rotasDeCfops, { prefix: '/cfops' })
  await aplicacao.register(rotasDeCatalogos, { prefix: '' })
  await aplicacao.register(rotasDeAssinaturaZapsign, { prefix: '/zapsign' })
  await aplicacao.register(rotasFocusNfe, { prefix: '/focus-nfe' })
  await aplicacao.register(rotasEntradaNotas, { prefix: '/entrada-notas' })
  await aplicacao.register(rotasContagens, { prefix: '/contagens' })
  await aplicacao.register(rotasDeIntegracoes, { prefix: '/integracoes' })
  await aplicacao.register(rotasJobs, { prefix: '/jobs' })
  await aplicacao.register(rotasDeUploads, { prefix: '/uploads' })
  await aplicacao.register(rotasDoPortalFornecedor, { prefix: '/portal-fornecedor' })
}
