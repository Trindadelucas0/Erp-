'use client'

import { useEffect, useMemo, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { CardPadrao } from '@/components/ui/card-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { clienteHttp } from '@/services/api'
import { textosContemTodosTermos } from '@/lib/normalizar-busca'

type Linha = { id: string; sku: string; nome: string; unidade: string; fisico: number; reservado: number; disponivel: number; custo: number; venda: number; valorCusto: number; valorVenda: number; vendidos30: number; coberturaDias: number | null; situacao: 'zerado' | 'sem_giro' | 'cobertura_baixa' | 'ok'; curva: 'A' | 'B' | 'C' }
type Relatorio = { data: string; linhas: Linha[]; totais: { produtos: number; valorCusto: number; valorVenda: number; zerados: number; semGiro: number; coberturaBaixa: number } }
const situacoes = { zerado: 'Zerado', sem_giro: 'Sem giro (90 dias)', cobertura_baixa: 'Cobertura baixa', ok: 'Normal' }
const moeda = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function baixarCsv(linhas: Linha[], data: string) {
  const campos = ['SKU', 'Produto', 'Unidade', 'Físico', 'Reservado', 'Disponível', 'Custo', 'Valor em estoque (custo)', 'Valor de venda', 'Vendidos 30 dias', 'Cobertura (dias)', 'Curva', 'Situação']
  const escapar = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const conteudo = [campos, ...linhas.map(l => [l.sku, l.nome, l.unidade, l.fisico, l.reservado, l.disponivel, l.custo, l.valorCusto, l.valorVenda, l.vendidos30, l.coberturaDias ?? '', l.curva, situacoes[l.situacao]])]
    .map(row => row.map(escapar).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\ufeff', conteudo], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a'); link.href = url; link.download = `estoque_${data}.csv`; link.click(); URL.revokeObjectURL(url)
}

function Conteudo() {
  const [dados, setDados] = useState<Relatorio | null>(null)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [situacao, setSituacao] = useState('')
  const [curva, setCurva] = useState('')
  useEffect(() => {
    clienteHttp.get<Relatorio>('/relatorios/estoque').then(r => setDados(r.data)).catch(() => setErro('Não foi possível montar o relatório de estoque.'))
  }, [])
  const linhas = useMemo(() => (dados?.linhas ?? []).filter(l =>
    (!situacao || l.situacao === situacao) && (!curva || l.curva === curva) && textosContemTodosTermos([l.sku, l.nome], busca)), [dados, situacao, curva, busca])
  const totais = dados?.totais
  return <div className="min-w-0 space-y-6">
    <TituloPagina caminho="Relatórios > Estoque">Estoque</TituloPagina>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {!dados && !erro && <p>Carregando relatório…</p>}
    {totais && <section aria-label="Totais do estoque" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {([['Produtos', totais.produtos], ['Valor em estoque (custo)', moeda(totais.valorCusto)], ['Valor de venda', moeda(totais.valorVenda)], ['Zerados', totais.zerados], ['Sem giro (90 dias)', totais.semGiro], ['Cobertura baixa (< 7 dias)', totais.coberturaBaixa]] as const).map(([rotulo, valor]) =>
        <div key={rotulo} className="rounded-lg border border-border p-3"><p className="text-xs text-muted-foreground">{rotulo}</p><strong className="text-lg">{valor}</strong></div>)}
    </section>}
    {dados && <CardPadrao titulo="Posição por produto" acoes={<button type="button" className="rounded border border-border px-3 py-2 text-sm" onClick={() => baixarCsv(linhas, dados.data)}>Exportar CSV</button>}>
      <div className="mb-4 flex flex-wrap gap-3">
        <label className="text-sm">Buscar<input className="block rounded border border-border bg-background p-2" value={busca} onChange={e => setBusca(e.target.value)} placeholder="SKU ou nome" /></label>
        <SelectPadrao rotulo="Situação" valor={situacao} aoMudar={setSituacao} opcoes={[{ value: '', label: 'Todas' }, ...Object.entries(situacoes).map(([value, label]) => ({ value, label }))]} />
        <SelectPadrao rotulo="Curva ABC" valor={curva} aoMudar={setCurva} opcoes={[{ value: '', label: 'Todas' }, { value: 'A', label: 'A (80%)' }, { value: 'B', label: 'B (15%)' }, { value: 'C', label: 'C (5%)' }]} />
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-sm"><caption className="sr-only">Posição do estoque por produto</caption>
        <thead><tr className="border-b text-left"><th className="p-2">Produto</th><th>Físico</th><th>Reservado</th><th>Disponível</th><th>Custo unit.</th><th>Valor (custo)</th><th>Vendidos 30d</th><th>Cobertura</th><th>Curva</th><th>Situação</th></tr></thead>
        <tbody>{linhas.length === 0 && <tr><td colSpan={10} className="p-3">Nenhum produto com estes filtros.</td></tr>}{linhas.map(l => <tr key={l.id} className="border-b border-border/60">
          <td className="p-2"><strong>{l.nome}</strong><span className="block text-xs text-muted-foreground">{l.sku}</span></td><td>{l.fisico} {l.unidade}</td><td>{l.reservado}</td><td>{l.disponivel}</td><td>{moeda(l.custo)}</td><td>{moeda(l.valorCusto)}</td><td>{l.vendidos30}</td><td>{l.coberturaDias == null ? '—' : `${l.coberturaDias} dias`}</td><td>{l.curva}</td><td>{situacoes[l.situacao]}</td>
        </tr>)}</tbody>
      </table></div>
    </CardPadrao>}
  </div>
}

export default function PaginaRelatorioEstoque() { return <ProtegerRota chaveDaPagina="relatorio-estoque"><Conteudo /></ProtegerRota> }
