'use client'

import { useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

type Pedido = {
  id: string; numero: string; cliente: string; modalidade: 'entrega' | 'retirada'; pronta: boolean
  endereco: string | null; agendadaPara: string | null; hora: string | null; saiuEm: string | null; entregueEm: string | null
}
type Dados = { pedidos: Pedido[]; entregadores: { id: string; nome: string }[]; total: number; porPagina: number }
type Acao = 'agendar' | 'sair' | 'entregar' | 'codigo-retirada' | 'retirar-balcao'
const hojeCivil = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const dataBr = (dia: string) => dia.split('-').reverse().join('/')

function Conteudo() {
  const podeEditar = usePermissao('expedicao:edit')
  const [dados, setDados] = useState<Dados | null>(null)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const [recarregar, setRecarregar] = useState(0)
  const [pagina, setPagina] = useState(1)
  const [ocupado, setOcupado] = useState(false)
  const [formulario, setFormulario] = useState<{ pedido: Pedido; acao: 'agendar' | 'sair' | 'entregar' } | null>(null)
  const [dia, setDia] = useState('')
  const [hora, setHora] = useState('')
  const [entregador, setEntregador] = useState('')
  const [recebidoPor, setRecebidoPor] = useState('')
  const [codigo, setCodigo] = useState<{ numero: string; chave: string } | null>(null)

  useEffect(() => {
    const controle = new AbortController()
    clienteHttp.get<Dados>('/logistica/entregas', { signal: controle.signal, params: { pagina } })
      .then(({ data }) => { if (!controle.signal.aborted) setDados(data) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível carregar a expedição.')) })
    return () => controle.abort()
  }, [recarregar, pagina])

  function abrir(pedido: Pedido, acao: 'agendar' | 'sair' | 'entregar') {
    setFormulario({ pedido, acao })
    setDia(pedido.agendadaPara ?? hojeCivil())
    setHora(pedido.hora ?? '')
    setEntregador('')
    setRecebidoPor('')
  }

  async function executar(pedido: Pedido, acao: Acao) {
    if (ocupado) return
    setOcupado(true)
    setAviso('')
    setErro('')
    setCodigo(null)
    try {
      const corpo = acao === 'agendar' ? { dia, hora: hora || null }
        : acao === 'sair' ? { entregadorId: entregador }
          : acao === 'entregar' ? { recebidoPor } : {}
      const { data } = await clienteHttp.post<{ mensagem: string; chave?: string }>(
        `/logistica/pedidos/${pedido.id}/${acao}`, corpo
      )
      setAviso(data.mensagem)
      if (data.chave) setCodigo({ numero: pedido.numero, chave: data.chave })
      setFormulario(null)
      setRecarregar((v) => v + 1)
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível registrar a ação.'))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <main className="min-w-0 space-y-5">
      <TituloPagina caminho="Logística > Entregas">Entregas</TituloPagina>
      <Button type="button" variant="outline" onClick={() => { setErro(''); setRecarregar((v) => v + 1) }}>Atualizar</Button>
      {erro && <p role="alert" className="text-destructive">{erro}</p>}
      {aviso && <p role="status">{aviso}</p>}
      {codigo && <CardPadrao titulo={`Código de retirada · Pedido ${codigo.numero}`}>
        <InputPadrao rotulo="Código de uso único" value={codigo.chave} readOnly onFocus={(e) => e.currentTarget.select()} />
        <Button className="mt-3" type="button" variant="outline" onClick={() => setCodigo(null)}>Ocultar código</Button>
      </CardPadrao>}
      {formulario && <CardPadrao titulo={`Pedido ${formulario.pedido.numero}`} descricao={formulario.pedido.cliente}>
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void executar(formulario.pedido, formulario.acao) }}>
          {formulario.acao === 'agendar' && <>
            <InputPadrao rotulo="Data da entrega" type="date" min={hojeCivil()} value={dia} required onChange={(e) => setDia(e.target.value)} />
            <InputPadrao rotulo="Hora (opcional)" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </>}
          {formulario.acao === 'sair' && <SelectPadrao rotulo="Entregador" obrigatorio valor={entregador} aoMudar={setEntregador}
            opcoes={(dados?.entregadores ?? []).map((f) => ({ value: f.id, label: f.nome }))} />}
          {formulario.acao === 'entregar' && <InputPadrao rotulo="Recebido por (opcional)" value={recebidoPor} maxLength={150} onChange={(e) => setRecebidoPor(e.target.value)} />}
          <Button type="submit" disabled={ocupado || (formulario.acao === 'sair' && !entregador)}>
            {formulario.acao === 'agendar' ? 'Salvar agendamento' : formulario.acao === 'sair' ? 'Confirmar saída' : 'Confirmar entrega'}
          </Button>
          <Button type="button" variant="outline" disabled={ocupado} onClick={() => setFormulario(null)}>Cancelar</Button>
        </form>
      </CardPadrao>}
      {!dados && !erro && <p role="status">Carregando entregas…</p>}
      {dados && (['entrega', 'retirada'] as const).map((modalidade) => {
        const pedidos = dados.pedidos.filter((p) => p.modalidade === modalidade)
        return <CardPadrao key={modalidade} titulo={modalidade === 'entrega' ? 'Entregas' : 'Balcão e retirada'}>
          {pedidos.length === 0 ? <p className="text-sm">Nenhum pedido nesta fila.</p> :
            <ul className="divide-y">{pedidos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium">{p.numero} · {p.cliente}</p>
                  <p>{p.entregueEm ? (modalidade === 'entrega' ? 'Entregue' : 'Retirado')
                    : p.saiuEm ? 'Saiu para entrega' : p.pronta ? 'Separado' : 'Aguardando separação'}</p>
                  {p.endereco && modalidade === 'entrega' && <p className="break-words">{p.endereco}</p>}
                  {p.agendadaPara && <p>Agendada para {dataBr(p.agendadaPara)} {p.hora ?? ''}</p>}
                </div>
                {podeEditar && !p.entregueEm && <div className="flex flex-wrap gap-2">
                  {modalidade === 'entrega' ? (p.saiuEm
                    ? <Button type="button" variant="outline" disabled={ocupado} onClick={() => abrir(p, 'entregar')}>Confirmar entrega</Button>
                    : <>
                      <Button type="button" variant="outline" disabled={ocupado} onClick={() => abrir(p, 'agendar')}>Agendar</Button>
                      <Button type="button" variant="outline" disabled={ocupado || !p.pronta} onClick={() => abrir(p, 'sair')}>Confirmar saída</Button>
                    </>) : p.pronta && !p.saiuEm && <>
                      <Button type="button" variant="outline" disabled={ocupado} onClick={() => void executar(p, 'codigo-retirada')}>Gerar código</Button>
                      <Button type="button" variant="outline" disabled={ocupado} onClick={() => {
                        if (window.confirm('Confirma que o cliente recebeu o pedido no balcão?')) void executar(p, 'retirar-balcao')
                      }}>Confirmar retirada</Button>
                    </>}
                </div>}
              </li>
            ))}</ul>}
        </CardPadrao>
      })}
      {dados && <nav aria-label="Páginas de pedidos" className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={pagina <= 1} onClick={() => setPagina((v) => v - 1)}>Anterior</Button>
        <span className="text-sm">Página {pagina} · {dados.total} pedidos</span>
        <Button type="button" variant="outline" disabled={pagina * dados.porPagina >= dados.total}
          onClick={() => setPagina((v) => v + 1)}>Próxima</Button>
      </nav>}
    </main>
  )
}

export default function PaginaEntregas() {
  return <ProtegerRota chaveDaPagina="entregas"><Conteudo /></ProtegerRota>
}
