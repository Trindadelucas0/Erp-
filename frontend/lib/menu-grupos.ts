import type { LucideIcon } from 'lucide-react'
import {
  Archive,
  Banknote,
  HandCoins,
  Landmark,
  Bell,
  Building2,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  Factory,
  FileInput,
  FileText,
  MapPin,
  Package,
  PackageCheck,
  ScrollText,
  SearchCheck,
  Settings,
  Shield,
  ShoppingCart,
  Truck,
  UserCheck,
  UserCog,
  Users,
  CalendarDays,
  Warehouse,
} from 'lucide-react'
import type { PaginaDoSistema } from '@/types/sessao'

export type GrupoDoMenu = {
  id: string
  rotulo: string
  chaves: readonly string[]
}

export const GRUPOS_DO_MENU: readonly GrupoDoMenu[] = [
  {
    id: 'cadastros',
    rotulo: 'Cadastros',
    chaves: [
      'clientes',
      'clientes-aprovacao',
      'fornecedores',
      'transportadoras',
      'produtos',
      'funcionarios',
      'cadastros',
    ],
  },
  {
    id: 'vendas',
    rotulo: 'Vendas',
    chaves: ['orcamentos', 'pedidos-venda', 'receber-pagamento', 'devolucoes-venda', 'vida-cliente'],
  },
  {
    id: 'compras',
    rotulo: 'Compras',
    chaves: ['pedidos-compra', 'sugestao-compras', 'entrada-notas', 'auditoria-entradas', 'vida-fornecedor'],
  },
  {
    id: 'logistica',
    rotulo: 'Logística',
    chaves: [
      'contagens',
      'estoque',
      'enderecos-wms',
      'saldos-endereco',
      'entregas',
      'totem-retirada',
      'confirmar-devolucao',
      'requisicoes',
      'guardar-mercadorias',
      'separacao',
      'separacao-missao',
      'separacao-conferencia',
      'separacao-indicadores',
    ],
  },
  {
    id: 'notas-fiscais',
    rotulo: 'Notas fiscais',
    chaves: ['emissao-fiscal', 'nota-fiscal-manual', 'apuracao-fiscal'],
  },
  {
    id: 'financeiro',
    rotulo: 'Financeiro',
    chaves: [
      'contas-a-pagar',
      'contas-a-receber',
      'fluxo-de-caixa',
      'conciliacao-bancaria',
      'movimentacoes-financeiras',
      'extratos-bancarios',
      'relatorios-financeiros',
    ],
  },
  {
    id: 'relatorios',
    rotulo: 'Relatórios',
    chaves: ['dashboard', 'relatorio-vendas', 'comissao-vendas', 'relatorio-estoque', 'relatorio-dre'],
  },
  {
    id: 'pessoas',
    rotulo: 'Pessoas',
    chaves: ['cargos', 'jornadas', 'feriados', 'desempenho', 'contratacao', 'aprovacoes-pendentes', 'controle-ponto', 'terminal-ponto', 'comprovante-ponto', 'ferias', 'vale-transporte', 'salarios-rh', 'contracheques-rh'],
  },
]

const CHAVES_AVULSAS = [
  'pendencias',
  'configuracoes',
  'auditoria',
] as const

const ICONES_POR_CHAVE: Record<string, LucideIcon> = {
  cadastros: Building2,
  clientes: Users,
  fornecedores: Factory,
  transportadoras: Truck,
  produtos: Package,
  orcamentos: FileText,
  'pedidos-venda': ShoppingCart,
  'receber-pagamento': HandCoins,
  'vida-cliente': UserCheck,
  'pedidos-compra': ShoppingCart,
  'sugestao-compras': ShoppingCart,
  'entrada-notas': FileInput,
  contagens: ClipboardCheck,
  'auditoria-entradas': SearchCheck,
  'vida-fornecedor': Factory,
  estoque: Warehouse,
  'relatorio-estoque': FileText,
  'relatorio-dre': FileText,
  'enderecos-wms': MapPin,
  'saldos-endereco': MapPin,
  entregas: Truck,
  'totem-retirada': Truck,
  requisicoes: ClipboardList,
  'guardar-mercadorias': Archive,
  separacao: PackageCheck,
  'contas-a-pagar': Banknote,
  'contas-a-receber': CircleDollarSign,
  contas: Landmark,
  'fluxo-de-caixa': CircleDollarSign,
  'conciliacao-bancaria': Landmark,
  'movimentacoes-financeiras': ScrollText,
  'extratos-bancarios': FileText,
  'relatorios-financeiros': FileText,
  pendencias: Bell,
  configuracoes: Settings,
  usuarios: UserCog,
  papeis: Shield,
  auditoria: ScrollText,
  jornadas: CalendarDays,
  cargos: UserCog,
  funcionarios: Users,
  desempenho: ClipboardCheck,
  feriados: CalendarDays,
  'clientes-aprovacao': UserCheck,
}

export type ItemMontadoDoMenu = {
  tipo: 'item'
  pagina: PaginaDoSistema
}

export type GrupoMontadoDoMenu = {
  tipo: 'grupo'
  id: string
  rotulo: string
  filhos: PaginaDoSistema[]
}

export type EntradaDoMenu = ItemMontadoDoMenu | GrupoMontadoDoMenu

export function iconeDaPagina(chave: string): LucideIcon {
  return ICONES_POR_CHAVE[chave] ?? Package
}

export function paginaEstaAtiva(caminhoAtual: string, pagina: PaginaDoSistema): boolean {
  const caminhoBase = pagina.caminho.split('?')[0]
  if (pagina.chave === 'configuracoes') {
    return caminhoAtual === '/configuracoes' || caminhoAtual.startsWith('/configuracoes/')
  }
  if (caminhoAtual === caminhoBase) return true
  if (caminhoBase !== '/' && caminhoAtual.startsWith(`${caminhoBase}/`)) return true
  return false
}

export function montarEntradasDoMenu(paginas: PaginaDoSistema[]): EntradaDoMenu[] {
  const porChave = new Map(paginas.map((pagina) => [pagina.chave, pagina]))
  if (porChave.has('contas') && !porChave.has('configuracoes')) {
    porChave.set('configuracoes', {
      chave: 'configuracoes',
      caminho: '/configuracoes?aba=financeiro&secao=contas',
      rotulo: 'Configurações',
    })
  }
  const usadas = new Set<string>(['contas'])
  const entradas: EntradaDoMenu[] = []

  for (const grupo of GRUPOS_DO_MENU) {
    const filhos = grupo.chaves
      .map((chave) => porChave.get(chave))
      .filter((pagina): pagina is PaginaDoSistema => Boolean(pagina))
    if (filhos.length === 0) continue
    for (const filho of filhos) usadas.add(filho.chave)
    entradas.push({ tipo: 'grupo', id: grupo.id, rotulo: grupo.rotulo, filhos })
  }

  for (const chave of CHAVES_AVULSAS) {
    const pagina = porChave.get(chave)
    if (!pagina || usadas.has(chave)) continue
    usadas.add(chave)
    entradas.push({ tipo: 'item', pagina })
  }

  for (const pagina of paginas) {
    if (usadas.has(pagina.chave)) continue
    entradas.push({ tipo: 'item', pagina })
  }

  return entradas
}
