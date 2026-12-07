'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useRef, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { useSessaoDoUsuario } from '@/components/compartilhado/sessao-do-usuario'
import { statusAcesso, statusAdmissao, useFilaAdmissoes, type AdmissaoResumo } from '@/components/pessoas/fila-admissoes'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { dataAdmissaoBr, documentosAdmissao, escolaridades, estadosCivis } from '@/lib/admissao-rh'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { urlPublicaDoApp } from '@/lib/url-publica'
import { clienteHttp } from '@/services/api'

type Acao = 'renovar' | 'devolver' | 'cancelar' | 'aprovar'
type Arquivo = { id: string; tipoDocumento: string; nomeOriginal: string }
type Detalhe = AdmissaoResumo & {
  cpf: string; rg: string | null; email: string | null; telefone: string | null; dataNascimento: string | null
  estadoCivil: string | null; grauInstrucao: string | null; nacionalidade: string | null; sexo: string | null; pis: string | null
  cep: string | null; logradouro: string | null; numero: string | null; bairro: string | null; cidade: string | null; uf: string | null
  filhosMenores14: number; dependentesIrrf: number; motivoRevisao: string | null
  arquivos: Arquivo[]; eventos: { id: string; acao: string; motivo: string | null; criadoEm: string }[]
}
type Opcoes = { cargos: { id: string; nome: string }[]; jornadas: { id: string; nome: string }[] }
const rotulosAcao: Record<Acao, string> = {
  renovar: 'Gerar novo link', devolver: 'Devolver para correção', cancelar: 'Cancelar admissão', aprovar: 'Aprovar admissão',
}
const rotulosEventos: Record<string, string> = {
  convite_criado: 'Convite criado', convite_renovado: 'Convite renovado', ficha_enviada: 'Ficha enviada',
  ficha_devolvida: 'Ficha devolvida', admissao_cancelada: 'Admissão cancelada', admissao_aprovada: 'Admissão aprovada',
  acesso_liberado: 'Acesso liberado', acesso_recusado: 'Acesso recusado',
}
const base = '/admissoes-rh'

function Conteudo() {
  const { perfil } = useSessaoDoUsuario()
  const podeCriar = usePermissao('admissao-rh:create')
  const podeEditar = usePermissao('admissao-rh:edit')
  const podeAprovar = usePermissao('admissao-rh:approve')
  const { fila, pagina, setPagina, erro: erroFila, recarregar } = useFilaAdmissoes(base)
  const [opcoes, setOpcoes] = useState<Opcoes>()
  const [detalheId, setDetalheId] = useState('')
  const [detalhe, setDetalhe] = useState<Detalhe>()
  const [revisao, setRevisao] = useState(0)
  const [novo, setNovo] = useState(false)
  const [cargo, setCargo] = useState('')
  const [jornada, setJornada] = useState('')
  const [link, setLink] = useState('')
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [acaoComMotivo, setAcaoComMotivo] = useState<'devolver' | 'cancelar'>()
  const bloqueio = useRef(false)

  useEffect(() => {
    if (!novo) return
    const controle = new AbortController()
    clienteHttp.get<Opcoes>(base + '/opcoes', { signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setOpcoes(data) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível carregar os cargos e jornadas.')) })
    return () => controle.abort()
  }, [novo])

  useEffect(() => {
    if (!detalheId) return
    const controle = new AbortController()
    clienteHttp.get<Detalhe>(base + '/' + detalheId, { signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setDetalhe(data) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível abrir a admissão.')) })
    return () => controle.abort()
  }, [detalheId, revisao])

  async function salvar(rota: string, corpo: Record<string, unknown>, sucesso: string) {
    if (bloqueio.current) return false
    bloqueio.current = true
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      const { data } = await clienteHttp.post<{ token?: string; registro?: AdmissaoResumo }>(rota, corpo)
      if (data.token) setLink(urlPublicaDoApp() + '/admissao/' + data.token)
      if (data.registro) setDetalheId(data.registro.id)
      setAviso(sucesso)
      setRevisao((v) => v + 1)
      recarregar()
      return true
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível registrar a ação.'))
      return false
    } finally {
      bloqueio.current = false
      setOcupado(false)
    }
  }

  async function criar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    if (await salvar(base, {
      cpf: campos.get('cpf'), cargoId: cargo, jornadaId: jornada || null, dataAdmissao: campos.get('dataAdmissao'),
    }, 'Convite criado.')) {
      setNovo(false)
      setCargo('')
      setJornada('')
    }
  }

  function executar(acao: Acao, motivo?: string) {
    return salvar(base + '/' + detalheId + '/acoes', { acao, motivo },
      acao === 'aprovar' ? 'Funcionário cadastrado e encaminhado para Aprovações pendentes.' : 'Alteração registrada.')
      .then((ok) => { if (ok) setAcaoComMotivo(undefined) })
  }

  async function baixar(arquivo: Arquivo) {
    try {
      const { data } = await clienteHttp.get<Blob>(base + '/' + detalheId + '/arquivos/' + arquivo.id, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const ancora = document.createElement('a')
      ancora.href = url
      ancora.download = arquivo.nomeOriginal
      ancora.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível baixar o documento.'))
    }
  }

  function abrir(id: string) {
    setDetalheId(id)
    setDetalhe(undefined)
    setAcaoComMotivo(undefined)
    setLink('')
    setErro('')
    setAviso('')
  }

  const campos = detalhe && [
    ['CPF', detalhe.cpf], ['RG', detalhe.rg], ['E-mail', detalhe.email], ['Telefone', detalhe.telefone],
    ['Data de nascimento', dataAdmissaoBr(detalhe.dataNascimento)], ['Sexo', detalhe.sexo],
    ['Nacionalidade', detalhe.nacionalidade], ['PIS/PASEP/NIS', detalhe.pis],
    ['Estado civil', estadosCivis.find((e) => e.value === detalhe.estadoCivil)?.label],
    ['Escolaridade', escolaridades.find((e) => e.value === detalhe.grauInstrucao)?.label],
    ['Dependentes para IRRF', detalhe.dependentesIrrf], ['Filhos menores de 14 anos', detalhe.filhosMenores14],
    ['Endereço', [detalhe.logradouro, detalhe.numero, detalhe.bairro, detalhe.cidade, detalhe.uf, detalhe.cep].filter(Boolean).join(' · ')],
  ]

  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Pessoas > Contratação">Contratação</TituloPagina>
    {(erro || erroFila) && <p role="alert" className="break-words text-destructive">{erro || erroFila}</p>}
    {aviso && <p role="status">{aviso}</p>}
    <div className="flex flex-wrap gap-2">
      {podeCriar && <Button onClick={() => { abrir(''); setNovo(true) }} disabled={ocupado || novo}>Nova contratação</Button>}
      {(detalheId || novo) && <Button variant="outline" onClick={() => { abrir(''); setNovo(false) }} disabled={ocupado}>Voltar à lista</Button>}
      <Button variant="outline" onClick={recarregar} disabled={ocupado}>Atualizar</Button>
    </div>
    {link && <CardPadrao titulo="Link de admissão">
      <InputPadrao rotulo="Copie e envie o link ao contratado" value={link} readOnly onFocus={(e) => e.currentTarget.select()} />
      <Button className="mt-2" variant="outline" onClick={() => {
        void navigator.clipboard.writeText(link).then(() => setAviso('Link copiado.'), () => setErro('Selecione o link para copiar.'))
      }}>Copiar link</Button>
    </CardPadrao>}
    {novo && <CardPadrao titulo="Gerar convite">
      <form className="space-y-3" onSubmit={(e) => void criar(e)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <InputPadrao rotulo="CPF" name="cpf" required maxLength={20} />
          <InputPadrao rotulo="Data de admissão" name="dataAdmissao" required type="date" />
          <SelectPadrao rotulo="Cargo" obrigatorio valor={cargo} aoMudar={setCargo}
            opcoes={opcoes?.cargos.map(({ id, nome }) => ({ value: id, label: nome })) ?? []} />
          <SelectPadrao rotulo="Jornada" valor={jornada} aoMudar={setJornada}
            opcoes={[{ value: '', label: 'Sem jornada' }, ...(opcoes?.jornadas.map(({ id, nome }) => ({ value: id, label: nome })) ?? [])]} />
        </div>
        <Button type="submit" disabled={!cargo || ocupado}>Gerar link de admissão</Button>
      </form>
    </CardPadrao>}
    {!novo && !detalheId && <CardPadrao titulo="Admissões">
      {!fila && !erroFila && <p role="status">Carregando admissões…</p>}
      {fila?.lista.length === 0 && <p>Nenhuma admissão encontrada.</p>}
      <ul className="space-y-2">{fila?.lista.map((linha) => <li key={linha.id} className="flex flex-wrap justify-between gap-2 border-b border-border py-2">
        <div><p className="font-medium">{linha.nome ?? linha.cargo.nome}</p>
          <p>{dataAdmissaoBr(linha.dataAdmissao)} · {statusAdmissao[linha.status]}{statusAcesso[linha.statusAcesso] && ' · ' + statusAcesso[linha.statusAcesso]}</p>
        </div>
        <Button variant="outline" onClick={() => abrir(linha.id)}>Conferir</Button>
      </li>)}</ul>
      {fila && (pagina > 1 || pagina * fila.porPagina < fila.total) && <nav aria-label="Páginas de admissões" className="mt-3 flex flex-wrap gap-2">
        <Button disabled={pagina <= 1} variant="outline" onClick={() => setPagina(pagina - 1)}>Anterior</Button>
        <Button disabled={pagina * fila.porPagina >= fila.total} variant="outline" onClick={() => setPagina(pagina + 1)}>Próxima</Button>
      </nav>}
    </CardPadrao>}
    {detalheId && !detalhe && !erro && <p role="status">Carregando ficha…</p>}
    {detalhe && <CardPadrao titulo={detalhe.nome ?? 'Ficha de admissão'} descricao={statusAdmissao[detalhe.status]}>
      <p>{detalhe.cargo.nome} · {dataAdmissaoBr(detalhe.dataAdmissao)}{detalhe.jornada && ' · ' + detalhe.jornada.nome}</p>
      {detalhe.tokenExpiraEm && <p>Validade do convite até {dataAdmissaoBr(detalhe.tokenExpiraEm)}</p>}
      {detalhe.nome && <dl className="my-4 grid gap-3 sm:grid-cols-2">
        {campos?.map(([rotulo, valor]) => <div key={rotulo} className="min-w-0"><dt className="text-sm font-semibold">{rotulo}</dt><dd className="break-words">{valor ?? '—'}</dd></div>)}
      </dl>}
      {detalhe.arquivos.length > 0 && <div className="my-4">
        <h2 className="mb-1 font-semibold">Documentos recebidos</h2>
        <ul className="space-y-1">{detalhe.arquivos.map((arquivo) => <li key={arquivo.id}>
          <Button variant="outline" className="h-auto max-w-full whitespace-normal text-left" onClick={() => void baixar(arquivo)}>
            {documentosAdmissao[arquivo.tipoDocumento]} · {arquivo.nomeOriginal}
          </Button>
        </li>)}</ul>
      </div>}
      <div className="my-4 flex flex-wrap gap-2">
        {detalhe.status === 'aguardando_contratado' && podeEditar && <Button disabled={ocupado} onClick={() => void executar('renovar')}>{rotulosAcao.renovar}</Button>}
        {detalhe.status === 'em_conferencia' && podeAprovar && <Button disabled={ocupado} onClick={() => void executar('aprovar')}>{rotulosAcao.aprovar}</Button>}
        {detalhe.status === 'em_conferencia' && podeEditar && <Button variant="outline" disabled={ocupado} onClick={() => setAcaoComMotivo('devolver')}>{rotulosAcao.devolver}</Button>}
        {['em_conferencia', 'aguardando_contratado'].includes(detalhe.status) && podeEditar &&
          <Button variant="outline" disabled={ocupado} onClick={() => setAcaoComMotivo('cancelar')}>{rotulosAcao.cancelar}</Button>}
        {detalhe.statusAcesso === 'pendente' && perfil?.ehAdmin && <Link className="self-center underline" href="/aprovacoes-pendentes">Aprovações pendentes</Link>}
      </div>
      {acaoComMotivo && <form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={(e) => {
        e.preventDefault()
        void executar(acaoComMotivo, String(new FormData(e.currentTarget).get('motivo')))
      }}>
        <InputPadrao name="motivo" rotulo="Motivo" required minLength={3} maxLength={500} />
        <Button type="submit" disabled={ocupado}>{rotulosAcao[acaoComMotivo]}</Button>
        <Button type="button" variant="outline" disabled={ocupado} onClick={() => setAcaoComMotivo(undefined)}>Voltar</Button>
      </form>}
      <h2 className="font-semibold">Histórico</h2>
      <ul className="space-y-1">{detalhe.eventos.map((e) => <li key={e.id} className="break-words">
        {dataAdmissaoBr(e.criadoEm)} · {rotulosEventos[e.acao] ?? e.acao}{e.motivo && ' · ' + e.motivo}
      </li>)}</ul>
    </CardPadrao>}
  </main>
}

export default function PaginaContratacao() {
  return <ProtegerRota chaveDaPagina="contratacao"><Conteudo /></ProtegerRota>
}
