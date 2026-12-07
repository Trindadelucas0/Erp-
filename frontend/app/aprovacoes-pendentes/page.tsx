'use client'

import { FormEvent, useEffect, useRef, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { useFilaAdmissoes, type AdmissaoResumo } from '@/components/pessoas/fila-admissoes'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

const base = '/admissoes-rh/acessos'
type Papel = { id: string; name: string; description: string | null }

function Conteudo() {
  const { fila, pagina, setPagina, erro: erroFila, recarregar } = useFilaAdmissoes(base)
  const [selecionado, setSelecionado] = useState<AdmissaoResumo>()
  const [papeis, setPapeis] = useState<Papel[]>([])
  const [papel, setPapel] = useState('')
  const [recusar, setRecusar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const bloqueio = useRef(false)

  useEffect(() => {
    const controle = new AbortController()
    clienteHttp.get<{ papeis: Papel[] }>(base + '/papeis', { signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setPapeis(data.papeis) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível carregar os papéis.')) })
    return () => controle.abort()
  }, [])

  function escolher(linha?: AdmissaoResumo) {
    setSelecionado(linha)
    setPapel('')
    setRecusar(false)
    setErro('')
    setAviso('')
  }

  async function registrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!selecionado || bloqueio.current) return
    const motivo = new FormData(evento.currentTarget).get('motivo')
    bloqueio.current = true
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      await clienteHttp.post(base + '/' + selecionado.id,
        recusar ? { acao: 'recusar', motivo } : { acao: 'liberar', roleId: papel })
      escolher()
      setAviso(recusar ? 'Acesso recusado.' : 'Acesso liberado para a empresa ativa.')
      recarregar()
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível concluir a aprovação.'))
    } finally {
      setOcupado(false)
      bloqueio.current = false
    }
  }

  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Pessoas > Aprovações pendentes">Aprovações pendentes</TituloPagina>
    {(erro || erroFila) && <p role="alert" className="break-words text-destructive">{erro || erroFila}</p>}
    {aviso && <p role="status">{aviso}</p>}
    {selecionado && <CardPadrao titulo={selecionado.nome ?? 'Novo acesso'} descricao={selecionado.email ?? undefined}>
      <form onSubmit={(e) => void registrar(e)} className="flex flex-wrap items-end gap-3">
        {recusar ? <InputPadrao name="motivo" rotulo="Motivo da recusa" required minLength={3} maxLength={500} /> :
          <SelectPadrao rotulo="Papel de acesso" obrigatorio valor={papel} aoMudar={setPapel}
            opcoes={papeis.map((p) => ({ value: p.id, label: p.description ?? p.name }))} />}
        <Button type="submit" disabled={ocupado || (!recusar && !papel)}>{recusar ? 'Confirmar recusa' : 'Liberar acesso'}</Button>
        {!recusar && <Button type="button" variant="outline" disabled={ocupado} onClick={() => setRecusar(true)}>Recusar</Button>}
        <Button type="button" variant="outline" disabled={ocupado} onClick={() => escolher()}>Cancelar</Button>
      </form>
    </CardPadrao>}
    <CardPadrao titulo="Acessos de novas admissões">
      {!fila && !erroFila && <p role="status">Carregando acessos…</p>}
      {fila?.lista.length === 0 && <p>Nenhum acesso pendente nesta empresa.</p>}
      <ul className="space-y-2">{fila?.lista.map((linha) => <li key={linha.id} className="flex flex-wrap justify-between gap-2 border-b border-border py-2">
        <div className="min-w-0"><p className="font-semibold">{linha.nome}</p><p className="break-all">{linha.email} · {linha.cargo.nome}</p></div>
        <Button variant="outline" disabled={ocupado} onClick={() => escolher(linha)}>Analisar acesso</Button>
      </li>)}</ul>
      {fila && (pagina > 1 || pagina * fila.porPagina < fila.total) && <nav aria-label="Páginas de acessos" className="mt-3 flex flex-wrap gap-2">
        <Button disabled={pagina === 1 || ocupado} variant="outline" onClick={() => setPagina(pagina - 1)}>Anterior</Button>
        <Button disabled={pagina * fila.porPagina >= fila.total || ocupado} variant="outline" onClick={() => setPagina(pagina + 1)}>Próxima</Button>
      </nav>}
    </CardPadrao>
  </main>
}

export default function PaginaAprovacoesPendentes() {
  return <ProtegerRota somenteAdmin chaveDaPagina="aprovacoes-pendentes"><Conteudo /></ProtegerRota>
}
