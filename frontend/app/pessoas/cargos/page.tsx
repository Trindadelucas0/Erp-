'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { LinhaTabelaClicavel } from '@/components/compartilhado/linha-tabela-clicavel'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { Modal } from '@/components/ui/modal'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { Aviso, LinhaVazia, LinhasCarregando, Th, mensagemDeErroApi, useColecao } from '@/components/pessoas/comum'
import { usePermissao } from '@/hooks/use-permissao'
import { clienteHttp } from '@/services/api'

type Fonte = 'manual' | 'assiduidade' | 'pontualidade' | 'horas_trabalhadas'
type Metrica = { id: string; nome: string; fonte: Fonte; unidade: string; meta: number; maiorMelhor: boolean }
type Cargo = {
  id: string
  nome: string
  descricao: string
  cbo: string
  funcoes: string[]
  metricas: Metrica[]
  descontoMaximo: number | null
  insalubridade: 'nao' | 'minimo' | 'medio' | 'maximo'
  periculosidade: boolean
  ativo: boolean
}
type FormCargo = Omit<Cargo, 'id'>

const VAZIO: FormCargo = {
  nome: '', descricao: '', cbo: '', funcoes: [], metricas: [], descontoMaximo: null,
  insalubridade: 'nao', periculosidade: false, ativo: true,
}
const FONTES: { value: Fonte; label: string; unidade: string }[] = [
  { value: 'manual', label: 'Lançamento manual', unidade: '' },
  { value: 'assiduidade', label: 'Assiduidade (ponto)', unidade: '%' },
  { value: 'pontualidade', label: 'Pontualidade (ponto)', unidade: '%' },
  { value: 'horas_trabalhadas', label: 'Horas trabalhadas (ponto)', unidade: 'h' },
]

function Conteudo() {
  const cargos = useColecao<Cargo>('/cargos', 'cargos')
  const podeCriar = usePermissao('pessoas:create')
  const podeEditar = usePermissao('pessoas:edit')
  const podeExcluir = usePermissao('pessoas:delete')
  const [aberto, setAberto] = useState(false)
  const [id, setId] = useState<string | null>(null)
  const [form, setForm] = useState<FormCargo>(VAZIO)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [salvando, setSalvando] = useState(false)
  const ordenados = useMemo(() => [...cargos.itens].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [cargos.itens])
  const podeSalvar = id ? podeEditar : podeCriar

  function abrir(cargo?: Cargo) {
    setId(cargo?.id ?? null)
    setForm(cargo ? {
      nome: cargo.nome, descricao: cargo.descricao, cbo: cargo.cbo,
      funcoes: [...cargo.funcoes], metricas: cargo.metricas.map((m) => ({ ...m })),
      descontoMaximo: cargo.descontoMaximo, insalubridade: cargo.insalubridade,
      periculosidade: cargo.periculosidade, ativo: cargo.ativo,
    } : { ...VAZIO, funcoes: [], metricas: [] })
    setErro('')
    setAberto(true)
  }

  function alterarMetrica(index: number, dados: Partial<Metrica>) {
    setForm((atual) => ({ ...atual, metricas: atual.metricas.map((m, i) => i === index ? { ...m, ...dados } : m) }))
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setSalvando(true)
    try {
      const corpo = { ...form, nome: form.nome.trim(), descricao: form.descricao.trim(), cbo: form.cbo.trim() }
      if (id) await clienteHttp.put(`/cargos/${id}`, corpo)
      else await clienteHttp.post('/cargos', corpo)
      setAberto(false)
      setMensagem(`Cargo ${corpo.nome} ${id ? 'atualizado' : 'cadastrado'}.`)
      await cargos.recarregar()
    } catch (falha) {
      setErro(mensagemDeErroApi(falha, 'Não foi possível salvar o cargo.'))
    } finally { setSalvando(false) }
  }

  async function excluir() {
    if (!id || !podeExcluir) return
    setErro('')
    setSalvando(true)
    try {
      await clienteHttp.delete(`/cargos/${id}`)
      setAberto(false)
      setMensagem(`Cargo ${form.nome} excluído.`)
      await cargos.recarregar()
    } catch (falha) {
      setErro(mensagemDeErroApi(falha, 'Não foi possível excluir o cargo.'))
    } finally { setSalvando(false) }
  }

  return (
    <div className="space-y-4">
      <TituloPagina caminho="Pessoas > Cargos">Cargos</TituloPagina>
      {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
      {cargos.erro && <Aviso tipo="erro">{cargos.erro}</Aviso>}
      <CardPadrao titulo="Cargos da empresa" descricao="Defina as funções logísticas e as metas usadas depois no desempenho de funcionários."
        acoes={podeCriar ? <BotaoPrimario type="button" onClick={() => abrir()}>+ Novo cargo</BotaoPrimario> : undefined}>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[680px] text-sm">
            <thead><tr className="border-b border-border bg-muted/50"><Th>Cargo</Th><Th>CBO</Th><Th>Funções</Th><Th>Métricas</Th><Th>Situação</Th></tr></thead>
            <tbody>
              {cargos.carregando && <LinhasCarregando colunas={5} />}
              {!cargos.carregando && !ordenados.length && <LinhaVazia colunas={5}>Nenhum cargo cadastrado.</LinhaVazia>}
              {!cargos.carregando && ordenados.map((cargo) => (
                <LinhaTabelaClicavel key={cargo.id} aoClicar={() => abrir(cargo)} ariaLabel={`Abrir cargo ${cargo.nome}`}>
                  <td className="px-2 py-2 font-medium">{cargo.nome}</td>
                  <td className="px-2 py-2">{cargo.cbo || '—'}</td>
                  <td className="px-2 py-2">{cargo.funcoes.join(', ') || '—'}</td>
                  <td className="px-2 py-2">{cargo.metricas.length}</td>
                  <td className="px-2 py-2">{cargo.ativo ? 'Ativo' : 'Inativo'}</td>
                </LinhaTabelaClicavel>
              ))}
            </tbody>
          </table>
        </div>
      </CardPadrao>
      <Modal aberto={aberto} aoFechar={() => !salvando && setAberto(false)} titulo={id ? `Editar cargo — ${form.nome}` : 'Novo cargo'} largura="4xl"
        rodape={<>
          {id && podeExcluir && <Button type="button" variant="outline" className="mr-auto text-destructive" onClick={() => void excluir()} disabled={salvando}>Excluir cargo</Button>}
          <Button type="button" variant="outline" onClick={() => setAberto(false)} disabled={salvando}>Fechar</Button>
          {podeSalvar && <BotaoPrimario type="submit" form="form-cargo" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar cargo'}</BotaoPrimario>}
        </>}>
        <form id="form-cargo" onSubmit={(evento) => void salvar(evento)} className="space-y-5">
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          <div className="grid gap-3 sm:grid-cols-2">
            <InputPadrao rotulo="Nome" name="cargo-nome" value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} disabled={!podeSalvar} required />
            <InputPadrao rotulo="CBO" name="cargo-cbo" value={form.cbo} onChange={(e) => setForm((f) => ({ ...f, cbo: e.target.value }))} disabled={!podeSalvar} placeholder="Ex.: 5211-10" />
          </div>
          <div>
            <label htmlFor="cargo-descricao" className="text-sm font-medium">Descrição</label>
            <textarea id="cargo-descricao" value={form.descricao} onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))} disabled={!podeSalvar} className="mt-1 min-h-20 w-full rounded-md border border-border bg-background p-2" />
          </div>
          <fieldset className="space-y-2"><legend className="text-sm font-semibold">Funções de logística</legend>
            {[{ valor: 'separacao', rotulo: 'Separação de pedidos' }, { valor: 'entrega', rotulo: 'Entrega' }].map((item) => (
              <label key={item.valor} className="mr-5 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.funcoes.includes(item.valor)} disabled={!podeSalvar}
                onChange={(e) => setForm((f) => ({ ...f, funcoes: e.target.checked ? [...f.funcoes, item.valor] : f.funcoes.filter((v) => v !== item.valor) }))} />{item.rotulo}</label>
            ))}
          </fieldset>
          <section className="space-y-3"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Métricas de desempenho</h3>
            {podeSalvar && <Button type="button" variant="outline" onClick={() => setForm((f) => ({ ...f, metricas: [...f.metricas, { id: crypto.randomUUID(), nome: '', fonte: 'manual', unidade: '', meta: 1, maiorMelhor: true }] }))}>+ Métrica</Button>}
          </div>
            {form.metricas.map((m, i) => <div key={m.id} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-2">
              <InputPadrao rotulo="Nome da métrica" name={`metrica-${i}-nome`} value={m.nome} onChange={(e) => alterarMetrica(i, { nome: e.target.value })} disabled={!podeSalvar} />
              <SelectPadrao rotulo="Fonte" valor={m.fonte} aoMudar={(v) => { const fonte = FONTES.find((f) => f.value === v)!; alterarMetrica(i, { fonte: fonte.value, unidade: fonte.unidade }) }} opcoes={FONTES} disabled={!podeSalvar} />
              <InputPadrao rotulo="Meta" name={`metrica-${i}-meta`} type="number" step="0.01" min="0.01" value={m.meta} onChange={(e) => alterarMetrica(i, { meta: Number(e.target.value) })} disabled={!podeSalvar} />
              <InputPadrao rotulo="Unidade" name={`metrica-${i}-unidade`} value={m.unidade} onChange={(e) => alterarMetrica(i, { unidade: e.target.value })} disabled={!podeSalvar} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={m.maiorMelhor} disabled={!podeSalvar} onChange={(e) => alterarMetrica(i, { maiorMelhor: e.target.checked })} />Quanto maior, melhor</label>
              {podeSalvar && <Button type="button" variant="outline" onClick={() => setForm((f) => ({ ...f, metricas: f.metricas.filter((_, index) => index !== i) }))}>Remover métrica</Button>}
            </div>)}
          </section>
          <div className="grid gap-3 sm:grid-cols-2">
            <InputPadrao rotulo="Desconto máximo (%)" name="cargo-desconto" type="number" min="0" max="100" step="0.01" value={form.descontoMaximo ?? ''} onChange={(e) => setForm((f) => ({ ...f, descontoMaximo: e.target.value === '' ? null : Number(e.target.value) }))} disabled={!podeSalvar} />
            <SelectPadrao rotulo="Insalubridade" valor={form.insalubridade} aoMudar={(v) => setForm((f) => ({ ...f, insalubridade: v as FormCargo['insalubridade'] }))} disabled={!podeSalvar}
              opcoes={[{ value: 'nao', label: 'Não' }, { value: 'minimo', label: 'Mínimo' }, { value: 'medio', label: 'Médio' }, { value: 'maximo', label: 'Máximo' }]} />
          </div>
          <div className="flex flex-wrap gap-5">
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.periculosidade} disabled={!podeSalvar} onChange={(e) => setForm((f) => ({ ...f, periculosidade: e.target.checked }))} />Periculosidade</label>
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.ativo} disabled={!podeSalvar} onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))} />Ativo</label>
          </div>
          <p className="rounded-md bg-muted p-3 text-sm">O acesso ao ERP continua em <Link href="/configuracoes?aba=geral&secao=papeis" className="underline">Configurações → Geral → Papéis</Link>. Cadastrar cargo aqui não concede acesso ao sistema.</p>
        </form>
      </Modal>
    </div>
  )
}

export default function PaginaCargos() {
  return <ProtegerRota chaveDaPagina="cargos"><Conteudo /></ProtegerRota>
}
