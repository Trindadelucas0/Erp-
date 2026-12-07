'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { ComprovanteDeMarcacao, diaPonto, type Comprovante } from '@/components/pessoas/comprovante-de-marcacao'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

type Lista = { lista: Comprovante[]; total: number; porPagina: number }

function Conteudo() {
  const busca = useSearchParams()
  const numero = busca.get('numero')
  const gestao = busca.get('origem') === 'gestao' && !!numero
  const [lista, setLista] = useState<Lista>()
  const [comprovante, setComprovante] = useState<Comprovante>()
  const [erro, setErro] = useState('')
  const [pagina, setPagina] = useState(1)
  useEffect(() => {
    const controle = new AbortController()
    setErro('')
    setComprovante(undefined)
    if (numero) {
      const base = gestao ? '/ponto/comprovantes/' : '/ponto/meu/comprovantes/'
      clienteHttp.get<Comprovante>(base + encodeURIComponent(numero), { signal: controle.signal })
        .then(({ data }) => { if (!controle.signal.aborted) setComprovante(data) })
        .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Comprovante não encontrado.')) })
    } else {
      clienteHttp.get<Lista>('/ponto/meu/comprovantes', { params: { pagina }, signal: controle.signal })
        .then(({ data }) => { if (!controle.signal.aborted) setLista(data) })
        .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível carregar os comprovantes.')) })
    }
    return () => controle.abort()
  }, [gestao, numero, pagina])

  return <main className="mx-auto max-w-2xl space-y-4 p-4 sm:p-8 print:max-w-none print:p-0">
    <h1 className="text-2xl font-semibold print:hidden">{numero ? 'Comprovante de ponto' : 'Meus comprovantes de ponto'}</h1>
    <nav className="flex flex-wrap gap-2 print:hidden" aria-label="Comprovantes">
      <Button asChild variant="outline"><Link href={gestao ? '/pessoas/controle-ponto' : numero ? '/comprovante-ponto' : '/terminal-ponto'}>Voltar</Link></Button>
      {comprovante && <Button onClick={() => window.print()}>Imprimir ou salvar em PDF</Button>}
    </nav>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {numero && comprovante && <ComprovanteDeMarcacao dados={comprovante} />}
    {!erro && (numero ? !comprovante : !lista) && <p role="status">Carregando…</p>}
    {!numero && lista && <CardPadrao titulo="Marcações registradas">
      {!lista.lista.length && <p>Nenhuma marcação disponível.</p>}
      <ul className="space-y-2">{lista.lista.map((c) => <li key={c.numero} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2">
        <span>{diaPonto(c.dia)} · {c.hora} · Registro {c.numero}</span>
        <Button asChild variant="outline"><Link href={'/comprovante-ponto?numero=' + c.numero}>Abrir comprovante</Link></Button>
      </li>)}</ul>
      {(pagina > 1 || pagina * lista.porPagina < lista.total) && <nav aria-label="Páginas de comprovantes" className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
        <Button variant="outline" disabled={pagina * lista.porPagina >= lista.total} onClick={() => setPagina(pagina + 1)}>Próxima</Button>
      </nav>}
    </CardPadrao>}
  </main>
}

export default function PaginaComprovantePonto() {
  return <ProtegerRota><Suspense fallback={<p role="status">Carregando…</p>}><Conteudo /></Suspense></ProtegerRota>
}
