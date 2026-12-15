'use client'

/**
 * Relatórios > Vendas — pedidos de venda do período: faturamento, descontos, devoluções,
 * margem, ticket médio, e as vendas por dia, vendedor, produto, cliente e condição de
 * pagamento, mais a lista de pedidos.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Abas } from '@/components/ui/abas'
import { CardPadrao } from '@/components/ui/card-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { Aviso, mensagemDeErroApi } from '@/components/pessoas/comum'
import { BotaoCsv, Indicador, Periodo, hojeIso, inicioDoMes, moeda as formatarMoeda } from '@/components/relatorios/comum'
import { clienteHttp } from '@/services/api'

type Numero = number | string
type Grupo = { id: string; nome: string; valor: Numero; quantidade: Numero }
type Relatorio = {
  bruto: Numero
  descontos: Numero
  devolvido: Numero
  liquido: Numero
  unidades: Numero
  quantidadePedidos: Numero
  ticketMedio: Numero
  margem: Numero | null
  porDia: Grupo[]
  porVendedor: Grupo[]
  porProduto: Grupo[]
  porCliente: Grupo[]
  porPagamento: Grupo[]
  pedidos: { id: string; numero: string; data: string; clienteNome: string; total: Numero; vendedor?: string }[]
  somenteProprias?: boolean
}

type Aba = 'dia' | 'vendedor' | 'produto' | 'cliente' | 'pagamento' | 'pedidos'

const num = (v: Numero | null | undefined) => Number(v) || 0
const moeda = (v: Numero | null | undefined) => formatarMoeda(num(v))
const dataBr = (iso: string) => iso.split('-').reverse().join('/')
const numeroBr = (v: Numero) => num(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
const pct = (v: Numero) => `${num(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

/** Tabela simples: cabeçalhos e linhas já formatadas; números alinhados à direita. */
function Tabela({ titulo, cabecalhos, direita, linhas }: { titulo: string; cabecalhos: string[]; direita: number[]; linhas: (string | number)[][] }) {
  if (!linhas.length) return <p className="text-sm text-muted-foreground">Nenhuma venda no período.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <caption className="sr-only">{titulo}</caption>
        <thead>
          <tr className="border-b border-border text-left text-muted-foreground">
            {cabecalhos.map((c, i) => (
              <th key={c} scope="col" className={`px-2 py-2 font-medium ${direita.includes(i) ? 'text-right' : ''}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i} className="border-b border-border/60 last:border-0">
              {l.map((v, j) => (
                <td key={j} className={`px-2 py-2 ${direita.includes(j) ? 'text-right tabular-nums' : ''} ${j === 0 ? 'font-medium' : ''}`}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Vendas por dia em barras horizontais (o valor fica escrito ao lado de cada barra). */
function BarrasPorDia({ dias }: { dias: Grupo[] }) {
  if (!dias.length) return <p className="text-sm text-muted-foreground">Nenhuma venda no período.</p>
  const maior = Math.max(...dias.map((d) => num(d.valor)), 1)
  return (
    <ul className="space-y-1.5" aria-label="Vendas por dia">
      {dias.map((d) => (
        <li key={d.id} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-sm">
          <span className="tabular-nums text-muted-foreground">{dataBr(d.id)}</span>
          <span className="h-5 rounded-sm bg-muted" aria-hidden="true">
            <span className="block h-5 rounded-sm bg-primary/80" style={{ width: `${Math.max(2, (num(d.valor) / maior) * 100)}%` }} />
          </span>
          <span className="whitespace-nowrap tabular-nums">
            {moeda(d.valor)}{' '}
            <span className="text-xs text-muted-foreground">
              · {num(d.quantidade)} pedido{num(d.quantidade) === 1 ? '' : 's'}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function Conteudo() {
  const [inicio, setInicio] = useState(inicioDoMes())
  const [fim, setFim] = useState(hojeIso())
  const [dados, setDados] = useState<Relatorio | null>(null)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState<Aba>('dia')

  const carregar = useCallback(async () => {
    setErro('')
    try {
      const { data } = await clienteHttp.get<Relatorio>('/relatorios/vendas', { params: { inicio, fim } })
      setDados(data)
    } catch (e) {
      setErro(mensagemDeErroApi(e, 'Não foi possível montar o relatório de vendas.'))
    }
  }, [inicio, fim])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const totais = useMemo(() => {
    if (!dados) return null
    const bruto = num(dados.bruto)
    const liquido = num(dados.liquido)
    const margem = dados.margem == null ? null : num(dados.margem)
    return {
      bruto,
      liquido,
      descontos: num(dados.descontos),
      devolvido: num(dados.devolvido),
      unidades: num(dados.unidades),
      pedidos: num(dados.quantidadePedidos),
      ticketMedio: num(dados.ticketMedio),
      margem,
      // A API não devolve o percentual pronto; estimamos sobre o líquido do período.
      margemPercentual: margem != null && liquido > 0 ? (margem / liquido) * 100 : null,
    }
  }, [dados])

  // Linhas de cada aba (servem para a tela e para o CSV).
  const secoes = useMemo(() => {
    if (!dados) return null
    return {
      dia: {
        titulo: 'Vendas por dia',
        cabecalhos: ['Data', 'Pedidos', 'Valor'],
        direita: [1, 2],
        linhas: dados.porDia.map((d) => [dataBr(d.id), num(d.quantidade), moeda(d.valor)]),
        csv: dados.porDia.map((d) => [d.id, num(d.quantidade), num(d.valor)]),
      },
      vendedor: {
        titulo: 'Vendas por vendedor',
        cabecalhos: ['Vendedor', 'Pedidos', 'Vendas', 'Ticket médio'],
        direita: [1, 2, 3],
        linhas: dados.porVendedor.map((v) => [
          v.nome,
          num(v.quantidade),
          moeda(v.valor),
          moeda(num(v.quantidade) > 0 ? num(v.valor) / num(v.quantidade) : 0),
        ]),
        csv: dados.porVendedor.map((v) => [
          v.nome,
          num(v.quantidade),
          num(v.valor),
          num(v.quantidade) > 0 ? num(v.valor) / num(v.quantidade) : 0,
        ]),
      },
      produto: {
        titulo: 'Vendas por produto',
        cabecalhos: ['Código', 'Produto', 'Quantidade', 'Vendas'],
        direita: [2, 3],
        linhas: dados.porProduto.map((p) => [p.id.slice(0, 8), p.nome, numeroBr(p.quantidade), moeda(p.valor)]),
        csv: dados.porProduto.map((p) => [p.id, p.nome, num(p.quantidade), num(p.valor)]),
      },
      cliente: {
        titulo: 'Vendas por cliente',
        cabecalhos: ['Cliente', 'Pedidos', 'Vendas'],
        direita: [1, 2],
        linhas: dados.porCliente.map((c) => [c.nome, num(c.quantidade), moeda(c.valor)]),
        csv: dados.porCliente.map((c) => [c.nome, num(c.quantidade), num(c.valor)]),
      },
      pagamento: {
        titulo: 'Vendas por condição de pagamento',
        cabecalhos: ['Condição de pagamento', 'Pedidos', 'Vendas', '% das vendas'],
        direita: [1, 2, 3],
        linhas: dados.porPagamento.map((x) => [
          x.nome,
          num(x.quantidade),
          moeda(x.valor),
          pct(totais && totais.bruto > 0 ? (num(x.valor) / totais.bruto) * 100 : 0),
        ]),
        csv: dados.porPagamento.map((x) => [x.nome, num(x.quantidade), num(x.valor)]),
      },
      pedidos: {
        titulo: 'Pedidos do período',
        cabecalhos: ['Pedido', 'Data', 'Cliente', 'Vendedor', 'Valor'],
        direita: [4],
        linhas: dados.pedidos.map((x) => [x.numero, dataBr(x.data), x.clienteNome, x.vendedor ?? 'Sem vendedor', moeda(x.total)]),
        csv: dados.pedidos.map((x) => [x.numero, x.data, x.clienteNome, x.vendedor ?? '', num(x.total)]),
      },
    } satisfies Record<Aba, { titulo: string; cabecalhos: string[]; direita: number[]; linhas: (string | number)[][]; csv: (string | number)[][] }>
  }, [dados, totais])

  const atual = secoes?.[aba]

  return (
    <div className="min-w-0 space-y-6">
      <TituloPagina caminho="Relatórios > Vendas">Relatório de vendas</TituloPagina>
      <CardPadrao titulo="Período" descricao="Pedidos de venda pela data do pedido, sem os cancelados. Valores dos produtos, sem frete.">
        <Periodo inicio={inicio} fim={fim} aoMudarInicio={setInicio} aoMudarFim={setFim} />
        {dados?.somenteProprias && <p className="mt-3 text-xs text-muted-foreground">Você está vendo só as suas vendas.</p>}
      </CardPadrao>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {dados && secoes && atual && totais && (
        <>
          <section aria-label="Totais do período" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Indicador rotulo="Faturamento" valor={moeda(totais.bruto)} detalhe={`${totais.pedidos} pedido${totais.pedidos === 1 ? '' : 's'}`} />
            <Indicador rotulo="Ticket médio" valor={moeda(totais.ticketMedio)} detalhe={`${numeroBr(totais.unidades)} itens vendidos`} />
            <Indicador rotulo="Devoluções" valor={moeda(totais.devolvido)} detalhe={`Líquido: ${moeda(totais.liquido)}`} tom={totais.devolvido ? 'alerta' : undefined} />
            <Indicador
              rotulo="Margem bruta (estimada)"
              valor={totais.margem == null ? '—' : moeda(totais.margem)}
              detalhe={
                totais.margemPercentual == null
                  ? `descontos dados: ${moeda(totais.descontos)}`
                  : `${pct(totais.margemPercentual)} · descontos dados: ${moeda(totais.descontos)}`
              }
              tom={totais.margem != null && totais.margem < 0 ? 'ruim' : 'bom'}
            />
          </section>

          <CardPadrao
            titulo={atual.titulo}
            acoes={<BotaoCsv nome={`vendas_${aba}_${inicio}_${fim}.csv`} linhas={[atual.cabecalhos, ...atual.csv]} />}
          >
            <div className="space-y-4">
              <Abas
                abaAtiva={aba}
                aoMudar={(id) => setAba(id as Aba)}
                abas={[
                  { id: 'dia', rotulo: 'Por dia' },
                  { id: 'vendedor', rotulo: 'Por vendedor', contador: dados.porVendedor.length },
                  { id: 'produto', rotulo: 'Por produto', contador: dados.porProduto.length },
                  { id: 'cliente', rotulo: 'Por cliente', contador: dados.porCliente.length },
                  { id: 'pagamento', rotulo: 'Por pagamento' },
                  { id: 'pedidos', rotulo: 'Pedidos', contador: dados.pedidos.length },
                ]}
              />
              {aba === 'dia' ? (
                <>
                  <BarrasPorDia dias={dados.porDia} />
                  <details>
                    <summary className="cursor-pointer text-xs text-muted-foreground">Ver em tabela</summary>
                    <div className="pt-2">
                      <Tabela titulo={atual.titulo} cabecalhos={atual.cabecalhos} direita={atual.direita} linhas={atual.linhas} />
                    </div>
                  </details>
                </>
              ) : (
                <Tabela titulo={atual.titulo} cabecalhos={atual.cabecalhos} direita={atual.direita} linhas={atual.linhas} />
              )}
            </div>
          </CardPadrao>
        </>
      )}
    </div>
  )
}

export default function PaginaRelatorioVendas() {
  return (
    <ProtegerRota chaveDaPagina="relatorio-vendas">
      <Conteudo />
    </ProtegerRota>
  )
}
