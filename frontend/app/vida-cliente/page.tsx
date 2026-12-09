import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { TelaVida } from '@/components/vida/tela-vida'

export default function PaginaVidaCliente() {
  return <ProtegerRota chaveDaPagina="vida-cliente"><TelaVida recurso="vida-cliente" caminho="Vendas > Vida do cliente" titulo="Vida do cliente" /></ProtegerRota>
}
