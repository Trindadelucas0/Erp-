import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { DashboardVendas } from '@/components/relatorios/visao-vendas'

export default function PaginaDashboard() {
  return <ProtegerRota chaveDaPagina="dashboard"><DashboardVendas /></ProtegerRota>
}
