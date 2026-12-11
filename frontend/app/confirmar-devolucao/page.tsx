'use client'

import { useCallback, useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { CardPadrao } from '@/components/ui/card-padrao'
import { Button } from '@/components/ui/button'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { classesCampo } from '@/components/ui/classes-campo'
import { Aviso, LinhaVazia, LinhasCarregando, Th, hojeIsoLocal, mensagemDeErroApi } from '@/components/pessoas/comum'
import { clienteHttp } from '@/services/api'
import { reduzirFoto } from '@/lib/foto-baixa'

type Linha = { id: string; criadaEm: string; venda: { numero: number; clienteNome: string } }
type Item = {
  id: string; descricao: string; codigo: string | null; unidade: string; quantidade: string; conferida: string
  condicao: 'revenda' | 'avariada' | null; temFoto: boolean; controlaEstoque: boolean
}
type Ficha = { id: string; venda: { numero: number; clienteNome: string }; itens: Item[] }
type Previa = { usaCreditoDaVenda: boolean; credito: string; financeiro: string }
type Plano = { id: string; nome: string }
const moeda = (n: string) => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function Conteudo() {
  const [lista, setLista] = useState<Linha[]>([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(1)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [previa, setPrevia] = useState<Previa | null>(null)
  const [planos, setPlanos] = useState<Plano[]>([])
  const [planoId, setPlanoId] = useState('')
  const [vencimento, setVencimento] = useState(hojeIsoLocal)
  const [restituicao, setRestituicao] = useState('reembolso')
  const [itemId, setItemId] = useState('')
  const [codigo, setCodigo] = useState('')
  const [condicao, setCondicao] = useState<'revenda' | 'avariada'>('revenda')
  const [endereco, setEndereco] = useState('')
  const [lote, setLote] = useState('')
  const [foto, setFoto] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const { data } = await clienteHttp.get<{ lista: Linha[]; total: number }>('/devolucoes-venda/conferencia', { params: { pagina } })
      if (!Array.isArray(data.lista)) throw new Error('A fila de devoluções retornou um formato inválido.')
      setLista(data.lista)
      setTotal(data.total)
      setErro('')
    } catch (falha) {
      setErro(mensagemDeErroApi(falha, 'Não foi possível carregar a fila de devoluções.'))
    } finally { setCarregando(false) }
  }, [pagina])

  useEffect(() => { void carregar() }, [carregar])

  async function atualizarFicha(id: string) {
    const { data } = await clienteHttp.get<Ficha>(`/devolucoes-venda/conferencia/${id}`)
    setFicha(data)
  }

  async function abrir(id: string) {
    setOcupado(true)
    setErro('')
    try {
      const [{ data: d }, { data: r }, { data: p }] = await Promise.all([
        clienteHttp.get<Ficha>(`/devolucoes-venda/conferencia/${id}`),
        clienteHttp.get<Previa>(`/devolucoes-venda/conferencia/${id}/restituicao`),
        clienteHttp.get<Plano[]>('/devolucoes-venda/conferencia/planos'),
      ])
      if (!Array.isArray(d.itens) || !Array.isArray(p)) throw new Error('A ficha da devolução retornou um formato inválido.')
      setFicha(d); setPrevia(r); setPlanos(p); setItemId(d.itens[0]?.id ?? '')
      setPlanoId(''); setCodigo(''); setFoto(''); setMensagem('')
    } catch (falha) { setErro(mensagemDeErroApi(falha, 'Não foi possível abrir a devolução.')) }
    finally { setOcupado(false) }
  }

  async function bipar() {
    if (!ficha || !itemId || !codigo.trim()) return
    setOcupado(true); setErro('')
    try {
      await clienteHttp.post(`/devolucoes-venda/conferencia/${ficha.id}/bipar`, {
        itemId, codigo: codigo.trim(), quantidade: '1', operacaoId: crypto.randomUUID(),
      })
      await atualizarFicha(ficha.id)
      setCodigo(''); setMensagem('Unidade conferida.')
    } catch (falha) { setErro(mensagemDeErroApi(falha, 'Não foi possível conferir o produto.')) }
    finally { setOcupado(false) }
  }

  async function escolherFoto(arquivo?: File) {
    if (!arquivo) return
    try { setFoto(await reduzirFoto(arquivo)) }
    catch (falha) { setErro(falha instanceof Error ? falha.message : 'Não foi possível ler a foto.') }
  }

  async function classificar() {
    if (!ficha || !itemId || !foto) return
    const item = ficha.itens.find((i) => i.id === itemId)
    if (item?.controlaEstoque && !endereco.trim()) return setErro('Informe o endereço WMS de destino.')
    setOcupado(true); setErro('')
    try {
      const [prefixo, base64] = foto.split(',', 2)
      await clienteHttp.post(`/devolucoes-venda/conferencia/${ficha.id}/qualidade`, {
        itemId, condicao, foto: { mimeType: prefixo.includes('image/png') ? 'image/png' : 'image/jpeg', base64 },
        destinoCodigo: item?.controlaEstoque ? endereco.trim() : null,
        lote: item?.controlaEstoque ? lote.trim() || null : null,
      })
      await atualizarFicha(ficha.id)
      setFoto(''); setMensagem('Qualidade registrada.')
    } catch (falha) { setErro(mensagemDeErroApi(falha, 'Não foi possível registrar a qualidade.')) }
    finally { setOcupado(false) }
  }

  async function receber() {
    if (!ficha || !previa) return
    if (Number(previa.financeiro) > 0 && (!planoId || !vencimento)) return setErro('Informe plano de despesa e vencimento.')
    setOcupado(true); setErro('')
    try {
      await clienteHttp.post(`/devolucoes-venda/conferencia/${ficha.id}/receber`, {
        operacaoId: crypto.randomUUID(), restituicao,
        ...(previa.usaCreditoDaVenda ? { creditoConferido: Number(previa.credito).toFixed(2) } : {}),
        ...(Number(previa.financeiro) > 0 ? { planoFinanceiroId: planoId, vencimento } : {}),
      })
      setFicha(null); setPrevia(null); setMensagem('Devolução recebida.')
      await carregar()
    } catch (falha) { setErro(mensagemDeErroApi(falha, 'Não foi possível receber a devolução.')) }
    finally { setOcupado(false) }
  }

  const item = ficha?.itens.find((i) => i.id === itemId)
  const pronta = !!ficha?.itens.length && ficha.itens.every((i) => Number(i.conferida) === Number(i.quantidade) && i.condicao && i.temFoto)

  return <div className="min-w-0 space-y-4">
    <TituloPagina caminho="Logística > Confirmar devolução">Confirmar devolução</TituloPagina>
    {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
    {erro && <Aviso tipo="erro">{erro}</Aviso>}
    <CardPadrao titulo="Devoluções aguardando a mercadoria" acoes={<Button variant="outline" onClick={() => void carregar()} disabled={carregando}>Atualizar</Button>}>
      <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead><tr><Th>Pedido</Th><Th>Cliente</Th><Th>Solicitada em</Th><Th>Ação</Th></tr></thead><tbody>
        {carregando && <LinhasCarregando colunas={4} />}
        {!carregando && lista.length === 0 && <LinhaVazia colunas={4}>Nenhuma devolução pendente.</LinhaVazia>}
        {lista.map((linha) => <tr key={linha.id} className="border-t"><td className="p-2">{linha.venda.numero}</td><td className="p-2">{linha.venda.clienteNome}</td><td className="p-2">{new Date(linha.criadaEm).toLocaleString('pt-BR')}</td><td className="p-2"><Button size="sm" onClick={() => void abrir(linha.id)} disabled={ocupado}>Conferir</Button></td></tr>)}
      </tbody></table></div>
      <div className="mt-3 flex items-center gap-3 text-sm"><Button variant="outline" disabled={pagina === 1 || carregando} onClick={() => setPagina((p) => p - 1)}>Anterior</Button><span>Página {pagina} · {total} devolução(ões)</span><Button variant="outline" disabled={pagina * 25 >= total || carregando} onClick={() => setPagina((p) => p + 1)}>Próxima</Button></div>
    </CardPadrao>
    {ficha && <CardPadrao titulo={`Conferência do pedido ${ficha.venda.numero}`} descricao={ficha.venda.clienteNome}>
      <div className="space-y-4">
        <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-sm"><thead><tr><Th>Produto</Th><Th>Quantidade</Th><Th>Conferida</Th><Th>Qualidade</Th></tr></thead><tbody>{ficha.itens.map((i) => <tr key={i.id} className="border-t"><td className="p-2">{i.descricao}</td><td className="p-2">{i.quantidade} {i.unidade}</td><td className="p-2">{i.conferida}</td><td className="p-2">{i.condicao ?? 'Pendente'}</td></tr>)}</tbody></table></div>
        <SelectPadrao id="item-devolucao" rotulo="Produto a conferir" valor={itemId} aoMudar={(id) => { setItemId(id); setFoto('') }} opcoes={ficha.itens.map((i) => ({ value: i.id, label: i.descricao }))} />
        {item && <div className="space-y-3 rounded border p-3">
          <p className="text-sm">{item.conferida} de {item.quantidade} {item.unidade} conferidos. Código: {item.codigo || 'consulte o cadastro do produto'}.</p>
          {Number(item.conferida) < Number(item.quantidade) && <div className="flex flex-wrap items-end gap-2"><label className="text-sm">Código de barras ou SKU<input className={classesCampo} value={codigo} onChange={(e) => setCodigo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void bipar() } }} /></label><Button onClick={() => void bipar()} disabled={ocupado || !codigo.trim()}>Conferir uma unidade</Button></div>}
          {Number(item.conferida) === Number(item.quantidade) && !item.condicao && <div className="space-y-2">
            <div className="flex gap-2"><Button variant={condicao === 'revenda' ? 'default' : 'outline'} onClick={() => setCondicao('revenda')}>Revenda</Button><Button variant={condicao === 'avariada' ? 'default' : 'outline'} onClick={() => setCondicao('avariada')}>Avariada</Button></div>
            {item.controlaEstoque && <><label className="block text-sm">Endereço WMS de {condicao === 'avariada' ? 'quarentena' : 'destino'}<input className={classesCampo} value={endereco} onChange={(e) => setEndereco(e.target.value)} /></label><label className="block text-sm">Lote, se houver<input className={classesCampo} value={lote} onChange={(e) => setLote(e.target.value)} /></label></>}
            <label className="block text-sm">Foto JPG ou PNG<input type="file" accept="image/jpeg,image/png" onChange={(e) => void escolherFoto(e.target.files?.[0])} className="block" /></label>
            <Button onClick={() => void classificar()} disabled={ocupado || !foto}>Registrar qualidade</Button>
          </div>}
        </div>}
        {previa && <div className="space-y-3 border-t pt-4"><p className="font-medium">Crédito a restituir: {moeda(previa.credito)} · valor financeiro: {moeda(previa.financeiro)}</p>
          {Number(previa.financeiro) > 0 && <><SelectPadrao id="plano-devolucao" rotulo="Plano de despesa" valor={planoId} aoMudar={setPlanoId} opcoes={planos.map((p) => ({ value: p.id, label: p.nome }))} /><label className="block text-sm">Vencimento<input type="date" className={classesCampo} min={hojeIsoLocal()} value={vencimento} onChange={(e) => setVencimento(e.target.value)} /></label><SelectPadrao id="destino-restituicao" rotulo="Destino do valor financeiro" valor={restituicao} aoMudar={setRestituicao} opcoes={[{ value: 'reembolso', label: 'Reembolso' }, { value: 'credito', label: 'Crédito para próxima compra' }]} /></>}
          <Button onClick={() => void receber()} disabled={ocupado || !pronta || (Number(previa.financeiro) > 0 && (!planoId || !vencimento))}>Confirmar recebimento</Button>
        </div>}
      </div>
    </CardPadrao>}
  </div>
}

export default function PaginaConfirmarDevolucao() {
  return <ProtegerRota chaveDaPagina="confirmar-devolucao"><Conteudo /></ProtegerRota>
}
