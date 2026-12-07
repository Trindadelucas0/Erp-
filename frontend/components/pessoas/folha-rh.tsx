'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

const base = '/folha-rh'
const mesAtual = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7)
const mesBr = (mes: string) => mes.split('-').reverse().join('/')
const moeda = (valor: string) => Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const tipos = [{ value: 'provento', label: 'Provento' }, { value: 'desconto', label: 'Desconto' }] as const

function useFolha<T>(rota: string) {
  const [consulta, setConsulta] = useState<{ rota: string; dados: T }>()
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [revisao, setRevisao] = useState(0)
  useEffect(() => {
    if (!rota) return
    const abortar = new AbortController()
    clienteHttp.get<T>(base + rota, { signal: abortar.signal })
      .then(({ data }) => { if (!abortar.signal.aborted) setConsulta({ rota, dados: data }) })
      .catch((e) => { if (!abortar.signal.aborted) setErro(extrairMensagemApi(e, 'Não foi possível consultar a folha.')) })
    return () => abortar.abort()
  }, [rota, revisao])

  async function gravar(acao: () => Promise<unknown>, mensagem: string) {
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      await acao()
      setAviso(mensagem)
      setRevisao((r) => r + 1)
      return true
    } catch (e) {
      setErro(extrairMensagemApi(e, 'Não foi possível salvar.'))
      return false
    } finally {
      setOcupado(false)
    }
  }
  return { dados: consulta?.rota === rota ? consulta.dados : undefined, erro, aviso, ocupado, setErro, gravar }
}

type Salarios = {
  cargos: { id: string; nome: string; ativo: boolean }[]
  salarios: { id: string; cargoId: string; vigencia: string; valor: string }[]
}
export function SalariosRh() {
  const podeEditar = usePermissao('salarios-rh:edit')
  const [cargoId, setCargo] = useState('')
  const [vigencia, setVigencia] = useState(mesAtual)
  const [valor, setValor] = useState('')
  const { dados, erro, aviso, ocupado, gravar } = useFolha<Salarios>('/salarios')
  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Pessoas > Salários">Salários</TituloPagina>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {aviso && <p role="status">{aviso}</p>}
    {podeEditar && dados && <CardPadrao titulo="Salário de referência por cargo">
      <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => {
        e.preventDefault()
        void gravar(() => clienteHttp.put(base + '/salarios', { cargoId, vigencia, valor }), 'Salário salvo.')
      }}>
        <SelectPadrao rotulo="Cargo" valor={cargoId} aoMudar={setCargo} disabled={ocupado} obrigatorio
          opcoes={dados.cargos.filter((c) => c.ativo).map((c) => ({ value: c.id, label: c.nome }))} />
        <InputPadrao rotulo="Vigência" type="month" value={vigencia} onChange={(e) => setVigencia(e.target.value)} required disabled={ocupado} />
        <InputPadrao rotulo="Valor mensal em reais" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} required maxLength={13} disabled={ocupado} />
        <Button type="submit" disabled={ocupado || !cargoId}>Salvar salário</Button>
      </form>
    </CardPadrao>}
    <CardPadrao titulo="Histórico de salários">
      {!dados && !erro && <p role="status">Carregando salários…</p>}
      {dados?.salarios.length === 0 && <p>Nenhum salário cadastrado.</p>}
      <ul className="divide-y divide-border">{dados?.salarios.map((s) => {
        const cargo = dados.cargos.find((c) => c.id === s.cargoId)
        return <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span className="break-words">{cargo?.nome} · {mesBr(s.vigencia)} · {moeda(s.valor)}</span>
          {podeEditar && cargo?.ativo && <Button type="button" variant="outline" size="sm" disabled={ocupado} onClick={() => {
            setCargo(s.cargoId); setVigencia(s.vigencia); setValor(s.valor)
          }}>Editar referência</Button>}
        </li>
      })}</ul>
    </CardPadrao>
  </main>
}

type Linha = { tipo: 'provento' | 'desconto'; descricao: string; valor: string }
type Registro = {
  id: string; funcionarioId: string; nomeFuncionario: string; nomeCargo: string; competencia: string; revisao: number
  proventos: string; descontos: string; liquido: string; liberadoEm: string | null; linhas: (Linha & { id: string })[]
}
type Folha = { registros: Registro[]; funcionarios?: { id: string; nome: string; cargo: string; referencia: string | null }[] }

function Editor({ registro, referencia, ocupado, salvar }: {
  registro?: Registro; referencia: string | null; ocupado: boolean; salvar: (linhas: Linha[]) => void
}) {
  const [linhas, setLinhas] = useState<Linha[]>(() => registro?.linhas.map(({ tipo, descricao, valor }) => ({ tipo, descricao, valor })) ??
    [{ tipo: 'provento', descricao: 'Salário', valor: '' }])
  function mudar(indice: number, dados: Partial<Linha>) {
    setLinhas((atuais) => atuais.map((l, i) => i === indice ? { ...l, ...dados } : l))
  }
  return <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); salvar(linhas) }}>
    <p className="text-sm text-muted-foreground">Transcreva os proventos e os descontos já conferidos pela folha.</p>
    {referencia && <p className="text-sm">Salário mensal de referência do cargo: {moeda(referencia)}.</p>}
    {linhas.map((l, i) => <fieldset key={i} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-2 lg:grid-cols-4">
      <legend className="px-1 text-sm">Lançamento {i + 1}</legend>
      <SelectPadrao id={`tipo-linha-${i}`} rotulo="Tipo" valor={l.tipo} opcoes={tipos} disabled={ocupado}
        aoMudar={(tipo) => mudar(i, { tipo: tipo === 'desconto' ? 'desconto' : 'provento' })} />
      <InputPadrao id={`descricao-linha-${i}`} rotulo="Descrição" value={l.descricao} required minLength={2} maxLength={150} disabled={ocupado}
        onChange={(e) => mudar(i, { descricao: e.target.value })} />
      <InputPadrao id={`valor-linha-${i}`} rotulo="Valor em reais" inputMode="decimal" required value={l.valor} maxLength={13} disabled={ocupado}
        onChange={(e) => mudar(i, { valor: e.target.value })} />
      <Button type="button" className="self-end" variant="outline" disabled={ocupado || linhas.length === 1}
        onClick={() => setLinhas((atuais) => atuais.filter((_, indice) => indice !== i))}>Remover lançamento</Button>
    </fieldset>)}
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" disabled={ocupado || linhas.length >= 80}
        onClick={() => setLinhas((atuais) => [...atuais, { tipo: 'provento', descricao: '', valor: '' }])}>Adicionar lançamento</Button>
      <Button type="submit" disabled={ocupado}>Salvar rascunho</Button>
    </div>
  </form>
}

export function ContrachequesRh() {
  const gestao = usePermissao('folha-rh:view')
  const edita = usePermissao('folha-rh:edit')
  const aprova = usePermissao('folha-rh:approve')
  const acessoPessoal = usePermissao('contracheques-rh:view')
  const [pessoal, setPessoal] = useState(false)
  const [mes, setMes] = useState(mesAtual)
  const [funcionarioId, setFuncionario] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const meus = !gestao || pessoal
  const rota = !mes || (meus && !acessoPessoal) ? '' : (meus ? '/meus-contracheques' : '/contracheques') + '?competencia=' + mes
  const { dados, erro, aviso, ocupado, setErro, gravar } = useFolha<Folha>(rota)
  const funcionario = dados?.funcionarios?.find((f) => f.id === funcionarioId)
  const registro = dados?.registros.find((r) => meus || r.funcionarioId === funcionarioId)
  function mudarSelecao(acao: () => void) { setConfirmando(false); setErro(''); acao() }
  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Pessoas > Contracheques">Contracheques</TituloPagina>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {aviso && <p role="status">{aviso}</p>}
    {gestao && acessoPessoal && <nav aria-label="Contracheques" className="flex flex-wrap gap-2 print:hidden">
      <Button type="button" variant={meus ? 'outline' : 'default'} disabled={ocupado} aria-pressed={!meus}
        onClick={() => mudarSelecao(() => setPessoal(false))}>Gestão de contracheques</Button>
      <Button type="button" variant={meus ? 'default' : 'outline'} disabled={ocupado} aria-pressed={meus}
        onClick={() => mudarSelecao(() => setPessoal(true))}>Meus contracheques</Button>
    </nav>}
    <div className="grid max-w-2xl gap-3 sm:grid-cols-2 print:hidden">
      <InputPadrao rotulo="Competência" type="month" value={mes} disabled={ocupado}
        onChange={(e) => mudarSelecao(() => { setMes(e.target.value); setFuncionario('') })} />
      {!meus && <SelectPadrao rotulo="Funcionário" valor={funcionarioId} disabled={!dados || ocupado}
        aoMudar={(id) => mudarSelecao(() => setFuncionario(id))}
        opcoes={dados?.funcionarios?.map((f) => ({ value: f.id, label: f.nome + ' · ' + f.cargo })) ?? []} />}
    </div>
    {rota && !dados && !erro && <p role="status">Carregando contracheques…</p>}
    {meus && dados && !registro && <p>Nenhum contracheque liberado nesta competência.</p>}
    {!meus && dados?.funcionarios?.length === 0 && <p>Nenhum funcionário com vínculo nesta competência.</p>}
    {registro && <article className="contracheque-impresso space-y-3">
      <CardPadrao titulo={registro.nomeFuncionario}>
        <p className="break-words">{registro.nomeCargo} · {mesBr(registro.competencia)} · {registro.liberadoEm ? 'Liberado' : 'Rascunho'}</p>
        <ul className="my-3 divide-y divide-border">{registro.linhas.map((l) =>
          <li className="flex flex-wrap justify-between gap-2 py-2" key={l.id}>
            <span className="min-w-0 break-words">{l.descricao} · {l.tipo === 'provento' ? 'Provento' : 'Desconto'}</span>
            <span>{moeda(l.valor)}</span>
          </li>,
        )}</ul>
        <dl className="grid gap-2 sm:grid-cols-3">
          <div><dt>Proventos</dt><dd>{moeda(registro.proventos)}</dd></div>
          <div><dt>Descontos</dt><dd>{moeda(registro.descontos)}</dd></div>
          <div><dt>Valor líquido</dt><dd className="font-semibold">{moeda(registro.liquido)}</dd></div>
        </dl>
        {registro.liberadoEm && <Button type="button" className="mt-3 print:hidden" variant="outline" onClick={() => window.print()}>Imprimir</Button>}
        {!meus && !registro.liberadoEm && aprova && <div className="mt-3 space-y-2 print:hidden">
          {confirmando && <p>A liberação disponibiliza esta revisão ao funcionário vinculado.</p>}
          <Button type="button" disabled={ocupado} onClick={async () => {
            if (!confirmando) { setConfirmando(true); return }
            if (await gravar(() => clienteHttp.post(base + '/contracheques/' + registro.id + '/liberar', { revisao: registro.revisao }),
              'Contracheque liberado.')) setConfirmando(false)
          }}>{confirmando ? 'Confirmar liberação' : 'Liberar contracheque'}</Button>
          {confirmando && <Button type="button" className="ml-2" variant="outline" disabled={ocupado} onClick={() => setConfirmando(false)}>Cancelar</Button>}
        </div>}
      </CardPadrao>
    </article>}
    {!meus && edita && funcionario && !registro && <CardPadrao titulo="Gerar rascunho mensal" className="print:hidden">
      <form className="grid items-end gap-3 sm:grid-cols-2" onSubmit={(e) => {
        e.preventDefault()
        const campos = new FormData(e.currentTarget)
        const variavel = String(campos.get('comissaoConferida')).trim()
        void gravar(() => clienteHttp.post(base + '/contracheques/gerar', {
          funcionarioId, competencia: mes, pagamentoEm: campos.get('pagamentoEm'),
          dependentes: Number(campos.get('dependentes')), comissaoConferida: Number(variavel.replace(',', '.')) === 0 ? '0' : variavel,
        }), 'Rascunho mensal gerado para revisão.')
      }}>
        <InputPadrao rotulo="Data de pagamento" name="pagamentoEm" type="date" required disabled={ocupado} />
        <InputPadrao rotulo="Dependentes para IRRF" name="dependentes" type="number" min={0} max={20} defaultValue={0} required disabled={ocupado} />
        <InputPadrao rotulo="Remuneração variável conferida" name="comissaoConferida" inputMode="decimal" defaultValue="0"
          pattern="[0-9]{1,10}([,.][0-9]{1,2})?" required disabled={ocupado} />
        <Button type="submit" disabled={ocupado}>Gerar rascunho</Button>
      </form>
      <p className="mt-2 text-sm text-muted-foreground">Cálculo para o mês integral com ponto regular. Revise os lançamentos antes de liberar.</p>
    </CardPadrao>}
    {!meus && edita && funcionario && !registro?.liberadoEm && <CardPadrao titulo={registro ? 'Editar rascunho' : 'Lançar contracheque manualmente'} className="print:hidden">
      <Editor key={mes + ':' + funcionario.id + ':' + (registro?.revisao ?? 0)} registro={registro} referencia={funcionario.referencia} ocupado={ocupado}
        salvar={(linhas) => void gravar(() => clienteHttp.put(base + '/contracheques', {
          funcionarioId, competencia: mes, revisao: registro?.revisao, linhas,
        }), 'Rascunho salvo.')} />
    </CardPadrao>}
    <style jsx global>{`
      @media print {
        body * { visibility: hidden }
        .contracheque-impresso, .contracheque-impresso * { visibility: visible }
        .contracheque-impresso { position: absolute; inset: 0; max-width: 100%; }
      }
    `}</style>
  </main>
}
