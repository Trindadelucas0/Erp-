'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { ComprovanteDeMarcacao, type Comprovante } from '@/components/pessoas/comprovante-de-marcacao'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

type Terminal = { nome: string; empresa: string; fuso: string; habilitado: boolean }

function Conteudo() {
  const { encerrarSessao } = useSessaoDoUsuario()
  const [agora, setAgora] = useState<Date>()
  const [terminal, setTerminal] = useState<Terminal>()
  const [comprovante, setComprovante] = useState<Comprovante>()
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const operacao = useRef<string | null>(null)
  const envio = useRef(false)
  useEffect(() => {
    setAgora(new Date())
    const relogio = window.setInterval(() => setAgora(new Date()), 1000)
    const controle = new AbortController()
    clienteHttp.get<Terminal>('/ponto/meu/terminal', { signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setTerminal(data) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível abrir o terminal.')) })
    return () => { controle.abort(); window.clearInterval(relogio) }
  }, [])

  async function marcar() {
    if (envio.current) return
    envio.current = true
    setOcupado(true)
    setErro('')
    try {
      operacao.current ??= crypto.randomUUID()
      const { data } = await clienteHttp.post<Comprovante>('/ponto/meu/marcacoes', { operacaoId: operacao.current })
      setComprovante(data)
      operacao.current = null
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível registrar o ponto.'))
    } finally {
      envio.current = false
      setOcupado(false)
    }
  }

  return <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-8">
    <h1 className="text-2xl font-semibold">Terminal de ponto</h1>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {!terminal && !erro && <p role="status">Carregando vínculo…</p>}
    {terminal && <CardPadrao titulo={terminal.nome} descricao={terminal.empresa}>
      {agora && <p className="mb-4 text-3xl font-semibold tabular-nums">
        {agora.toLocaleTimeString('pt-BR', { timeZone: terminal.fuso })}
      </p>}
      {!terminal.habilitado && <p className="mb-3">O vínculo de trabalho está inativo para marcação.</p>}
      <Button onClick={() => void marcar()} disabled={ocupado || !terminal.habilitado}>Registrar ponto</Button>
    </CardPadrao>}
    {comprovante && <div className="space-y-2">
      <p role="status">Ponto registrado.</p>
      <ComprovanteDeMarcacao dados={comprovante} />
      <Button asChild variant="outline"><Link href={'/comprovante-ponto?numero=' + comprovante.numero}>Abrir para imprimir</Link></Button>
    </div>}
    <nav className="flex flex-wrap gap-2" aria-label="Terminal">
      <Button asChild variant="outline"><Link href="/comprovante-ponto">Meus comprovantes</Link></Button>
      <Button asChild variant="outline"><Link href="/inicio">Voltar ao ERP</Link></Button>
      <Button variant="outline" disabled={ocupado} onClick={encerrarSessao}>Sair</Button>
    </nav>
  </main>
}

export default function PaginaTerminalPonto() {
  return <ProtegerRota><Conteudo /></ProtegerRota>
}
