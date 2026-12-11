'use client'

/**
 * Relatórios › Dashboard: vendas (dia, mês, ano), financeiro (pagar e receber) e
 * operação (missões abertas e pedidos expedidos). Dados de GET /relatorios/dashboard.
 */
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { Aviso, mensagemDeErroApi } from '@/components/pessoas/comum'
import { clienteHttp } from '@/services/api'
import { formatarMoeda } from '@/lib/rh/folha'
import { cn } from '@/lib/utils'

type Numero = number | string
type ResumoVendas = { bruto: Numero; devolvido: Numero; liquido: Numero; pedidos: number }
type Pendencias = { emAberto: Numero; vencidas: Numero; venceHoje: Numero; proximosDias: Numero }
type Dashboard = {
  hoje: string
  vendas: { dia: ResumoVendas; mes: ResumoVendas; ano: ResumoVendas }
  pagar: Pendencias
  receber: Pendencias
  missoesAbertas: number
  expedidas: number
}

const num = (v: Numero | null | undefined) => Number(v) || 0
const moeda = (v: Numero | null | undefined) => formatarMoeda(num(v))

function Bloco({ titulo, children, link }: { titulo: string; children: React.ReactNode; link?: { href: string; rotulo: string } }) {
  return (
    <section className="space-y-3" aria-label={titulo}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">{titulo}</h2>
        {link && (
          <Link href={link.href} className="text-sm font-medium text-primary underline-offset-2 hover:underline">
            {link.rotulo}
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

function Cartao({ titulo, children, className }: { titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-2 rounded-lg border border-border bg-card p-4', className)}>
      <h3 className="text-sm font-medium text-muted-foreground">{titulo}</h3>
      {children}
    </div>
  )
}

function CartaoVendas({ titulo, v, contra }: { titulo: string; v: ResumoVendas; contra: string }) {
  const liquido = num(v.liquido)
  const pedidos = num(v.pedidos)
  const ticket = pedidos > 0 ? liquido / pedidos : 0
  return (
    <Cartao titulo={titulo}>
      <p className="text-2xl font-semibold tabular-nums">{moeda(liquido)}</p>
      <p className="text-sm text-muted-foreground">
        {pedidos} pedido(s) · ticket médio {moeda(ticket)}
        {num(v.devolvido) > 0 && ` · devoluções −${moeda(v.devolvido)}`}
      </p>
      <p className="text-xs text-muted-foreground">{contra}</p>
    </Cartao>
  )
}

function CartaoContas({ titulo, c }: { titulo: string; c: Pendencias }) {
  return (
    <Cartao titulo={titulo}>
      <p className="text-2xl font-semibold tabular-nums">{moeda(c.emAberto)}</p>
      <p className="text-sm text-muted-foreground">em aberto</p>
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between gap-2">
          <dt className={num(c.vencidas) > 0 ? 'font-semibold text-destructive' : ''}>{num(c.vencidas) > 0 ? '⚠ Vencidas' : 'Vencidas'}</dt>
          <dd className={cn('tabular-nums', num(c.vencidas) > 0 && 'font-semibold text-destructive')}>{moeda(c.vencidas)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Vence hoje</dt>
          <dd className="tabular-nums">{moeda(c.venceHoje)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Próximos 7 dias</dt>
          <dd className="tabular-nums">{moeda(c.proximosDias)}</dd>
        </div>
      </dl>
    </Cartao>
  )
}

function Conteudo() {
  const [dados, setDados] = useState<Dashboard | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const { data } = await clienteHttp.get<Dashboard>('/relatorios/dashboard')
      setDados(data)
    } catch (falha) {
      setErro(mensagemDeErroApi(falha, 'Não foi possível carregar o dashboard.'))
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <TituloPagina caminho="Relatórios > Dashboard">Dashboard</TituloPagina>
        <div className="flex items-center gap-3">
          {dados?.hoje && (
            <p className="text-xs text-muted-foreground">
              Referência: {dados.hoje.split('-').reverse().join('/')}
            </p>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => void carregar()} disabled={carregando}>
            {carregando ? 'Atualizando...' : 'Atualizar'}
          </Button>
        </div>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {!dados && carregando && <p className="text-sm text-muted-foreground">Carregando…</p>}

      {dados && (
        <>
          <Bloco titulo="Vendas" link={{ href: '/pedidos-venda', rotulo: 'Ver pedidos de venda' }}>
            <div className="grid gap-3 md:grid-cols-3">
              <CartaoVendas titulo="Vendas do dia" v={dados.vendas.dia} contra="Pedidos do dia menos devoluções." />
              <CartaoVendas titulo="Vendas neste mês" v={dados.vendas.mes} contra="Pedidos do mês menos devoluções." />
              <CartaoVendas titulo="Vendas neste ano" v={dados.vendas.ano} contra="Pedidos do ano menos devoluções." />
            </div>
            <p className="text-xs text-muted-foreground">Vendas = pedidos de venda do período menos as devoluções já recebidas.</p>
          </Bloco>

          <Bloco titulo="Financeiro">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <CartaoContas titulo="Contas a pagar" c={dados.pagar} />
                <Link href="/contas-a-pagar" className="text-sm font-medium text-primary underline-offset-2 hover:underline">
                  Abrir contas a pagar
                </Link>
              </div>
              <div className="space-y-1">
                <CartaoContas titulo="Contas a receber" c={dados.receber} />
                <Link href="/contas-a-receber" className="text-sm font-medium text-primary underline-offset-2 hover:underline">
                  Abrir contas a receber
                </Link>
              </div>
            </div>
          </Bloco>

          <Bloco titulo="Operação" link={{ href: '/separacao', rotulo: 'Ver fila de separação' }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Cartao titulo="Missões de separação abertas">
                <p className="text-2xl font-semibold tabular-nums">{num(dados.missoesAbertas)}</p>
                <p className="text-sm text-muted-foreground">Aguardando ou em separação agora.</p>
              </Cartao>
              <Cartao titulo="Pedidos expedidos">
                <p className="text-2xl font-semibold tabular-nums">{num(dados.expedidas)}</p>
                <p className="text-sm text-muted-foreground">Pedidos liberados para entrega ou retirada.</p>
              </Cartao>
            </div>
          </Bloco>
        </>
      )}
    </div>
  )
}

export default function PaginaDashboard() {
  return (
    <ProtegerRota chaveDaPagina="dashboard">
      <Conteudo />
    </ProtegerRota>
  )
}
