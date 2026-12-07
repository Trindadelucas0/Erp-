'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useRef, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { diaAtualPonto, diaPonto } from '@/components/pessoas/comprovante-de-marcacao'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

type Funcionario = { id: string; ativo: boolean; pessoa: { nome: string }; acesso: { userId: string } | null }
type Usuario = { user: { id: string; name: string; email: string } }
type Marcacao = { id: string; numero: number; hora: string; desconsiderada: boolean }
type Ajuste = { id: string; hora: string; tipo: string; motivo: string; operador: string; criadoEm: string }
type Dia = { data: string; horas: string[]; feriado: boolean; previsto: number | null; trabalhado: number; incompleto: boolean
  originais: Marcacao[]; ajustes: Ajuste[] }
type Espelho = { funcionario: string; jornada: string | null; dias: Dia[] }
type FormularioAjuste = { tipo: 'inclusao'; dia: string } | { tipo: 'desconsiderada'; dia: string; marcacaoId: string; hora: string }

const base = '/ponto'
const caminhoFuncionario = (id: string) => base + '/funcionarios/' + id
const tempo = (minutos: number) => Math.floor(minutos / 60) + 'h ' + String(minutos % 60).padStart(2, '0') + 'min'

function Conteudo() {
  const { perfil } = useSessaoDoUsuario()
  const podeEditar = usePermissao('ponto:edit')
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([])
  const [busca, setBusca] = useState('')
  const [id, setId] = useState('')
  const [inicio, setInicio] = useState(() => diaAtualPonto().slice(0, 7) + '-01')
  const [fim, setFim] = useState(diaAtualPonto)
  const [consulta, setConsulta] = useState<{ id: string; inicio: string; fim: string }>()
  const [espelho, setEspelho] = useState<Espelho>()
  const [formulario, setFormulario] = useState<FormularioAjuste>()
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [vincular, setVincular] = useState(false)
  const [buscaUsuario, setBuscaUsuario] = useState('')
  const [escolhido, setEscolhido] = useState('')
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [revisao, setRevisao] = useState(0)
  const [diasAbertos, setDiasAbertos] = useState<string[]>([])
  const enviando = useRef(false)
  const chaveAjuste = useRef<{ corpo: string; id: string } | null>(null)

  useEffect(() => {
    const controle = new AbortController()
    const timer = window.setTimeout(() => {
      clienteHttp.get<Funcionario[]>(base + '/funcionarios', { params: { q: busca }, signal: controle.signal })
        .then(({ data }) => { if (!controle.signal.aborted) setFuncionarios(data) })
        .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível listar os funcionários.')) })
    }, 200)
    return () => { controle.abort(); window.clearTimeout(timer) }
  }, [busca, revisao])

  useEffect(() => {
    if (!consulta) return
    const controle = new AbortController()
    setCarregando(true)
    clienteHttp.get<Espelho>(caminhoFuncionario(consulta.id) + '/espelho', {
      params: { inicio: consulta.inicio, fim: consulta.fim }, signal: controle.signal,
    })
      .then(({ data }) => { if (!controle.signal.aborted) setEspelho(data) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível carregar o espelho.')) })
      .finally(() => { if (!controle.signal.aborted) setCarregando(false) })
    return () => controle.abort()
  }, [consulta, revisao])

  useEffect(() => {
    if (!vincular) return
    const controle = new AbortController()
    const timer = window.setTimeout(() => {
      clienteHttp.get<Usuario[]>(base + '/usuarios-disponiveis', { params: { q: buscaUsuario }, signal: controle.signal })
        .then(({ data }) => { if (!controle.signal.aborted) setUsuarios(data) })
        .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível consultar os usuários.')) })
    }, 200)
    return () => { controle.abort(); window.clearTimeout(timer) }
  }, [vincular, buscaUsuario])

  function consultar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setAviso('')
    setFormulario(undefined)
    setDiasAbertos([])
    setEspelho(undefined)
    setConsulta({ id, inicio, fim })
  }

  async function salvar(caminho: string, corpo: Record<string, unknown>, mensagem: string) {
    if (enviando.current) return false
    enviando.current = true
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      await clienteHttp.post(caminho, corpo)
      setAviso(mensagem)
      setRevisao((r) => r + 1)
      return true
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível gravar a alteração.'))
      return false
    } finally {
      setOcupado(false)
      enviando.current = false
    }
  }

  async function ajustar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!formulario || !consulta) return
    const campos = new FormData(evento.currentTarget)
    const corpo = formulario.tipo === 'inclusao'
      ? { tipo: formulario.tipo, data: formulario.dia, hora: campos.get('hora'), motivo: campos.get('motivo') }
      : { tipo: formulario.tipo, marcacaoId: formulario.marcacaoId, motivo: campos.get('motivo') }
    const perspectiva = JSON.stringify([consulta.id, corpo])
    if (chaveAjuste.current?.corpo !== perspectiva) chaveAjuste.current = { corpo: perspectiva, id: crypto.randomUUID() }
    if (await salvar(caminhoFuncionario(consulta.id) + '/ajustes', {
      ...corpo, operacaoId: chaveAjuste.current.id,
    }, 'Ajuste registrado.')) {
      setFormulario(undefined)
      chaveAjuste.current = null
    }
  }

  const selecionado = funcionarios.find((f) => f.id === id)
  const podeVincular = !!perfil?.ehAdmin && !!selecionado?.ativo && !selecionado.acesso
  const hoje = diaAtualPonto()
  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Pessoas > Controle de ponto">Controle de ponto</TituloPagina>
    {erro && <p role="alert" className="break-words text-destructive">{erro}</p>}
    {aviso && <p role="status">{aviso}</p>}
    <CardPadrao titulo="Consultar espelho">
      <form className="space-y-3" onSubmit={consultar}>
        <div className="grid gap-3 sm:grid-cols-2">
          <InputPadrao rotulo="Buscar funcionário pelo nome" maxLength={120} value={busca} onChange={(e) => setBusca(e.target.value)} />
          <SelectPadrao rotulo="Funcionário" obrigatorio valor={id} aoMudar={(valor) => { setId(valor); setVincular(false); setEscolhido('') }}
            opcoes={funcionarios.map((f) => ({ value: f.id, label: f.pessoa.nome + (f.ativo ? '' : ' · Inativo') }))} />
          <InputPadrao type="date" rotulo="Data inicial" value={inicio} required onChange={(e) => setInicio(e.target.value)} />
          <InputPadrao type="date" rotulo="Data final" value={fim} required onChange={(e) => setFim(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!id || !inicio || !fim || ocupado}>Consultar</Button>
          {podeVincular && <Button type="button" variant="outline" disabled={ocupado} onClick={() => setVincular(true)}>Vincular acesso do funcionário</Button>}
        </div>
      </form>
    </CardPadrao>
    {vincular && selecionado && <CardPadrao titulo={'Vincular acesso · ' + selecionado.pessoa.nome}>
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault()
        if (escolhido) void salvar(caminhoFuncionario(id) + '/vinculo', { userId: escolhido }, 'Acesso vinculado.').then((ok) => {
          if (ok) { setVincular(false); setEscolhido(''); setBuscaUsuario('') }
        })
      }}>
        <InputPadrao rotulo="Buscar usuário ativo por nome ou e-mail" value={buscaUsuario} maxLength={120} onChange={(e) => setBuscaUsuario(e.target.value)} />
        <SelectPadrao rotulo="Usuário da empresa" valor={escolhido} aoMudar={setEscolhido}
          opcoes={usuarios.map(({ user }) => ({ value: user.id, label: user.name + ' · ' + user.email }))} obrigatorio />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={ocupado || !escolhido}>Confirmar vínculo</Button>
          <Button type="button" variant="outline" disabled={ocupado} onClick={() => setVincular(false)}>Cancelar</Button>
        </div>
      </form>
    </CardPadrao>}
    {carregando && <p role="status">Carregando espelho…</p>}
    {espelho && <CardPadrao titulo={espelho.funcionario} descricao={espelho.jornada ?? 'Jornada sem vínculo'}>
      <ol className="space-y-2">{espelho.dias.map((d) => {
        const aberta = diasAbertos.includes(d.data)
        return <li key={d.data} className="rounded-md border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold">{diaPonto(d.data)}{d.feriado ? ' · Feriado de folga' : ''}</p>
              <p>{d.horas.join(' · ') || 'Sem marcações'}</p>
              <p className="text-sm">Trabalhado: {tempo(d.trabalhado)}{d.previsto !== null && ' · Previsto: ' + tempo(d.previsto)}
                {d.incompleto && ' · Marcação em aberto'}</p>
            </div>
            <Button type="button" variant="outline" aria-expanded={aberta} onClick={() =>
              setDiasAbertos((atuais) => aberta ? atuais.filter((data) => data !== d.data) : [...atuais, d.data])
            }>{aberta ? 'Fechar detalhes' : 'Ver marcações e ajustes'}</Button>
          </div>
          {aberta && <div className="mt-3 space-y-3">
            <h3 className="font-medium">Marcações originais</h3>
            {d.originais.length === 0 && <p>Nenhuma marcação original neste dia.</p>}
            <ul className="space-y-2">{d.originais.map((m) => <li key={m.id} className="flex flex-wrap items-center gap-2">
              <span>{m.hora}{m.desconsiderada && ' · Desconsiderada'}</span>
              <Link className="underline" href={'/comprovante-ponto?origem=gestao&numero=' + m.numero}>Comprovante {m.numero}</Link>
              {podeEditar && !m.desconsiderada && <Button type="button" size="sm" variant="outline" disabled={ocupado} onClick={() =>
                setFormulario({ tipo: 'desconsiderada', dia: d.data, marcacaoId: m.id, hora: m.hora })
              }>Desconsiderar</Button>}
            </li>)}</ul>
            {d.ajustes.length > 0 && <div><h3 className="font-medium">Ajustes</h3>
              <ul className="space-y-1">{d.ajustes.map((a) => <li key={a.id} className="break-words">
                {a.hora} · {a.tipo === 'inclusao' ? 'Inclusão' : 'Desconsiderada'} · {a.operador} · {a.motivo}
              </li>)}</ul>
            </div>}
            {podeEditar && d.data <= hoje && <Button type="button" variant="outline" disabled={ocupado} onClick={() =>
              setFormulario({ tipo: 'inclusao', dia: d.data })
            }>Incluir marcação</Button>}
            {formulario?.dia === d.data && <form key={formulario.tipo === 'inclusao' ? d.data : formulario.marcacaoId} onSubmit={(e) => void ajustar(e)}
              className="flex flex-wrap items-end gap-2 border-t border-border pt-3">
              {formulario.tipo === 'inclusao' ? <InputPadrao rotulo="Hora da marcação" name="hora" type="time" required /> :
                <p>Desconsiderar a marcação das {formulario.hora}</p>}
              <InputPadrao rotulo="Motivo do ajuste" name="motivo" required minLength={3} maxLength={400} />
              <Button type="submit" disabled={ocupado}>Salvar ajuste</Button>
              <Button type="button" variant="outline" disabled={ocupado} onClick={() => setFormulario(undefined)}>Cancelar</Button>
            </form>}
          </div>}
        </li>
      })}</ol>
    </CardPadrao>}
  </main>
}

export default function PaginaControlePonto() {
  return <ProtegerRota chaveDaPagina="controle-ponto"><Conteudo /></ProtegerRota>
}
