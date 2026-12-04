'use client'

import { useMemo, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Aviso, SeletorCompetencia, Th, competenciaAtual, mensagemDeErroApi, nomeCompetencia, useColecao } from '@/components/pessoas/comum'
import { CardPadrao } from '@/components/ui/card-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { clienteHttp } from '@/services/api'
import { atingimento, notaManual, type Lancamento, type Metrica } from '@/lib/rh/desempenho-manual'

type Funcionario = { id: string; pessoa: { nome: string }; cargoId: string; dataAdmissao: string; dataDesligamento: string | null; ativo: boolean }
type Cargo = { id: string; nome: string; metricas: Metrica[] }

function CampoManual({ funcionarioId, metrica, competencia, lancamento, podeEditar, aoSalvar, aoErro }: {
  funcionarioId: string; metrica: Metrica; competencia: string; lancamento?: Lancamento
  podeEditar: boolean; aoSalvar: () => void; aoErro: (mensagem: string) => void
}) {
  const [valor, setValor] = useState(lancamento ? String(lancamento.valor).replace('.', ',') : '')
  const [salvando, setSalvando] = useState(false)
  const id = `desempenho-${funcionarioId}-${metrica.id}`

  async function salvar() {
    const normalizado = valor.trim().replace(/\./g, '').replace(',', '.')
    const numero = normalizado === '' ? null : Number(normalizado)
    if (numero !== null && !Number.isFinite(numero)) { aoErro('Informe um número válido.'); return }
    if (numero === lancamento?.valor || (numero === null && !lancamento)) return
    setSalvando(true)
    try {
      if (numero === null && lancamento) await clienteHttp.delete(`/desempenho-lancamentos/${lancamento.id}`)
      else if (numero !== null) await clienteHttp.post('/desempenho-lancamentos', { funcionarioId, competencia, metricaId: metrica.id, valor: numero })
      aoSalvar()
    } catch (falha) { aoErro(mensagemDeErroApi(falha, 'Não foi possível salvar a métrica.')) }
    finally { setSalvando(false) }
  }

  return <input id={id} aria-label={`${metrica.nome} de funcionário em ${nomeCompetencia(competencia)}`} inputMode="decimal"
    className="h-9 w-24 rounded-md border border-input bg-background px-2 text-sm" placeholder="Lançar"
    value={valor} disabled={!podeEditar || salvando} onChange={(evento) => setValor(evento.target.value)}
    onBlur={() => void salvar()} onKeyDown={(evento) => { if (evento.key === 'Enter') evento.currentTarget.blur() }} />
}

function Conteudo() {
  const [competencia, setCompetencia] = useState(competenciaAtual())
  const [cargoId, setCargoId] = useState('')
  const [erro, setErro] = useState('')
  const funcionarios = useColecao<Funcionario>('/funcionarios', 'funcionarios')
  const cargos = useColecao<Cargo>('/cargos', 'cargos')
  const lancamentos = useColecao<Lancamento>(`/desempenho-lancamentos?competencia=${competencia}`, 'lancamentos')
  const podeEditar = usePermissao('pessoas:edit')
  const grupos = useMemo(() => cargos.itens.filter((c) => !cargoId || c.id === cargoId).map((cargo) => {
    const pessoas = funcionarios.itens.filter((f) => f.cargoId === cargo.id && f.ativo && f.dataAdmissao <= `${competencia}-31` && (!f.dataDesligamento || f.dataDesligamento >= `${competencia}-01`))
      .map((funcionario) => ({ funcionario, nota: notaManual(cargo.metricas, lancamentos.itens.filter((l) => l.funcionarioId === funcionario.id)) }))
      .sort((a, b) => (b.nota ?? -1) - (a.nota ?? -1))
    return { cargo, pessoas }
  }).filter((grupo) => grupo.pessoas.length), [cargos.itens, funcionarios.itens, lancamentos.itens, competencia, cargoId])
  const notas = grupos.flatMap((g) => g.pessoas.map((p) => p.nota)).filter((n): n is number => n !== null)
  const media = notas.length ? Math.round(notas.reduce((a, b) => a + b, 0) / notas.length * 10) / 10 : null

  return <div className="space-y-4">
    <TituloPagina caminho="Pessoas > Desempenho">Desempenho</TituloPagina>
    {erro && <Aviso tipo="erro">{erro}</Aviso>}
    {(funcionarios.erro || cargos.erro || lancamentos.erro) && <Aviso tipo="erro">{funcionarios.erro || cargos.erro || lancamentos.erro}</Aviso>}
    <CardPadrao titulo={`Desempenho — ${nomeCompetencia(competencia)}`} descricao="Lance métricas manuais e compare com a meta do cargo. Métricas de ponto aguardam a integração do Controle de ponto.">
      <div className="flex flex-wrap items-end gap-3">
        <SeletorCompetencia valor={competencia} aoMudar={setCompetencia} />
        <SelectPadrao rotulo="Cargo" valor={cargoId} aoMudar={setCargoId} opcoes={[{ value: '', label: 'Todos os cargos' }, ...cargos.itens.map((c) => ({ value: c.id, label: c.nome }))]} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Funcionários com cargo</p><p className="text-xl font-semibold">{grupos.reduce((n, g) => n + g.pessoas.length, 0)}</p></div>
        <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Com nota manual</p><p className="text-xl font-semibold">{notas.length}</p></div>
        <div className="rounded-md border p-3"><p className="text-xs text-muted-foreground">Média manual</p><p className="text-xl font-semibold">{media === null ? '—' : `${media}%`}</p></div>
      </div>
      {!grupos.length && !funcionarios.carregando && <Aviso className="mt-4">Nenhum funcionário com cargo para este mês.</Aviso>}
    </CardPadrao>
    {grupos.map(({ cargo, pessoas }) => <CardPadrao key={cargo.id} titulo={cargo.nome} descricao="A nota considera apenas métricas manuais com valor lançado.">
      <div className="overflow-x-auto rounded-md border"><table className="w-full text-sm" style={{ minWidth: 300 + cargo.metricas.length * 180 }}>
        <thead><tr className="border-b bg-muted/50"><Th>#</Th><Th>Funcionário</Th>{cargo.metricas.map((m) => <Th key={m.id}>{m.nome}<span className="block text-xs font-normal text-muted-foreground">Meta {m.meta} {m.unidade}</span></Th>)}<Th>Nota manual</Th></tr></thead>
        <tbody>{pessoas.map(({ funcionario, nota }, i) => <tr key={funcionario.id} className="border-b last:border-0">
          <td className="px-2 py-2">{i + 1}º</td><td className="px-2 py-2 font-medium">{funcionario.pessoa.nome}</td>
          {cargo.metricas.map((m) => {
            const l = lancamentos.itens.find((item) => item.funcionarioId === funcionario.id && item.metricaId === m.id)
            const percentual = m.fonte === 'manual' ? atingimento(m, l?.valor ?? null) : null
            return <td key={m.id} className="px-2 py-2">{m.fonte === 'manual'
              ? <CampoManual key={`${competencia}-${l?.id ?? 'novo'}`} funcionarioId={funcionario.id} metrica={m} competencia={competencia} lancamento={l} podeEditar={podeEditar} aoSalvar={() => { setErro(''); void lancamentos.recarregar() }} aoErro={setErro} />
              : <span className="text-muted-foreground">Aguardando ponto</span>}
              <span className="ml-2 text-xs text-muted-foreground">{percentual === null ? '—' : `${percentual}%`}</span></td>
          })}
          <td className="px-2 py-2 font-semibold">{nota === null ? '—' : `${nota}%`}</td>
        </tr>)}</tbody>
      </table></div>
    </CardPadrao>)}
  </div>
}

export default function PaginaDesempenho() { return <ProtegerRota chaveDaPagina="desempenho"><Conteudo /></ProtegerRota> }
