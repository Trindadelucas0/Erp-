import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { TelaVida } from '@/components/vida/tela-vida'

export default function PaginaVidaFornecedor() {
  return <ProtegerRota chaveDaPagina="vida-fornecedor"><TelaVida recurso="vida-fornecedor" caminho="Compras > Vida do fornecedor" titulo="Vida do fornecedor" /></ProtegerRota>
}
