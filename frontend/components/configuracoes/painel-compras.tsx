'use client'

import { useEffect, useState } from 'react'
import { clienteHttp } from '@/services/api'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { Button } from '@/components/ui/button'

type LinhaFornecedor = { fornecedorId: string; fornecedorNome: string; valorMensal: number }
type LinhaMarca = { marca: string; valorMensal: number }
type Metas = {
  prazoMedioPagamentoMin: number | null
  descontoMedioMin: number | null
  giroEstoqueMin: number | null
  coberturaEstoqueMax: number | null
  concentracaoFornecedorMax: number | null
  comprasSobreVendasMax: number | null
}
type Config = {
  limiteMensalPadrao: number | null
  limitesPorMes: Record<string, number>
  limitesFornecedor: LinhaFornecedor[]
  limitesMarca: LinhaMarca[]
  politica: 'avisar' | 'exigir_aprovacao' | 'bloquear'
  alcadaAprovacao: number | null
  alertaPercentual: number
  metas: Metas
  metasVolumeFornecedor: LinhaFornecedor[]
}
type Fornecedor = { id: string; nome: string; nomeFantasia?: string; ativo: boolean }
type Secao = 'limites' | 'metas'
type Uso = { limite: number | null; comprometido: number; saldo: number | null; percentual: number | null; situacao: string }
type Acompanhamento = {
  pedidosNoMes: number; totalCompras: number; faturamentoMes: number; valorEstoque: number
  geral: Uso; fornecedores: (LinhaFornecedor & Uso)[]; marcas: (LinhaMarca & Uso)[]
  metas: { chave: keyof Metas; rotulo: string; unidade: string; meta: number | null; realizado: number | null; atingida: boolean | null }[]
  volumeFornecedores: (LinhaFornecedor & { realizado: number; percentual: number; falta: number })[]
}

const metas: { chave: keyof Metas; rotulo: string; unidade: string }[] = [
  { chave: 'prazoMedioPagamentoMin', rotulo: 'Prazo médio de pagamento', unidade: 'dias' },
  { chave: 'descontoMedioMin', rotulo: 'Desconto médio negociado', unidade: '%' },
  { chave: 'giroEstoqueMin', rotulo: 'Giro de estoque', unidade: 'vezes/ano' },
  { chave: 'coberturaEstoqueMax', rotulo: 'Cobertura de estoque', unidade: 'dias' },
  { chave: 'concentracaoFornecedorMax', rotulo: 'Concentração no maior fornecedor', unidade: '%' },
  { chave: 'comprasSobreVendasMax', rotulo: 'Compras sobre vendas', unidade: '%' },
]
const numero = (texto: string) => texto.trim() === '' ? null : Number(texto.replace(',', '.'))
const texto = (valor: number | null | undefined) => valor == null ? '' : String(valor)
const mesAtual = () => new Date().toISOString().slice(0, 7)

export function PainelCompras({ secao, podeAlterar }: { secao: Secao; podeAlterar: boolean }) {
  const [config, setConfig] = useState<Config | null>(null)
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [mes, setMes] = useState(mesAtual())
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [acompanhamento, setAcompanhamento] = useState<Acompanhamento | null>(null)
  const [recarregar, setRecarregar] = useState(0)

  useEffect(() => {
    let ativo = true
    clienteHttp.get<{ config: Config }>('/configuracoes-compras').then(({ data }) => { if (ativo) setConfig(data.config) })
      .catch(e => { if (ativo) setErro(extrairMensagemApi(e, 'Não foi possível carregar as configurações de compras.')) })
    clienteHttp.get<{ fornecedores: Fornecedor[] }>('/fornecedores').then(({ data }) => { if (ativo) setFornecedores(data.fornecedores ?? []) })
      .catch(() => {})
    return () => { ativo = false }
  }, [])
  useEffect(() => {
    let ativo = true
    clienteHttp.get<Acompanhamento>('/configuracoes-compras/acompanhamento', { params: { competencia: mes } })
      .then(({ data }) => { if (ativo) setAcompanhamento(data) })
      .catch(e => { if (ativo) setErro(extrairMensagemApi(e, 'Não foi possível carregar o acompanhamento.')) })
    return () => { ativo = false }
  }, [mes, recarregar])

  async function salvar() {
    if (!config || salvando) return
    setErro(''); setMensagem(''); setSalvando(true)
    try {
      const { data } = await clienteHttp.put<{ config: Config }>('/configuracoes-compras', config)
      setConfig(data.config)
      setRecarregar(n => n + 1)
      setMensagem(secao === 'limites' ? 'Limites salvos.' : 'Metas salvas.')
    } catch (e) { setErro(extrairMensagemApi(e, 'Não foi possível salvar as configurações.')) }
    finally { setSalvando(false) }
  }

  function campoNumero(rotulo: string, valor: number | null, mudar: (n: number | null) => void, dica?: string) {
    return <InputPadrao rotulo={rotulo} inputMode="decimal" type="number" min="0" step="0.01" value={texto(valor)}
      onChange={e => mudar(numero(e.target.value))} disabled={!podeAlterar || salvando} placeholder={dica} />
  }

  function linhasFornecedor(titulo: string, linhas: LinhaFornecedor[], mudar: (l: LinhaFornecedor[]) => void) {
    return <CardPadrao titulo={titulo}><div className="space-y-3">
      {linhas.map((linha, i) => <div key={`${titulo}-${i}`} className="grid gap-2 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <SelectPadrao rotulo={`Fornecedor ${i + 1}`} valor={linha.fornecedorId} aoMudar={id => mudar(linhas.map((l, n) => n === i ? { ...l, fornecedorId: id, fornecedorNome: fornecedores.find(f => f.id === id)?.nomeFantasia || fornecedores.find(f => f.id === id)?.nome || '' } : l))}
          opcoes={fornecedores.filter(f => f.ativo).map(f => ({ value: f.id, label: f.nomeFantasia || f.nome }))} disabled={!podeAlterar || salvando} />
        {campoNumero('Valor mensal (R$)', linha.valorMensal, n => mudar(linhas.map((l, j) => j === i ? { ...l, valorMensal: n ?? 0 } : l)))}
        <Button type="button" variant="outline" onClick={() => mudar(linhas.filter((_, j) => j !== i))} disabled={!podeAlterar || salvando}>Remover</Button>
      </div>)}
      {podeAlterar && <Button type="button" variant="outline" onClick={() => mudar([...linhas, { fornecedorId: '', fornecedorNome: '', valorMensal: 0 }])}>Adicionar fornecedor</Button>}
    </div></CardPadrao>
  }

  if (!config) return <p className="text-sm text-muted-foreground">{erro || 'Carregando configurações de compras…'}</p>
  return <div className="space-y-4">
    {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    {mensagem && <p role="status" className="text-sm text-emerald-700">{mensagem}</p>}
    <CardPadrao titulo={secao === 'limites' ? 'Acompanhamento do limite' : 'Acompanhamento das metas'}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-2"><InputPadrao rotulo="Mês do acompanhamento" type="month" value={mes} onChange={e => setMes(e.target.value)} />
          <Button type="button" variant="outline" onClick={() => setRecarregar(n => n + 1)}>Atualizar</Button></div>
        {acompanhamento && (secao === 'limites' ? <>
          <p className="text-sm">Comprometido <strong>{acompanhamento.geral.comprometido.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
            {acompanhamento.geral.limite != null && <> de {acompanhamento.geral.limite.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} · saldo {acompanhamento.geral.saldo?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</>}
            {' '}· {acompanhamento.pedidosNoMes} pedido(s) · {acompanhamento.geral.situacao.replace('_', ' ')}</p>
          {[...acompanhamento.fornecedores.map(f => ({ nome: f.fornecedorNome, uso: f })), ...acompanhamento.marcas.map(m => ({ nome: m.marca, uso: m }))].map(l =>
            <p key={l.nome} className="text-sm">{l.nome}: {l.uso.comprometido.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} / {l.uso.limite?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} · {l.uso.situacao.replace('_', ' ')}</p>)}
        </> : <>
          <p className="text-sm text-muted-foreground">Compras {acompanhamento.totalCompras.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} · vendas {acompanhamento.faturamentoMes.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} · estoque {acompanhamento.valorEstoque.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
          {acompanhamento.metas.map(m => <p key={m.chave} className="text-sm">{m.rotulo}: meta {m.meta == null ? '—' : `${m.meta} ${m.unidade}`} · realizado {m.realizado == null ? 'sem dados' : `${m.realizado} ${m.unidade}`} · {m.atingida == null ? 'sem comparação' : m.atingida ? 'atingida' : 'não atingida'}</p>)}
          {acompanhamento.volumeFornecedores.map(f => <p key={f.fornecedorId} className="text-sm">Volume com {f.fornecedorNome}: {f.realizado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} / {f.valorMensal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>)}
        </>)}
      </div>
    </CardPadrao>
    {secao === 'limites' ? <>
      <CardPadrao titulo="Limite de compras" descricao="Parâmetros mensais por empresa.">
        <div className="grid gap-4 sm:grid-cols-3">
          {campoNumero('Limite mensal geral (R$)', config.limiteMensalPadrao, n => setConfig({ ...config, limiteMensalPadrao: n }), 'Em branco = sem limite')}
          {campoNumero('Alçada por pedido (R$)', config.alcadaAprovacao, n => setConfig({ ...config, alcadaAprovacao: n }), 'Em branco = sem alçada')}
          {campoNumero('Alertar ao atingir (%)', config.alertaPercentual, n => setConfig({ ...config, alertaPercentual: n ?? 80 }))}
          <SelectPadrao rotulo="Quando o pedido estoura o limite" valor={config.politica} aoMudar={v => setConfig({ ...config, politica: v as Config['politica'] })}
            opcoes={[{ value: 'avisar', label: 'Só avisar' }, { value: 'exigir_aprovacao', label: 'Exigir aprovação do Administrador' }, { value: 'bloquear', label: 'Bloquear' }]} disabled={!podeAlterar || salvando} />
        </div>
      </CardPadrao>
      <CardPadrao titulo="Limite próprio por mês" descricao="Em branco, vale o limite mensal geral.">
        <div className="grid gap-3 sm:grid-cols-[11rem_1fr] sm:items-end">
          <InputPadrao rotulo="Mês" type="month" value={mes} onChange={e => setMes(e.target.value)} />
          {campoNumero('Limite do mês (R$)', config.limitesPorMes[mes] ?? null, n => {
            const limitesPorMes = { ...config.limitesPorMes }
            if (n == null) delete limitesPorMes[mes]; else limitesPorMes[mes] = n
            setConfig({ ...config, limitesPorMes })
          })}
        </div>
      </CardPadrao>
      {linhasFornecedor('Limite por fornecedor (mensal)', config.limitesFornecedor, v => setConfig({ ...config, limitesFornecedor: v }))}
      <CardPadrao titulo="Limite por marca (mensal)"><div className="space-y-3">
        {config.limitesMarca.map((linha, i) => <div key={i} className="grid gap-2 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
          <InputPadrao rotulo={`Marca ${i + 1}`} value={linha.marca} onChange={e => setConfig({ ...config, limitesMarca: config.limitesMarca.map((l, j) => j === i ? { ...l, marca: e.target.value } : l) })} disabled={!podeAlterar || salvando} />
          {campoNumero('Valor mensal (R$)', linha.valorMensal, n => setConfig({ ...config, limitesMarca: config.limitesMarca.map((l, j) => j === i ? { ...l, valorMensal: n ?? 0 } : l) }))}
          <Button type="button" variant="outline" onClick={() => setConfig({ ...config, limitesMarca: config.limitesMarca.filter((_, j) => j !== i) })} disabled={!podeAlterar || salvando}>Remover</Button>
        </div>)}
        {podeAlterar && <Button type="button" variant="outline" onClick={() => setConfig({ ...config, limitesMarca: [...config.limitesMarca, { marca: '', valorMensal: 0 }] })}>Adicionar marca</Button>}
      </div></CardPadrao>
    </> : <>
      <CardPadrao titulo="Metas de compras" descricao="Em branco = sem meta."><div className="grid gap-4 sm:grid-cols-2">
        {metas.map(m => <div key={m.chave}>{campoNumero(`${m.rotulo} (${m.unidade})`, config.metas[m.chave], n => setConfig({ ...config, metas: { ...config.metas, [m.chave]: n } }))}</div>)}
      </div></CardPadrao>
      {linhasFornecedor('Meta de volume por fornecedor (mensal)', config.metasVolumeFornecedor, v => setConfig({ ...config, metasVolumeFornecedor: v }))}
    </>}
    {podeAlterar && <div className="flex justify-end"><BotaoPrimario type="button" onClick={() => void salvar()} disabled={salvando}>{salvando ? 'Salvando…' : secao === 'limites' ? 'Salvar limites' : 'Salvar metas'}</BotaoPrimario></div>}
  </div>
}
