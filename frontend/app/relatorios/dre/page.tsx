'use client'

import { useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

type Regime = 'competencia' | 'caixa'
type Periodo = { inicio: string; fim: string; regime: Regime }
type Dre = {
  periodo: Periodo
  linhas: { id: string; codigo: string; nome: string; tipo: string; nivel: number; valor: number }[]
  semPlano: { receita: number; despesa: number }
  receitas: number
  despesas: number
  resultado: number
  vendas: { receita: number; custoEstimado: number | null; margemEstimada: number | null; margemPercentual: number | null; itensSemCusto: number }
}

const dinheiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const regimes = [
  { value: 'competencia', label: 'Competência (emissão)' },
  { value: 'caixa', label: 'Caixa (baixas)' },
] as const

function periodoInicial(): Periodo {
  const fim = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  return { inicio: `${fim.slice(0, 7)}-01`, fim, regime: 'competencia' }
}

function baixarCsv(dre: Dre) {
  const celula = (valor: string | number) => {
    const texto = typeof valor === 'number' ? String(valor).replace('.', ',') : valor
    const literal = typeof valor === 'string' && /^[\s]*[=+\-@]/.test(texto) ? `'${texto}` : texto
    return `"${literal.replace(/"/g, '""')}"`
  }
  const linhas = [
    ['Código', 'Plano financeiro', 'Tipo', 'Valor'],
    ...dre.linhas.map((linha) => [linha.codigo, linha.nome, linha.tipo, linha.valor]),
    ['', 'Receitas sem plano válido', 'receita', dre.semPlano.receita],
    ['', 'Despesas sem plano válido', 'despesa', dre.semPlano.despesa],
    ['', 'Resultado do período', '', dre.resultado],
  ]
  const arquivo = new Blob(['\ufeff', linhas.map((linha) => linha.map(celula).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const endereco = URL.createObjectURL(arquivo)
  const link = document.createElement('a')
  link.href = endereco
  link.download = `dre-${dre.periodo.regime}-${dre.periodo.inicio}-${dre.periodo.fim}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(endereco), 1000)
}

function ConteudoDre() {
  const [filtros, setFiltros] = useState(periodoInicial)
  const [periodo, setPeriodo] = useState(filtros)
  const [dre, setDre] = useState<Dre | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => {
    const controle = new AbortController()
    setDre(null)
    setErro('')
    clienteHttp.get<Dre>('/relatorios/dre', { params: periodo, signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setDre(data) })
      .catch((falha) => {
        if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível carregar o DRE.'))
      })
    return () => controle.abort()
  }, [periodo])

  return (
    <main className="min-w-0 space-y-5">
      <TituloPagina caminho="Relatórios > DRE">DRE — Demonstrativo de Resultado</TituloPagina>
      <CardPadrao titulo="Período">
        <form className="flex flex-wrap items-end gap-3" onSubmit={(evento) => {
          evento.preventDefault()
          setPeriodo({ ...filtros })
        }}>
          <InputPadrao rotulo="Início" type="date" value={filtros.inicio} required max={filtros.fim}
            onChange={(e) => setFiltros({ ...filtros, inicio: e.target.value })} />
          <InputPadrao rotulo="Fim" type="date" value={filtros.fim} required min={filtros.inicio}
            onChange={(e) => setFiltros({ ...filtros, fim: e.target.value })} />
          <SelectPadrao rotulo="Regime" valor={filtros.regime} opcoes={regimes}
            aoMudar={(regime) => setFiltros({ ...filtros, regime: regime === 'caixa' ? 'caixa' : 'competencia' })} />
          <Button type="submit">Consultar</Button>
        </form>
      </CardPadrao>
      {erro ? <p role="alert" className="text-destructive">{erro}</p> : !dre && <p role="status">Carregando o DRE…</p>}
      {dre && (
        <>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Receitas', dinheiro.format(dre.receitas)],
              ['Despesas', dinheiro.format(dre.despesas)],
              ['Resultado', dinheiro.format(dre.resultado)],
              ['Margem bruta estimada', dre.vendas.margemPercentual == null ? '—' : `${dre.vendas.margemPercentual.toLocaleString('pt-BR')}%`],
            ].map(([rotulo, valor]) => <div key={rotulo} className="rounded-md border p-3"><dt className="text-sm">{rotulo}</dt><dd className="text-xl font-semibold">{valor}</dd></div>)}
          </dl>
          <CardPadrao titulo="Demonstrativo por plano financeiro" acoes={<Button type="button" variant="outline" onClick={() => baixarCsv(dre)}>Exportar CSV</Button>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <caption className="sr-only">Receitas e despesas agrupadas pelo plano financeiro</caption>
                <thead><tr className="border-b text-left"><th scope="col" className="p-2">Código</th><th scope="col">Plano</th><th scope="col">Tipo</th><th scope="col" className="text-right">Valor</th></tr></thead>
                <tbody>
                  {dre.linhas.map((linha) => (
                    <tr key={linha.id} className="border-b">
                      <td className="p-2">{linha.codigo}</td>
                      <td style={{ paddingInlineStart: Math.min(linha.nivel, 8) * 12 }}>{linha.nome}</td>
                      <td>{linha.tipo === 'receita' ? 'Receita' : 'Despesa'}</td>
                      <td className="text-right tabular-nums">{dinheiro.format(linha.valor)}</td>
                    </tr>
                  ))}
                  {dre.linhas.length === 0 && <tr><td colSpan={4} className="p-3">Nenhum plano disponível para exibição.</td></tr>}
                  {(dre.semPlano.receita !== 0 || dre.semPlano.despesa !== 0) && (
                    <tr className="border-b"><td className="p-2" colSpan={3}>Resultado de lançamentos sem plano válido</td>
                      <td className="text-right">{dinheiro.format(dre.semPlano.receita - dre.semPlano.despesa)}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">Os valores dos planos pais incluem os lançamentos dos planos filhos.</p>
          </CardPadrao>
          <CardPadrao titulo="Estimativa de margem dos pedidos de venda">
            <p className="text-sm">Receita dos itens {dinheiro.format(dre.vendas.receita)}</p>
            {dre.vendas.itensSemCusto > 0
              ? <p className="text-sm">Margem indisponível. {dre.vendas.itensSemCusto} item(ns) sem custo cadastrado.</p>
              : <p className="text-sm">Custo estimado {dinheiro.format(dre.vendas.custoEstimado ?? 0)} · Margem {dinheiro.format(dre.vendas.margemEstimada ?? 0)}</p>}
            <p className="mt-2 text-sm text-muted-foreground">A estimativa usa o custo atual do cadastro. Os pedidos não entram novamente no resultado financeiro.</p>
          </CardPadrao>
        </>
      )}
    </main>
  )
}

export default function PaginaDre() {
  return <ProtegerRota chaveDaPagina="relatorio-dre"><ConteudoDre /></ProtegerRota>
}
