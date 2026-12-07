import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { RelatorioVendas } from '@/components/relatorios/visao-vendas'

export default function PaginaRelatorioVendas() {
  return <ProtegerRota chaveDaPagina="relatorio-vendas"><RelatorioVendas /></ProtegerRota>
}
