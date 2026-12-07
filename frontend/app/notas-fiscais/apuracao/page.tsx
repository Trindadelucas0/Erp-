'use client'

import { FormEvent, useEffect, useRef, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { apiFiscal, moedaFiscal } from '@/components/notas-fiscais/formulario-nota-fiscal'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

const campos = [
  ['icmsDebito', 'Débitos de ICMS'], ['icmsCredito', 'Créditos de ICMS'],
  ['pisDebito', 'Débitos de PIS'], ['pisCredito', 'Créditos de PIS'],
  ['cofinsDebito', 'Débitos de COFINS'], ['cofinsCredito', 'Créditos de COFINS'],
  ['irpj', 'IRPJ apurado'], ['csll', 'CSLL apurada'],
] as const
type Apuracao = {
  salvo: (Record<typeof campos[number][0], string> & { fonte: string; atualizadoEm: string }) | null
  saldos: { tributo: string; debito: string; credito: string; saldoCredor: string; aRecolher: string }[]
  notasDeEntrada: number; valorDeEntrada: string | null; notasDeTeste: number
}
function Conteudo() {
  const edita = usePermissao('fiscal-emissao:edit')
  const [mes, setMes] = useState(() => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7))
  const [consulta, setConsulta] = useState(mes)
  const [dados, setDados] = useState<Apuracao>()
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [revisao, setRevisao] = useState(0)
  const envio = useRef(false)
  useEffect(() => {
    const controle = new AbortController()
    clienteHttp.get<Apuracao>(apiFiscal + '/apuracao/' + consulta, { signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setDados(data) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível consultar a apuração.')) })
    return () => controle.abort()
  }, [consulta, revisao])

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (envio.current) return
    envio.current = true
    setOcupado(true)
    setErro('')
    setAviso('')
    const form = new FormData(e.currentTarget)
    try {
      await clienteHttp.put(apiFiscal + '/apuracao/' + consulta, Object.fromEntries(form.entries()))
      setAviso('Apuração registrada para a competência.')
      setRevisao((v) => v + 1)
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível salvar a apuração.'))
    } finally {
      envio.current = false
      setOcupado(false)
    }
  }

  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Notas fiscais > Apuração fiscal">Apuração fiscal</TituloPagina>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {aviso && <p role="status">{aviso}</p>}
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
      e.preventDefault()
      setDados(undefined)
      setErro('')
      setAviso('')
      setConsulta(mes)
      setRevisao((v) => v + 1)
    }}>
      <InputPadrao rotulo="Competência" type="month" required value={mes} onChange={(e) => setMes(e.target.value)} />
      <Button type="submit" disabled={ocupado || !mes}>Consultar</Button>
    </form>
    {!dados && !erro && <p role="status">Carregando apuração…</p>}
    {dados && <>
      <CardPadrao titulo="Documentos da competência">
        <p>{dados.notasDeEntrada} NF-e de entrada consolidada · Valor dos documentos {moedaFiscal(dados.valorDeEntrada)}</p>
        <p>{dados.notasDeTeste} NF-e autorizada em homologação · Fora dos saldos fiscais</p>
      </CardPadrao>
      <CardPadrao titulo="Valores da escrituração" descricao="Informe os valores conferidos na escrituração fiscal da empresa.">
        {!dados.salvo && !edita && <p>Nenhuma apuração registrada.</p>}
        {(edita || dados.salvo) && <form key={consulta + revisao} className="space-y-3" onSubmit={(e) => void salvar(e)}>
          <div className="grid gap-3 sm:grid-cols-2">
            {campos.map(([id, label]) => <InputPadrao key={id} rotulo={label} name={id} required disabled={!edita} inputMode="decimal"
              defaultValue={dados.salvo?.[id] ?? ''} maxLength={15} />)}
            <InputPadrao rotulo="Referência da escrituração" required name="fonte" disabled={!edita} maxLength={300} defaultValue={dados.salvo?.fonte ?? ''} />
          </div>
          {edita && <Button type="submit" disabled={ocupado}>Salvar apuração</Button>}
        </form>}
      </CardPadrao>
      {dados.saldos.length > 0 && <CardPadrao titulo="Saldo da apuração">
        <ul className="space-y-2">{dados.saldos.map((l) => <li key={l.tributo}>
          {l.tributo} · A recolher {moedaFiscal(l.aRecolher)} · Saldo credor {moedaFiscal(l.saldoCredor)}
        </li>)}</ul>
      </CardPadrao>}
    </>}
  </main>
}

export default function PaginaApuracaoFiscal() {
  return <ProtegerRota chaveDaPagina="apuracao-fiscal"><Conteudo /></ProtegerRota>
}
