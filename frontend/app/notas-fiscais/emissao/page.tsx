'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useRef, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { DetalheNotaFiscal, statusFiscal } from '@/components/notas-fiscais/detalhe-nota-fiscal'
import { apiFiscal, FormularioNotaFiscal, moedaFiscal, type PedidoFiscal } from '@/components/notas-fiscais/formulario-nota-fiscal'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

type Pedido = Pick<PedidoFiscal, 'id' | 'clienteNome' | 'numero' | 'total'>
type Config = { config: { inscricaoEstadual: string; codigoMunicipio: string; serie: number } | null; homologacaoDisponivel: boolean }
type Linha = { id: string; natureza: string; tipo: string; destinatario: string; total: string; status: string }
type Lista = { lista: Linha[]; total: number; porPagina: number }

function Conteudo() {
  const cria = usePermissao('fiscal-emissao:create')
  const edita = usePermissao('fiscal-emissao:edit')
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [config, setConfig] = useState<Config>()
  const [lista, setLista] = useState<Lista>()
  const [pagina, setPagina] = useState(1)
  const [revisao, setRevisao] = useState(0)
  const [pedidoId, setPedidoId] = useState('')
  const [pedido, setPedido] = useState<PedidoFiscal>()
  const [nota, setNota] = useState('')
  const [editando, setEditando] = useState(false)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const ocupadoRef = useRef(false)

  useEffect(() => {
    const controle = new AbortController()
    Promise.all([
      clienteHttp.get<Config>(apiFiscal + '/config', { signal: controle.signal }),
      clienteHttp.get<Pedido[]>(apiFiscal + '/pedidos', { signal: controle.signal }),
      clienteHttp.get<Lista>(apiFiscal + '/emissao', { params: { pagina }, signal: controle.signal }),
    ]).then(([cfg, ped, notas]) => {
      if (!controle.signal.aborted) { setConfig(cfg.data); setPedidos(ped.data); setLista(notas.data) }
    }).catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível carregar a emissão fiscal.')) })
    return () => controle.abort()
  }, [pagina, revisao])

  async function abrirPedido() {
    if (!pedidoId || ocupadoRef.current) return
    ocupadoRef.current = true
    setOcupado(true); setErro('')
    try {
      const { data } = await clienteHttp.get<PedidoFiscal>(apiFiscal + '/pedidos/' + pedidoId)
      setPedido(data)
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível consultar o pedido.'))
    } finally {
      ocupadoRef.current = false
      setOcupado(false)
    }
  }

  async function salvarConfig(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (ocupadoRef.current) return
    const form = new FormData(e.currentTarget)
    ocupadoRef.current = true
    setOcupado(true); setErro('')
    try {
      await clienteHttp.put(apiFiscal + '/config', {
        inscricaoEstadual: form.get('ie'), codigoMunicipio: form.get('municipio'),
        serie: Number(form.get('serie')), regimeNormal: form.has('regime'),
      })
      setEditando(false)
      setRevisao((v) => v + 1)
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível salvar a configuração.'))
    } finally {
      ocupadoRef.current = false
      setOcupado(false)
    }
  }

  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Notas fiscais > Emissão de NF-e">Emissão de NF-e</TituloPagina>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {nota && <DetalheNotaFiscal key={nota} id={nota} voltar={() => { setNota(''); setRevisao((v) => v + 1) }} />}
    {pedido && !nota && <FormularioNotaFiscal key={pedido.id} pedido={pedido} aoCriar={(id) => { setPedido(undefined); setNota(id) }}
      aoCancelar={() => setPedido(undefined)} />}
    {!pedido && !nota && <>
      <CardPadrao titulo="Empresa emitente">
        {config && <p className="mb-2">{config.homologacaoDisponivel ? 'Focus de homologação configurada.' : 'Falta configurar a Focus de homologação em Configurações → Integrações.'}</p>}
        {edita && !editando && <Button variant="outline" onClick={() => setEditando(true)}>Configurar dados fiscais</Button>}
        {editando && <form className="space-y-3" onSubmit={(e) => void salvarConfig(e)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <InputPadrao rotulo="Inscrição estadual" name="ie" defaultValue={config?.config?.inscricaoEstadual} required maxLength={20} />
            <InputPadrao rotulo="Código IBGE do município" name="municipio" defaultValue={config?.config?.codigoMunicipio} required maxLength={7} />
            <InputPadrao rotulo="Série de homologação" name="serie" type="number" min={1} max={999} required defaultValue={config?.config?.serie ?? 1} />
          </div>
          <label className="flex items-center gap-2"><input name="regime" type="checkbox" required /> Empresa em regime normal</label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={ocupado}>Salvar configuração</Button>
            <Button type="button" variant="outline" disabled={ocupado} onClick={() => setEditando(false)}>Cancelar</Button>
          </div>
        </form>}
      </CardPadrao>
      {cria && <CardPadrao titulo="Emitir de pedido pago">
        <div className="flex flex-wrap items-end gap-2">
          <SelectPadrao rotulo="Pedido de venda" valor={pedidoId} aoMudar={setPedidoId}
            opcoes={pedidos.map((p) => ({ value: p.id, label: p.numero + ' · ' + p.clienteNome + ' · ' + moedaFiscal(p.total) }))} />
          <Button disabled={!pedidoId || ocupado} onClick={() => void abrirPedido()}>Preparar nota do pedido</Button>
          <Button asChild variant="outline"><Link href="/notas-fiscais/manual">Nota fiscal manual</Link></Button>
        </div>
      </CardPadrao>}
      <CardPadrao titulo="Notas da empresa">
        {!lista && !erro && <p role="status">Carregando notas…</p>}
        {lista?.lista.length === 0 && <p>Nenhuma nota preparada.</p>}
        <ul className="space-y-2">{lista?.lista.map((linha) => <li key={linha.id} className="flex flex-wrap justify-between gap-2 border-b border-border py-2">
          <div className="min-w-0"><p className="break-words font-medium">{linha.destinatario}</p>
            <p>{statusFiscal[linha.status]} · {linha.natureza} · {moedaFiscal(linha.total)}</p>
          </div>
          <Button variant="outline" onClick={() => setNota(linha.id)}>Abrir</Button>
        </li>)}</ul>
        {lista && (pagina > 1 || pagina * lista.porPagina < lista.total) && <nav aria-label="Páginas de notas" className="mt-3 flex gap-2">
          <Button variant="outline" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
          <Button variant="outline" disabled={pagina * lista.porPagina >= lista.total} onClick={() => setPagina(pagina + 1)}>Próxima</Button>
        </nav>}
      </CardPadrao>
    </>}
  </main>
}

export default function PaginaEmissaoFiscal() {
  return <ProtegerRota chaveDaPagina="emissao-fiscal"><Conteudo /></ProtegerRota>
}
