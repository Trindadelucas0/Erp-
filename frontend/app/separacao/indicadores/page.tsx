'use client'

import { useCallback, useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { clienteHttp } from '@/services/api'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'

type Indicadores = {
  inicio: string
  emAndamento: { status: string; quantidade: number }[]
  eventos: { acao: string; quantidade: number }[]
}

const status: Record<string, string> = {
  aguardando: 'Na fila', separando: 'Em separação', aguardando_conferencia: 'Aguardando conferência',
  conferindo: 'Em conferência', divergente: 'Com divergência', liberada: 'Liberadas',
}
const acoes: Record<string, string> = {
  assumir: 'Assumidas', falta: 'Faltas', divergencia: 'Divergências', liberar: 'Liberadas', expedir: 'Expedidas',
}

function ConteudoIndicadores() {
  const [dias, setDias] = useState('7')
  const [dados, setDados] = useState<Indicadores | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const { data } = await clienteHttp.get<Indicadores>('/missoes-wms/indicadores', { params: { dias: Number(dias) } })
      setDados(data)
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível carregar os indicadores da separação.'))
    } finally {
      setCarregando(false)
    }
  }, [dias])

  useEffect(() => { void carregar() }, [carregar])

  return <CardPadrao titulo="Indicadores da separação" descricao="Situação das missões da empresa e eventos ocorridos no período selecionado.">
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <SelectPadrao rotulo="Período" valor={dias} aoMudar={setDias} opcoes={[
        { value: '7', label: 'Últimos 7 dias' }, { value: '30', label: 'Últimos 30 dias' }, { value: '90', label: 'Últimos 90 dias' },
      ]} />
      <Button type="button" variant="outline" onClick={() => void carregar()}>Atualizar</Button>
    </div>
    {erro && <p role="alert" className="mb-3 text-sm text-destructive">{erro}</p>}
    {carregando && <p>Carregando indicadores…</p>}
    {dados && !carregando && <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-md border p-4"><h2 className="mb-2 font-semibold">Missões em andamento</h2>
        {dados.emAndamento.length ? dados.emAndamento.map((item) => <p key={item.status} className="flex justify-between gap-3 text-sm"><span>{status[item.status] ?? item.status}</span><strong>{item.quantidade}</strong></p>) : <p className="text-sm">Nenhuma missão em andamento.</p>}
      </section>
      <section className="rounded-md border p-4"><h2 className="mb-2 font-semibold">Eventos no período</h2>
        {dados.eventos.length ? dados.eventos.map((item) => <p key={item.acao} className="flex justify-between gap-3 text-sm"><span>{acoes[item.acao] ?? item.acao}</span><strong>{item.quantidade}</strong></p>) : <p className="text-sm">Nenhum evento no período.</p>}
      </section>
    </div>}
  </CardPadrao>
}

export default function PaginaIndicadoresSeparacao() {
  return <ProtegerRota chaveDaPagina="separacao-indicadores"><ConteudoIndicadores /></ProtegerRota>
}
