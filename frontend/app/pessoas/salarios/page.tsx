'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { clienteHttp } from '@/services/api'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'

type Cargo = { id: string; nome: string; ativo: boolean }
type Salario = { id: string; cargoId: string; vigencia: string; valor: string }
type RegraFolha = { vigencia: string; divisorHoras: number; extraUtil: string; extraDescanso: string; baseInsalubridade: string }

function ConteudoSalarios() {
  const [cargos, setCargos] = useState<Cargo[]>([])
  const [salarios, setSalarios] = useState<Salario[]>([])
  const [regras, setRegras] = useState<RegraFolha[]>([])
  const [cargoId, setCargoId] = useState('')
  const [vigencia, setVigencia] = useState(new Date().toISOString().slice(0, 7))
  const [valor, setValor] = useState('')
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const { data } = await clienteHttp.get<{ cargos: Cargo[]; salarios: Salario[]; regras: RegraFolha[] }>('/folha-rh/salarios')
      setCargos(data.cargos)
      setSalarios(data.salarios)
      setRegras(data.regras)
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível carregar os salários.'))
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => { void carregar() }, [carregar])

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro('')
    setMensagem('')
    if (!cargoId || !/^20\d\d-(0[1-9]|1[0-2])$/.test(vigencia) || !/^\d{1,10}([.,]\d{1,2})?$/.test(valor)) {
      setErro('Escolha o cargo, o mês e informe um valor positivo com até duas casas decimais.')
      return
    }
    setSalvando(true)
    try {
      await clienteHttp.put('/folha-rh/salarios', { cargoId, vigencia, valor: valor.replace(',', '.') })
      setMensagem('Referência salarial salva para o cargo e o mês. O histórico anterior foi preservado.')
      setValor('')
      await carregar()
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível salvar a referência salarial.'))
    } finally {
      setSalvando(false)
    }
  }

  return <div className="space-y-4">
    <CardPadrao titulo="Salários" descricao="Referência salarial por cargo e vigência. Os contracheques são conferidos e liberados em Pessoas → Contra cheques.">
      {erro && <p role="alert" className="mb-3 text-sm text-destructive">{erro}</p>}
      {mensagem && <p role="status" className="mb-3 text-sm">{mensagem}</p>}
      <form onSubmit={(e) => void salvar(e)} className="mb-5 grid gap-3 rounded-md border p-4 md:grid-cols-3">
        <SelectPadrao rotulo="Cargo" valor={cargoId} aoMudar={setCargoId} opcoes={cargos.filter((c) => c.ativo).map((c) => ({ value: c.id, label: c.nome }))} obrigatorio />
        <label className="space-y-1 text-sm">Vigência<input type="month" required value={vigencia} onChange={(e) => setVigencia(e.target.value)} className="w-full rounded-md border px-3 py-2" /></label>
        <label className="space-y-1 text-sm">Salário de referência (R$)<input inputMode="decimal" required value={valor} onChange={(e) => setValor(e.target.value)} className="w-full rounded-md border px-3 py-2" /></label>
        <Button type="submit" disabled={salvando} className="md:col-span-3">Salvar referência</Button>
      </form>
      {carregando ? <p>Carregando salários…</p> : salarios.length === 0 && !erro ? <p>Nenhuma referência cadastrada.</p> :
        <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-sm"><thead><tr><th className="p-2 text-left">Cargo</th><th className="p-2 text-left">Vigência</th><th className="p-2 text-right">Valor</th></tr></thead><tbody>
          {salarios.map((item) => <tr key={item.id} className="border-t"><td className="p-2">{cargos.find((c) => c.id === item.cargoId)?.nome ?? 'Cargo inativo'}</td><td className="p-2">{item.vigencia}</td><td className="p-2 text-right">{Number(item.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td></tr>)}
        </tbody></table></div>}
    </CardPadrao>
    {regras.length > 0 && <CardPadrao titulo="Regras da folha" descricao="Vigências usadas no cálculo dos rascunhos de contracheque.">
      <div className="space-y-1 text-sm">{regras.map((regra) => <p key={regra.vigencia}>{regra.vigencia}: divisor {regra.divisorHoras} h · hora extra {regra.extraUtil}% · descanso {regra.extraDescanso}% · base de insalubridade R$ {Number(regra.baseInsalubridade).toLocaleString('pt-BR')}</p>)}</div>
    </CardPadrao>}
  </div>
}

export default function PaginaSalarios() {
  return <ProtegerRota chaveDaPagina="salarios-rh"><ConteudoSalarios /></ProtegerRota>
}
