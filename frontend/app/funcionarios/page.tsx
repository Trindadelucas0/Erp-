'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { LinhaTabelaClicavel } from '@/components/compartilhado/linha-tabela-clicavel'
import { Aviso, LinhaVazia, LinhasCarregando, Th, mensagemDeErroApi, useColecao } from '@/components/pessoas/comum'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { Modal } from '@/components/ui/modal'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { clienteHttp } from '@/services/api'
import { mascaraCpf, normalizarCpf } from '@/lib/documentos'

type Cargo = { id: string; nome: string; ativo: boolean }
type Jornada = { id: string; nome: string; ativo: boolean }
type Funcionario = {
  id: string
  pessoa: { cpf: string; nome: string }
  cargoId: string
  cargo: { nome: string }
  jornadaId: string | null
  jornada: { nome: string } | null
  dataAdmissao: string
  contratoExperiencia: string | null
  dataDesligamento: string | null
  tipoDesligamento: 'indenizado' | 'trabalhado' | null
  ativo: boolean
}
type Formulario = {
  cpf: string; nome: string; cargoId: string; jornadaId: string
  dataAdmissao: string; contratoExperiencia: string; dataDesligamento: string
  tipoDesligamento: string; ativo: boolean
}

const vazio: Formulario = {
  cpf: '', nome: '', cargoId: '', jornadaId: '', dataAdmissao: '',
  contratoExperiencia: '', dataDesligamento: '', tipoDesligamento: '', ativo: true,
}

function Conteudo() {
  const funcionarios = useColecao<Funcionario>('/funcionarios', 'funcionarios')
  const cargos = useColecao<Cargo>('/cargos', 'cargos')
  const jornadas = useColecao<Jornada>('/jornadas', 'jornadas')
  const podeCriar = usePermissao('pessoas:create')
  const podeEditar = usePermissao('pessoas:edit')
  const [aberto, setAberto] = useState(false)
  const [id, setId] = useState<string | null>(null)
  const [form, setForm] = useState<Formulario>(vazio)
  const [erro, setErro] = useState('')
  const [avisoCpf, setAvisoCpf] = useState('')
  const [pessoaCompartilhada, setPessoaCompartilhada] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [salvando, setSalvando] = useState(false)
  const ordenados = useMemo(() => [...funcionarios.itens].sort((a, b) => a.pessoa.nome.localeCompare(b.pessoa.nome, 'pt-BR')), [funcionarios.itens])
  const podeSalvar = id ? podeEditar : podeCriar

  function abrir(f?: Funcionario) {
    setId(f?.id ?? null)
    setForm(f ? {
      cpf: mascaraCpf(f.pessoa.cpf), nome: f.pessoa.nome, cargoId: f.cargoId,
      jornadaId: f.jornadaId ?? '', dataAdmissao: f.dataAdmissao,
      contratoExperiencia: f.contratoExperiencia ?? '', dataDesligamento: f.dataDesligamento ?? '',
      tipoDesligamento: f.tipoDesligamento ?? '', ativo: f.ativo,
    } : { ...vazio })
    setErro('')
    setAvisoCpf('')
    setPessoaCompartilhada(false)
    setAberto(true)
  }

  async function consultarCpf() {
    if (id || normalizarCpf(form.cpf).length !== 11) return
    try {
      const resposta = await clienteHttp.get<{ pessoa: { nome: string; funcionarioId: string | null } | null }>('/funcionarios/por-documento', { params: { cpf: normalizarCpf(form.cpf) } })
      if (resposta.data.pessoa?.funcionarioId) {
        setPessoaCompartilhada(true)
        setAvisoCpf('Este CPF já é funcionário nesta empresa. Abra a ficha existente na lista.')
      } else if (resposta.data.pessoa) {
        setPessoaCompartilhada(true)
        setForm((atual) => ({ ...atual, nome: resposta.data.pessoa!.nome }))
        setAvisoCpf('Pessoa já cadastrada: o nome foi carregado do cadastro existente.')
      } else { setPessoaCompartilhada(false); setAvisoCpf('') }
    } catch (falha) { setAvisoCpf(mensagemDeErroApi(falha, 'Não foi possível consultar o CPF.')) }
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setSalvando(true)
    const corpo = {
      cpf: normalizarCpf(form.cpf), nome: form.nome.trim(), cargoId: form.cargoId,
      jornadaId: form.jornadaId || null, dataAdmissao: form.dataAdmissao,
      contratoExperiencia: form.contratoExperiencia.trim() || null,
      dataDesligamento: form.dataDesligamento || null,
      tipoDesligamento: form.tipoDesligamento || null, ativo: form.ativo,
    }
    try {
      if (id) await clienteHttp.put(`/funcionarios/${id}`, corpo)
      else await clienteHttp.post('/funcionarios', corpo)
      setAberto(false)
      setMensagem(`Funcionário ${corpo.nome} ${id ? 'atualizado' : 'cadastrado'}.`)
      await funcionarios.recarregar()
    } catch (falha) { setErro(mensagemDeErroApi(falha, 'Não foi possível salvar o funcionário.')) }
    finally { setSalvando(false) }
  }

  return <div className="space-y-4">
    <TituloPagina caminho="Cadastros > Funcionários">Funcionários</TituloPagina>
    {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
    {funcionarios.erro && <Aviso tipo="erro">{funcionarios.erro}</Aviso>}
    <CardPadrao titulo="Funcionários da empresa" descricao="Cadastro de pessoas vinculadas a cargo e jornada."
      acoes={podeCriar ? <BotaoPrimario type="button" onClick={() => abrir()}>+ Novo funcionário</BotaoPrimario> : undefined}>
      <div className="overflow-x-auto rounded-md border border-border"><table className="w-full min-w-[700px] text-sm">
        <thead><tr className="border-b border-border bg-muted/50"><Th>Nome</Th><Th>CPF</Th><Th>Cargo</Th><Th>Jornada</Th><Th>Admissão</Th><Th>Situação</Th></tr></thead>
        <tbody>
          {funcionarios.carregando && <LinhasCarregando colunas={6} />}
          {!funcionarios.carregando && !ordenados.length && <LinhaVazia colunas={6}>Nenhum funcionário cadastrado.</LinhaVazia>}
          {!funcionarios.carregando && ordenados.map((f) => <LinhaTabelaClicavel key={f.id} aoClicar={() => abrir(f)} ariaLabel={`Abrir funcionário ${f.pessoa.nome}`}>
            <td className="px-2 py-2 font-medium">{f.pessoa.nome}</td><td className="px-2 py-2">{mascaraCpf(f.pessoa.cpf)}</td>
            <td className="px-2 py-2">{f.cargo.nome}</td><td className="px-2 py-2">{f.jornada?.nome ?? '—'}</td>
            <td className="px-2 py-2">{f.dataAdmissao.split('-').reverse().join('/')}</td>
            <td className="px-2 py-2">{f.dataDesligamento ? 'Desligado' : f.ativo ? 'Ativo' : 'Inativo'}</td>
          </LinhaTabelaClicavel>)}
        </tbody>
      </table></div>
    </CardPadrao>
    <Modal aberto={aberto} aoFechar={() => !salvando && setAberto(false)} titulo={id ? `Funcionário — ${form.nome}` : 'Novo funcionário'} largura="3xl"
      rodape={<><Button type="button" variant="outline" onClick={() => setAberto(false)} disabled={salvando}>Fechar</Button>
        {podeSalvar && <BotaoPrimario type="submit" form="form-funcionario" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar funcionário'}</BotaoPrimario>}</>}>
      <form id="form-funcionario" onSubmit={(evento) => void salvar(evento)} className="space-y-4">
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        {avisoCpf && <Aviso tipo="info">{avisoCpf}</Aviso>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div onBlur={() => void consultarCpf()}><InputPadrao rotulo="CPF" name="funcionario-cpf" value={form.cpf} onChange={(e) => { setPessoaCompartilhada(false); setAvisoCpf(''); setForm((f) => ({ ...f, cpf: mascaraCpf(e.target.value) })) }} disabled={!!id || !podeSalvar} required /></div>
          <InputPadrao rotulo="Nome" name="funcionario-nome" value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} disabled={!!id || pessoaCompartilhada || !podeSalvar} required />
          <SelectPadrao rotulo="Cargo" valor={form.cargoId} aoMudar={(valor) => setForm((f) => ({ ...f, cargoId: valor }))} opcoes={cargos.itens.filter((c) => c.ativo || c.id === form.cargoId).map((c) => ({ value: c.id, label: c.nome }))} disabled={!podeSalvar} obrigatorio />
          <SelectPadrao rotulo="Jornada" valor={form.jornadaId} aoMudar={(valor) => setForm((f) => ({ ...f, jornadaId: valor }))} opcoes={[{ value: '', label: 'Sem jornada' }, ...jornadas.itens.filter((j) => j.ativo || j.id === form.jornadaId).map((j) => ({ value: j.id, label: j.nome }))]} disabled={!podeSalvar} />
          <InputPadrao rotulo="Data de admissão" name="funcionario-admissao" type="date" value={form.dataAdmissao} onChange={(e) => setForm((f) => ({ ...f, dataAdmissao: e.target.value }))} disabled={!podeSalvar} required />
          <InputPadrao rotulo="Contrato de experiência" name="funcionario-experiencia" value={form.contratoExperiencia} onChange={(e) => setForm((f) => ({ ...f, contratoExperiencia: e.target.value }))} placeholder="30/60, 45/45 ou 90" disabled={!podeSalvar} />
          <InputPadrao rotulo="Data de desligamento" name="funcionario-desligamento" type="date" value={form.dataDesligamento} onChange={(e) => setForm((f) => ({ ...f, dataDesligamento: e.target.value }))} disabled={!podeSalvar} />
          <SelectPadrao rotulo="Tipo de desligamento" valor={form.tipoDesligamento} aoMudar={(valor) => setForm((f) => ({ ...f, tipoDesligamento: valor }))} opcoes={[{ value: '', label: 'Sem desligamento' }, { value: 'indenizado', label: 'Indenizado' }, { value: 'trabalhado', label: 'Trabalhado' }]} disabled={!podeSalvar} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.ativo} onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))} disabled={!podeSalvar} />Ativo</label>
        <p className="rounded-md bg-muted p-3 text-sm">O acesso ao ERP continua em <Link href="/configuracoes?aba=geral&secao=usuarios" className="underline">Configurações → Geral → Usuários</Link>. Este cadastro não cria login nem calcula folha.</p>
      </form>
    </Modal>
  </div>
}

export default function PaginaFuncionarios() {
  return <ProtegerRota chaveDaPagina="funcionarios"><Conteudo /></ProtegerRota>
}
