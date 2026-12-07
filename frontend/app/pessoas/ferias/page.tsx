'use client'

import { FormEvent, useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { baseBeneficios, diaBrBeneficio, EscolherFuncionarioBeneficios, useAlteracaoBeneficios } from '@/components/pessoas/beneficios-rh'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

type Programacao = { id: string; inicio: string; fim: string; dias: number; abonoDias: number; avisoEm?: string | null
  observacao?: string | null; canceladoEm?: string | null; motivoCancelamento?: string | null }
type Periodo = { inicio: string; fim: string; limite: string; id: string | null; faltas: number | null; direito: number | null
  saldo: number | null; observacao: string | null; programacoes: Programacao[] }
type Ferias = { nome: string; ativo: boolean; hoje: string; periodos: Periodo[] }
const descanso = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
  .map((label, i) => ({ label, value: String(i) }))

function Conteudo() {
  const autorizar = usePermissao('beneficios-rh:approve')
  const { ocupado, erro, setErro, aviso, revisao, gravar } = useAlteracaoBeneficios()
  const [id, setId] = useState('')
  const [dados, setDados] = useState<Ferias>()
  const [periodo, setPeriodo] = useState('')
  const [acao, setAcao] = useState<'confirmar' | 'programar' | 'cancelar'>()
  const [cancelar, setCancelar] = useState('')
  const [repouso, setRepouso] = useState('0')
  useEffect(() => {
    if (!id) return
    const controle = new AbortController()
    clienteHttp.get<Ferias>(baseBeneficios + '/ferias/' + id, { signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setDados(data) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível consultar as férias.')) })
    return () => controle.abort()
  }, [id, revisao, setErro])

  const atual = dados?.periodos.find((p) => p.inicio === periodo)
  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!atual || !acao || !id) return
    const form = new FormData(evento.currentTarget)
    const rota = '/ferias/' + id
    let ok: boolean
    if (acao === 'confirmar') {
      ok = await gravar(rota + '/periodo', { inicio: atual.inicio, faltas: Number(form.get('faltas')), observacao: form.get('observacao') }, 'Faltas conferidas e saldo registrado.', 'put')
    } else if (acao === 'cancelar') {
      ok = await gravar(rota + '/programacoes/' + cancelar + '/cancelar', { motivo: form.get('motivo') }, 'Programação cancelada.')
    } else {
      ok = await gravar(rota + '/programacoes', {
        periodoId: atual.id, inicio: form.get('inicio'), dias: Number(form.get('dias')), abonoDias: Number(form.get('abono')),
        descansoSemanal: Number(repouso), concordancia: form.has('concordancia'),
        avisoEm: form.get('aviso') || null, observacao: form.get('observacao'),
      }, 'Férias programadas.', 'post', true)
    }
    if (ok) setAcao(undefined)
  }

  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Pessoas > Férias">Férias</TituloPagina>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {aviso && <p role="status">{aviso}</p>}
    <CardPadrao titulo="Funcionário">
      <EscolherFuncionarioBeneficios id={id} selecionar={(novo) => { setId(novo); setDados(undefined); setPeriodo(''); setAcao(undefined); setErro('') }} erro={setErro} />
    </CardPadrao>
    {id && !dados && !erro && <p role="status">Carregando férias…</p>}
    {dados && <CardPadrao titulo={dados.nome}>
      {!dados.periodos.length && <p>Nenhum período aquisitivo encontrado.</p>}
      {!!dados.periodos.length && <SelectPadrao rotulo="Período aquisitivo" valor={periodo} aoMudar={(novo) => { setPeriodo(novo); setAcao(undefined) }}
        opcoes={dados.periodos.map((p) => ({ value: p.inicio, label: diaBrBeneficio(p.inicio) + ' a ' + diaBrBeneficio(p.fim) }))} />}
    </CardPadrao>}
    {atual && dados && <CardPadrao titulo="Saldo e programação">
      <p>Limite do período concessivo: {diaBrBeneficio(atual.limite)}</p>
      <p>{atual.saldo === null ? 'Aguardando conferência das faltas pelo RH.' :
        'Direito: ' + atual.direito + ' dias · Saldo: ' + atual.saldo + ' dias · Faltas conferidas: ' + atual.faltas}</p>
      <div className="my-3 flex flex-wrap gap-2">
        {autorizar && atual.fim < dados.hoje && atual.programacoes.length === 0 &&
          <Button variant="outline" disabled={ocupado} onClick={() => setAcao('confirmar')}>Conferir faltas</Button>}
        {autorizar && dados.ativo && (atual.saldo ?? 0) > 0 &&
          <Button disabled={ocupado} onClick={() => setAcao('programar')}>Programar férias</Button>}
      </div>
      {acao && <form key={acao + periodo + cancelar} className="mb-4 space-y-3 rounded-md border border-border p-3" onSubmit={(e) => void salvar(e)}>
        {acao === 'confirmar' && <div className="grid gap-3 sm:grid-cols-2">
          <InputPadrao rotulo="Faltas sem justificativa no período" name="faltas" type="number" min={0} max={366} required defaultValue={atual.faltas ?? ''} />
          <InputPadrao rotulo="Referência da conferência" name="observacao" minLength={3} maxLength={300} required defaultValue={atual.observacao ?? ''} />
        </div>}
        {acao === 'programar' && <>
          <div className="grid gap-3 sm:grid-cols-2">
            <InputPadrao rotulo="Início" name="inicio" required type="date" min={dados.hoje} />
            <InputPadrao rotulo="Dias de férias" name="dias" required type="number" min={5} max={30} />
            <InputPadrao rotulo="Dias de abono" name="abono" required type="number" min={0} max={10} defaultValue={0} />
            <SelectPadrao rotulo="Dia de descanso semanal" valor={repouso} aoMudar={setRepouso} opcoes={descanso} />
            <InputPadrao rotulo="Data do aviso realizado" name="aviso" type="date" max={dados.hoje} />
            <InputPadrao rotulo="Observação" name="observacao" maxLength={300} />
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="concordancia" /> Concordância do funcionário com o fracionamento</label>
        </>}
        {acao === 'cancelar' && <InputPadrao rotulo="Motivo do cancelamento" name="motivo" minLength={3} maxLength={300} required />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={ocupado}>{acao === 'cancelar' ? 'Confirmar cancelamento' : 'Salvar'}</Button>
          <Button type="button" variant="outline" disabled={ocupado} onClick={() => setAcao(undefined)}>Voltar</Button>
        </div>
      </form>}
      {!atual.programacoes.length && <p>Nenhuma programação registrada neste período.</p>}
      <ul className="space-y-2">{atual.programacoes.map((p) => {
        const inicio = p.inicio.slice(0, 10)
        const fim = p.fim.slice(0, 10)
        const avisoCurto = p.avisoEm && Date.parse(p.inicio) - Date.parse(p.avisoEm) < 30 * 86_400_000
        return <li key={p.id} className="space-y-2 rounded-md border border-border p-3">
          <p className="font-medium">{diaBrBeneficio(p.inicio)} a {diaBrBeneficio(p.fim)} · {p.dias} dias{p.abonoDias > 0 && ' · Abono: ' + p.abonoDias}</p>
          <p>{p.canceladoEm ? 'Cancelada · ' + p.motivoCancelamento : inicio > dados.hoje ? 'Programada' : fim >= dados.hoje ? 'Em férias' : 'Concluída'}</p>
          {!p.canceladoEm && <>
            {!p.avisoEm && <p>Aviso ao funcionário ainda sem registro.</p>}
            {avisoCurto && <p>Aviso registrado com menos de 30 dias de antecedência.</p>}
            {fim > atual.limite && <p>A programação termina após o limite concessivo.</p>}
          </>}
          {p.observacao && <p className="break-words">{p.observacao}</p>}
          {autorizar && !p.canceladoEm && inicio > dados.hoje && <Button variant="outline" disabled={ocupado} onClick={() => {
            setCancelar(p.id); setAcao('cancelar')
          }}>Cancelar programação</Button>}
        </li>
      })}</ul>
    </CardPadrao>}
  </main>
}

export default function PaginaFerias() {
  return <ProtegerRota chaveDaPagina="ferias"><Conteudo /></ProtegerRota>
}
