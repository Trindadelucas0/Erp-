'use client'

import { useEffect, useState } from 'react'
import { estadosMissao } from '@/components/separacao/fluxo-missao'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

type Indicadores = {
  emAndamento: { status: string; quantidade: number }[]
  eventos: { acao: string; quantidade: number }[]
}
const eventos = {
  assumir: 'Missões assumidas', falta: 'Faltas registradas', divergencia: 'Divergências na conferência',
  liberar: 'Liberações para expedição', expedir: 'Missões expedidas',
}

function Conteudo() {
  const [dias, setDias] = useState('7')
  const [dados, setDados] = useState<Indicadores>()
  const [erro, setErro] = useState('')
  const [revisao, setRevisao] = useState(0)
  useEffect(() => {
    setDados(undefined)
    setErro('')
    const controle = new AbortController()
    clienteHttp.get<Indicadores>('/missoes-wms/indicadores', { params: { dias }, signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setDados(data) })
      .catch((e) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(e, 'Não foi possível carregar os indicadores.')) })
    return () => controle.abort()
  }, [dias, revisao])

  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Separação > Indicadores">Indicadores de separação</TituloPagina>
    <div className="flex flex-wrap items-end gap-3">
      <SelectPadrao rotulo="Período dos eventos" valor={dias} aoMudar={(valor) => { if (valor) setDias(valor) }}
        opcoes={[1, 7, 30, 90].map((n) => ({ value: String(n), label: n === 1 ? 'Últimas 24 horas' : 'Últimos ' + n + ' dias' }))} />
      <Button variant="outline" onClick={() => setRevisao((v) => v + 1)}>Atualizar</Button>
    </div>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {!erro && !dados && <p role="status">Carregando indicadores…</p>}
    {dados && <div className="grid gap-4 sm:grid-cols-2">
      <CardPadrao titulo="Fila atual">
        {dados.emAndamento.length === 0 && <p>Nenhuma missão em aberto.</p>}
        <dl className="space-y-2">
          {dados.emAndamento.map(({ status, quantidade }) => <div key={status} className="flex justify-between gap-2">
            <dt>{estadosMissao[status] ?? status}</dt><dd className="font-semibold tabular-nums">{quantidade}</dd>
          </div>)}
        </dl>
      </CardPadrao>
      <CardPadrao titulo="Eventos no período">
        <dl className="space-y-2">
          {Object.entries(eventos).map(([acao, rotulo]) => <div key={acao} className="flex justify-between gap-2">
            <dt>{rotulo}</dt><dd className="font-semibold tabular-nums">{dados.eventos.find((e) => e.acao === acao)?.quantidade ?? 0}</dd>
          </div>)}
        </dl>
      </CardPadrao>
    </div>}
  </main>
}

export default function PaginaIndicadores() {
  return <ProtegerRota chaveDaPagina="separacao-indicadores"><Conteudo /></ProtegerRota>
}
