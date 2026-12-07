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

type Linha = { id: string; nome: string; tipo: string; tarifa: string; ativa: boolean }
type Trecho = { linhaId: string; repeticoes: number }
type Versao = {
  id: string; custoAtual: string; opta: boolean; motivo: string | null; criadoEm: string
  trechos: (Trecho & { linha: Linha })[]
}
type Dados = {
  nome: string; ativo: boolean; tetoDia: string | null; pendente: boolean; declaracao: Versao | null; aprovado: Versao | null
  historico: { id: string; tipo: string; opta: boolean; criadoEm: string; motivo: string | null }[]
}
const tipos = [
  { value: 'onibus', label: 'Ônibus' }, { value: 'metro', label: 'Metrô' }, { value: 'brt', label: 'BRT' },
  { value: 'trem', label: 'Trem' }, { value: 'outro', label: 'Outro' },
]
const moeda = (valor: string | number) => Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function EditorTrajeto({ dados, linhas, pessoal, ocupado, salvar }: {
  dados: Dados; linhas: Linha[]; pessoal: boolean; ocupado: boolean; salvar: (corpo: Record<string, unknown>) => Promise<void>
}) {
  const inicial = pessoal || dados.pendente ? dados.declaracao : dados.aprovado ?? dados.declaracao
  const [opta, setOpta] = useState(inicial?.opta ?? false)
  const [trechos, setTrechos] = useState<Trecho[]>(inicial?.trechos.map(({ linhaId, repeticoes }) => ({ linhaId, repeticoes })) ?? [])
  const [linhaId, setLinhaId] = useState('')
  const [vezes, setVezes] = useState(2)
  const selecionadas = new Map([...inicial?.trechos.map(({ linha }) => [linha.id, linha] as const) ?? [], ...linhas.map((linha) => [linha.id, linha] as const)])
  const custo = trechos.reduce((total, trecho) => total + Number(selecionadas.get(trecho.linhaId)?.tarifa ?? 0) * trecho.repeticoes, 0)

  return <form className="space-y-3" onSubmit={(e) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    void salvar({ opta, trechos: opta ? trechos : [], motivo: pessoal ? undefined : form.get('motivo'),
      declaracaoId: pessoal ? undefined : dados.declaracao?.id ?? null })
  }}>
    <label className="flex items-center gap-2"><input type="checkbox" checked={opta} onChange={(e) => setOpta(e.target.checked)} /> Usa vale-transporte</label>
    {opta && <>
      <div className="flex flex-wrap items-end gap-3">
        <SelectPadrao rotulo="Linha de transporte" valor={linhaId} aoMudar={setLinhaId}
          opcoes={linhas.filter((l) => l.ativa && !trechos.some((t) => t.linhaId === l.id))
            .map((l) => ({ value: l.id, label: l.nome + ' · ' + moeda(l.tarifa) }))} />
        <InputPadrao rotulo="Vezes por dia" type="number" min={1} max={8} value={vezes} onChange={(e) => setVezes(Number(e.target.value))} />
        <Button type="button" variant="outline" disabled={!linhaId || vezes < 1 || vezes > 8 || trechos.length >= 12 || ocupado} onClick={() => {
          setTrechos((atuais) => [...atuais, { linhaId, repeticoes: vezes }]); setLinhaId('')
        }}>Adicionar trecho</Button>
      </div>
      <ul className="space-y-2">{trechos.map((t) => <li key={t.linhaId} className="flex flex-wrap items-center gap-2">
        <span>{selecionadas.get(t.linhaId)?.nome ?? 'Linha'} · {t.repeticoes} vezes por dia
          {selecionadas.get(t.linhaId)?.ativa === false && ' · Linha inativa'}</span>
        <Button type="button" variant="outline" size="sm" disabled={ocupado} onClick={() =>
          setTrechos((atuais) => atuais.filter((item) => item.linhaId !== t.linhaId))
        }>Remover</Button>
      </li>)}</ul>
      <p>Custo por dia: {moeda(custo)}</p>
      {dados.tetoDia && custo > Number(dados.tetoDia) && <p role="status">O trajeto passa do teto de {moeda(dados.tetoDia)} por dia.</p>}
    </>}
    {!pessoal && <InputPadrao rotulo="Motivo se o trajeto diferir da declaração" name="motivo" maxLength={300} />}
    <Button type="submit" disabled={!dados.ativo || ocupado || (opta && !trechos.length)}>{pessoal ? 'Enviar declaração' : 'Aprovar trajeto'}</Button>
  </form>
}

function Conteudo() {
  const gerencia = usePermissao('beneficios-rh:view')
  const edita = usePermissao('beneficios-rh:edit')
  const aprova = usePermissao('beneficios-rh:approve')
  const { ocupado, erro, aviso, revisao, gravar, setErro } = useAlteracaoBeneficios()
  const [aba, setAba] = useState('trajetos')
  const atual = gerencia ? aba : 'pessoal'
  const pessoal = atual === 'pessoal'
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [busca, setBusca] = useState('')
  const [teto, setTeto] = useState('')
  const [id, setId] = useState('')
  const [dados, setDados] = useState<Dados>()
  const [editando, setEditando] = useState<Linha | null>()
  const [tipo, setTipo] = useState('onibus')
  const rotaTrajeto = pessoal ? '/vale/meu-trajeto' : id ? '/vale/' + id + '/trajeto' : ''

  useEffect(() => {
    const controle = new AbortController()
    const timer = setTimeout(() => {
      clienteHttp.get<Linha[]>(baseBeneficios + (pessoal ? '/vale/minhas-linhas' : '/vale/linhas'), {
        params: { q: busca }, signal: controle.signal,
      }).then(({ data }) => { if (!controle.signal.aborted) setLinhas(data) })
        .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível carregar as linhas.')) })
    }, 200)
    return () => { controle.abort(); clearTimeout(timer) }
  }, [busca, pessoal, revisao, setErro])

  useEffect(() => {
    if (atual !== 'linhas') return
    const controle = new AbortController()
    clienteHttp.get<{ tetoDia: string | null }>(baseBeneficios + '/vale/configuracao', { signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setTeto(data.tetoDia ?? '') })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível consultar o teto.')) })
    return () => controle.abort()
  }, [atual, revisao, setErro])

  useEffect(() => {
    if (!rotaTrajeto || atual === 'linhas') return
    const controle = new AbortController()
    clienteHttp.get<Dados>(baseBeneficios + rotaTrajeto, { signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setDados(data) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível carregar o trajeto.')) })
    return () => controle.abort()
  }, [atual, rotaTrajeto, revisao, setErro])

  async function gravarLinha(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const rota = editando ? '/vale/linhas/' + editando.id : '/vale/linhas'
    if (await gravar(rota, { nome: form.get('nome'), tipo, tarifa: form.get('tarifa'), ativa: form.has('ativa') },
      'Linha salva.', editando ? 'put' : 'post')) setEditando(undefined)
  }
  function mudarAba(valor: string) {
    if (valor === atual) return
    setAba(valor)
    setDados(undefined)
    setBusca('')
    setErro('')
  }

  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Pessoas > Vale-transporte">Vale-transporte</TituloPagina>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {aviso && <p role="status">{aviso}</p>}
    {gerencia && <nav aria-label="Vale-transporte" className="flex flex-wrap gap-2">
      {[['trajetos', 'Trajetos'], ['linhas', 'Linhas e tarifas'], ['pessoal', 'Meu trajeto']].map(([valor, label]) =>
        <Button key={valor} variant={atual === valor ? 'default' : 'outline'} disabled={ocupado} aria-pressed={atual === valor} onClick={() => mudarAba(valor)}>{label}</Button>
      )}
    </nav>}
    {atual === 'linhas' && <>
      <CardPadrao titulo="Teto diário do trajeto">
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
          e.preventDefault()
          void gravar('/vale/configuracao', { tetoDia: teto.trim() || null }, 'Teto diário salvo.', 'put')
        }}>
          <InputPadrao rotulo="Valor diário do alerta em reais" value={teto} disabled={!edita} inputMode="decimal" maxLength={10} onChange={(e) => setTeto(e.target.value)} />
          {edita && <Button type="submit" disabled={ocupado}>Salvar teto</Button>}
        </form>
      </CardPadrao>
      <CardPadrao titulo="Linhas e tarifas">
        <div className="flex flex-wrap items-end gap-2">
          <InputPadrao rotulo="Buscar linha pelo nome" value={busca} maxLength={120} onChange={(e) => setBusca(e.target.value)} />
          {edita && <Button disabled={ocupado} onClick={() => { setEditando(null); setTipo('onibus') }}>Nova linha</Button>}
        </div>
        {editando !== undefined && <form key={editando?.id ?? 'nova'} className="my-3 space-y-3 rounded-md border border-border p-3" onSubmit={(e) => void gravarLinha(e)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <InputPadrao rotulo="Nome da linha" name="nome" defaultValue={editando?.nome ?? ''} required maxLength={180} />
            <SelectPadrao rotulo="Tipo de condução" valor={tipo} aoMudar={setTipo} opcoes={tipos} />
            <InputPadrao rotulo="Tarifa em reais" name="tarifa" defaultValue={editando?.tarifa ?? ''} required inputMode="decimal" maxLength={6} />
          </div>
          <label className="flex items-center gap-2"><input name="ativa" type="checkbox" defaultChecked={editando?.ativa ?? true} /> Linha ativa</label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={ocupado}>Salvar linha</Button>
            <Button type="button" variant="outline" disabled={ocupado} onClick={() => setEditando(undefined)}>Cancelar</Button>
          </div>
        </form>}
        <ul className="mt-3 space-y-2">{linhas.map((l) => <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2">
          <span>{l.nome} · {moeda(l.tarifa)}{!l.ativa && ' · Inativa'}</span>
          {edita && <Button variant="outline" disabled={ocupado} onClick={() => { setEditando(l); setTipo(l.tipo) }}>Editar</Button>}
        </li>)}</ul>
      </CardPadrao>
    </>}
    {atual === 'trajetos' && <CardPadrao titulo="Funcionário">
      <EscolherFuncionarioBeneficios id={id} selecionar={(novo) => { setId(novo); setDados(undefined); setErro('') }} erro={setErro} />
    </CardPadrao>}
    {atual !== 'linhas' && rotaTrajeto && !dados && !erro && <p role="status">Carregando trajeto…</p>}
    {atual !== 'linhas' && dados && <CardPadrao titulo={dados.nome}>
      {dados.pendente && <p role="status">A declaração aguarda aprovação.</p>}
      <div className="my-3 grid gap-3 sm:grid-cols-2">
        {[['Trajeto declarado', dados.declaracao], ['Trajeto aprovado', dados.aprovado]].map(([titulo, versao]) => {
          const v = versao as Versao | null
          return <div key={String(titulo)} className="rounded-md border border-border p-3">
            <h2 className="font-semibold">{String(titulo)}</h2>
            <p>{v ? v.opta ? moeda(v.custoAtual) + ' por dia' : 'Sem uso de vale-transporte' : 'Sem registro'}</p>
            <ul>{v?.trechos.map((t) => <li key={t.linhaId}>{t.linha.nome} · {t.repeticoes} vezes</li>)}</ul>
          </div>
        })}
      </div>
      {(pessoal || aprova) && <>
        <InputPadrao rotulo="Buscar linha para o trajeto" maxLength={120} value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="mt-3"><EditorTrajeto key={rotaTrajeto + ':' + (dados.declaracao?.id ?? '') + ':' + (dados.aprovado?.id ?? '')}
          dados={dados} linhas={linhas} pessoal={pessoal} ocupado={ocupado}
          salvar={async (corpo) => { await gravar(rotaTrajeto, corpo, pessoal ? 'Declaração enviada.' : 'Trajeto aprovado.', 'post', true) }} /></div>
      </>}
      {dados.historico.length > 0 && <div className="mt-4"><h2 className="font-semibold">Histórico</h2>
        <ul className="space-y-1">{dados.historico.map((h) => <li key={h.id} className="break-words">
          {diaBrBeneficio(h.criadoEm)} · {h.tipo === 'declaracao' ? 'Declaração' : 'Aprovação'} · {h.opta ? 'Usa vale-transporte' : 'Sem uso'}{h.motivo && ' · ' + h.motivo}
        </li>)}</ul>
      </div>}
    </CardPadrao>}
  </main>
}

export default function PaginaValeTransporte() {
  return <ProtegerRota><Conteudo /></ProtegerRota>
}
