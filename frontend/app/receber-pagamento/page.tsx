'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Printer, Plus } from 'lucide-react'
import { FormularioOperacaoCaixa, TurnoCaixaCard, type PagamentoConfirmado, type SituacaoCaixa } from '@/components/receber-pagamento/operacao-caixa'
import { ComprovanteRecebimento } from '@/components/receber-pagamento/comprovante-recebimento'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { BadgeStatus } from '@/components/ui/badge-status'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import {
  CHAVE_AVISO,
  fraseSeparacoes,
  rotuloFormaPagamento,
  type FormaPagamentoUi,
} from '@/lib/receber-pagamento-desenvolvimento'
import {
  formaPadraoDoOrcamento,
  formatarMoeda,
  rotuloCondicaoPagamento,
  totalLinhaOrcamento,
  type OrcamentoListaReceber,
  type OrcamentoRecebimento,
} from '@/lib/receber-pagamento-orcamento'
import { OPCOES_VENDEDOR_ORCAMENTO } from '@/lib/orcamento-layout'
import { clienteHttp } from '@/services/api'
import { useRouterComTransicao as useRouter } from '@/components/compartilhado/provedor-transicao-telas'

type VendaPaga = {
  id: string
  numero: number
  clienteNome: string
  status: string
  formaPagamento: string | null
  separacoes: number[]
}

function rotuloVendedor(id: string) {
  const rotulo = OPCOES_VENDEDOR_ORCAMENTO.find((item) => item.value === id)?.label
  return rotulo ?? (id || '—')
}

function ConteudoDaPagina() {
  const roteador = useRouter()
  const { perfil } = useSessaoDoUsuario()
  const podeCriar = usePermissao('vendas:create')
  const [lista, setLista] = useState<OrcamentoListaReceber[]>([])
  const [vendas, setVendas] = useState<VendaPaga[]>([])
  const [filtro, setFiltro] = useState('')
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  const orcamentoAtual = useRef<string | null>(null)
  const [detalhe, setDetalhe] = useState<OrcamentoRecebimento | null>(null)
  const [forma, setForma] = useState<FormaPagamentoUi>('dinheiro')
  const [caixa, setCaixa] = useState<SituacaoCaixa>()
  const [erroCaixa, setErroCaixa] = useState('')
  const [pagamentos, setPagamentos] = useState<PagamentoConfirmado[]>([])
  const [modoBoleto, setModoBoleto] = useState(false)
  const [erro, setErro] = useState('')
  const [erroReceber, setErroReceber] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false)
  const [gravando, setGravando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [ultimaFormaPaga, setUltimaFormaPaga] = useState<string | null>(null)

  const empresaNome = useMemo(() => {
    const empresaId = typeof window !== 'undefined' ? localStorage.getItem('empresaAtivaId') : null
    const empresas = perfil?.empresas ?? []
    const ativa = empresas.find((e) => e.company.id === empresaId) ?? empresas[0]
    return ativa?.company.name ?? 'Empresa'
  }, [perfil])

  const carregar = useCallback(() => {
    setCarregando(true)
    setErro('')
    Promise.all([
      clienteHttp.get<{ orcamentos: OrcamentoListaReceber[] }>('/receber-pagamento/a-receber'),
      clienteHttp.get<{ vendas: VendaPaga[] }>('/receber-pagamento'),
    ])
      .then(([aReceber, pagas]) => {
        setLista(aReceber.data.orcamentos ?? [])
        setVendas(pagas.data.vendas ?? [])
      })
      .catch((falha: unknown) => {
        setErro(extrairMensagemApi(falha, 'Não foi possível carregar os orçamentos.'))
      })
      .finally(() => setCarregando(false))
  }, [])

  useEffect(() => {
    const texto = sessionStorage.getItem(CHAVE_AVISO)
    if (texto) {
      sessionStorage.removeItem(CHAVE_AVISO)
      setAviso(texto)
    }
    carregar()
  }, [carregar])

  const filtrados = useMemo(() => {
    const termo = filtro.trim().toLowerCase()
    if (!termo) return lista
    return lista.filter(
      (item) =>
        item.numero.toLowerCase().includes(termo) ||
        item.clienteNome.toLowerCase().includes(termo)
    )
  }, [filtro, lista])

  const selecionado = filtrados.find((item) => item.id === selecionadoId) ?? null

  const carregarCaixa = useCallback(() => {
    setErroCaixa('')
    clienteHttp.get<SituacaoCaixa>('/receber-pagamento/caixa')
      .then(({ data }) => setCaixa(data))
      .catch((falha: unknown) => setErroCaixa(extrairMensagemApi(falha, 'Não foi possível consultar o Caixa.')))
  }, [])

  useEffect(() => { if (podeCriar) carregarCaixa() }, [podeCriar, carregarCaixa])

  async function carregarDetalhe(id: string, condicao: string) {
    orcamentoAtual.current = id
    setCarregandoDetalhe(true)
    setErroReceber('')
    setSelecionadoId(id)
    setUltimaFormaPaga(null)
    setPagamentos([])
    try {
      const { data } = await clienteHttp.get<{ orcamento: OrcamentoRecebimento }>(
        `/receber-pagamento/orcamentos/${id}`
      )
      if (orcamentoAtual.current !== id) return
      setDetalhe(data.orcamento)
      const cond = condicao || data.orcamento.condicaoPagamento
      setForma(
        cond === 'dinheiro' || cond === 'a_vista'
          ? 'dinheiro'
          : formaPadraoDoOrcamento(cond)
      )
      setModoBoleto(cond === 'boleto')
    } catch (falha: unknown) {
      if (orcamentoAtual.current !== id) return
      setDetalhe(null)
      setErroReceber(extrairMensagemApi(falha, 'Não foi possível abrir o orçamento.'))
    } finally {
      if (orcamentoAtual.current === id) setCarregandoDetalhe(false)
    }
  }

  async function receberBoleto() {
    if (!detalhe || !podeCriar || gravando) return
    setGravando(true)
    setErroReceber('')
    try {
      const { data } = await clienteHttp.post<{ venda: { separacoes: number[] } }>(
        `/receber-pagamento/orcamentos/${detalhe.id}`, { origem: 'caixa', formaPagamento: 'boleto' },
      )
      if (orcamentoAtual.current === detalhe.id) setUltimaFormaPaga('boleto')
      setAviso(fraseSeparacoes(data.venda.separacoes ?? []))
      carregar()
    } catch (falha: unknown) {
      if (orcamentoAtual.current === detalhe.id) setErroReceber(extrairMensagemApi(falha, 'Não foi possível registrar o pagamento por boleto.'))
    } finally { setGravando(false) }
  }

  return (
    <div className="min-w-0 space-y-6">
      <TituloPagina
        caminho="Vendas > Receber pagamento"
        subtitulo="Receba orçamentos enviados. Dinheiro e chamados do totem ficam aqui."
      >
        Receber pagamento
      </TituloPagina>

      {podeCriar && caixa && <TurnoCaixaCard caixa={caixa} aoMudar={carregarCaixa} />}
      {erroCaixa && <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-destructive" role="alert">{erroCaixa}</p>
        <Button type="button" variant="outline" onClick={carregarCaixa}>Tentar novamente</Button>
      </div>}
      {aviso ? (
        <p className="text-sm text-foreground" role="status">
          {aviso}
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <CardPadrao
          titulo="A receber"
          acoes={
            podeCriar ? (
              <Button type="button" variant="outline" onClick={() => roteador.push('/receber-pagamento/totem')}>
                <Plus className="mr-1 size-4 inline" />
                Abrir totem
              </Button>
            ) : null
          }
        >
          <InputPadrao
            rotulo="Buscar"
            value={filtro}
            onChange={(evento) => setFiltro(evento.target.value)}
            placeholder="Número, cliente…"
            className="mb-4 print:hidden"
          />
          {erro ? (
            <div className="space-y-2">
              <p className="text-sm text-destructive" role="alert">
                {erro}
              </p>
              <Button type="button" variant="outline" onClick={carregar}>
                Tentar de novo
              </Button>
            </div>
          ) : carregando ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : filtrados.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum orçamento a receber.</p>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <caption className="sr-only">Orçamentos a receber</caption>
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="px-2 py-2 font-medium">Nº</th>
                    <th className="px-2 py-2 font-medium">Data</th>
                    <th className="px-2 py-2 font-medium">Cliente</th>
                    <th className="px-2 py-2 font-medium">Total</th>
                    <th className="px-2 py-2 font-medium">Forma</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((item) => (
                    <tr
                      key={item.id}
                      className={`cursor-pointer border-b border-border/70 ${selecionadoId === item.id ? 'bg-primary/10' : ''}`}
                      onClick={() => void carregarDetalhe(item.id, item.condicaoPagamento)}
                    >
                      <td className="px-2 py-3 font-medium">{item.numero}</td>
                      <td className="px-2 py-3">{item.data}</td>
                      <td className="px-2 py-3">{item.clienteNome}</td>
                      <td className="px-2 py-3">{formatarMoeda(item.total)}</td>
                      <td className="px-2 py-3">
                        {item.chamadoAtendente ? (
                          <BadgeStatus variante="pendente">Chamado</BadgeStatus>
                        ) : (
                          rotuloCondicaoPagamento(item.condicaoPagamento)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardPadrao>

        <CardPadrao titulo={detalhe ? `Orçamento ${detalhe.numero}` : 'Detalhe do pagamento'}>
          {carregandoDetalhe ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : !detalhe ? (
            <p className="text-sm text-muted-foreground">Selecione um orçamento na lista.</p>
          ) : (
            <>
              <div className="print:hidden">
                <p className="font-medium">{detalhe.clienteNome}</p>
                <p className="text-sm text-muted-foreground">
                  {detalhe.data} · {rotuloVendedor(detalhe.vendedorId)}
                </p>
                <ul className="mt-4 space-y-2 text-sm">
                  {detalhe.itens.map((item) => (
                    <li key={item.id} className="flex justify-between gap-2 border-b border-border/60 pb-1">
                      <span>
                        {item.descricao || item.codigo} · {item.quantidade}
                      </span>
                      <span>{formatarMoeda(totalLinhaOrcamento(item))}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-lg font-bold text-primary">
                  Total: {formatarMoeda(detalhe.total)}
                </p>

                {podeCriar && !ultimaFormaPaga && <>
                  <Button type="button" className="mt-3" variant="outline" disabled={gravando} onClick={() => setModoBoleto((v) => !v)}>
                    {modoBoleto ? 'Escolher outras formas de pagamento' : 'Pagamento por boleto'}
                  </Button>
                  {modoBoleto ? <div className="mt-3 space-y-2">
                    {erroReceber && <p className="text-destructive" role="alert">{erroReceber}</p>}
                    <BotaoPrimario type="button" disabled={gravando} onClick={() => void receberBoleto()}>
                      {gravando ? 'Registrando…' : 'Registrar pagamento por boleto'}
                    </BotaoPrimario>
                  </div> : caixa && <FormularioOperacaoCaixa key={detalhe.id} caixa={caixa} orcamentoId={detalhe.id}
                    total={detalhe.total} inicialmente={forma}
                    aoReceber={(venda) => {
                      if (orcamentoAtual.current === detalhe.id) {
                        setUltimaFormaPaga(venda.formaPagamento)
                        setPagamentos(venda.pagamentos)
                      }
                      setAviso(fraseSeparacoes(venda.separacoes))
                      carregar()
                      carregarCaixa()
                    }} />}
                </>}
                <Button type="button" variant="outline" className="mt-3" onClick={() => window.print()}>
                  <Printer className="mr-1 size-4" />
                  Imprimir
                </Button>
              </div>

              {ultimaFormaPaga ? (
                <div className="mt-6 border-t pt-4">
                  <ComprovanteRecebimento
                    empresaNome={empresaNome}
                    orcamento={detalhe}
                    formaPagamento={ultimaFormaPaga}
                    pagamentos={pagamentos}
                    pago
                  />
                </div>
              ) : (
                <div className="hidden print:block">
                  <ComprovanteRecebimento
                    empresaNome={empresaNome}
                    orcamento={detalhe}
                    formaPagamento={forma}
                    pago={false}
                  />
                </div>
              )}
            </>
          )}
        </CardPadrao>
      </div>

      <CardPadrao titulo="Vendas pagas">
        {carregando ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : vendas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma venda paga.</p>
        ) : (
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">Vendas pagas</caption>
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="px-2 py-2 font-medium">Nº</th>
                  <th className="px-2 py-2 font-medium">Cliente</th>
                  <th className="px-2 py-2 font-medium">Forma</th>
                  <th className="px-2 py-2 font-medium">Separações</th>
                </tr>
              </thead>
              <tbody>
                {vendas.map((venda) => (
                  <tr key={venda.id} className="border-b border-border/70">
                    <td className="px-2 py-3 font-medium">{venda.numero}</td>
                    <td className="px-2 py-3">{venda.clienteNome}</td>
                    <td className="px-2 py-3">{rotuloFormaPagamento(venda.formaPagamento)}</td>
                    <td className="px-2 py-3">{venda.separacoes.join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardPadrao>
    </div>
  )
}

export default function PaginaReceberPagamento() {
  return (
    <ProtegerRota chaveDaPagina="receber-pagamento">
      <ConteudoDaPagina />
    </ProtegerRota>
  )
}
