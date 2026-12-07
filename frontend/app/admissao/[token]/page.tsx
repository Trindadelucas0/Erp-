'use client'

import { FormEvent, useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import axios from 'axios'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { dataAdmissaoBr, documentosAdmissao, escolaridades, estadosCivis } from '@/lib/admissao-rh'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { URL_DA_API } from '@/services/api'

const api = axios.create({ baseURL: URL_DA_API + '/admissoes-rh/publico' })
const ufs = 'AC AL AP AM BA CE DF ES GO MA MT MS PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
const camposPessoais = [
  { name: 'cpf', label: 'CPF', max: 20, type: 'text' },
  { name: 'nome', label: 'Nome completo', max: 200, type: 'text' },
  { name: 'rg', label: 'RG', max: 40, type: 'text' },
  { name: 'dataNascimento', label: 'Data de nascimento', max: undefined, type: 'date' },
  { name: 'nacionalidade', label: 'Nacionalidade', max: 80, type: 'text' },
  { name: 'pis', label: 'PIS/PASEP/NIS (se tiver)', max: 15, type: 'text' },
  { name: 'email', label: 'E-mail de acesso', max: 254, type: 'email' },
  { name: 'telefone', label: 'Telefone', max: 20, type: 'tel' },
]
const camposEndereco = [
  { name: 'cep', label: 'CEP', max: 9 }, { name: 'logradouro', label: 'Logradouro', max: 160 },
  { name: 'numero', label: 'Número', max: 24 }, { name: 'bairro', label: 'Bairro', max: 120 },
  { name: 'cidade', label: 'Cidade', max: 120 },
]
type Arquivo = { id: string; tipoDocumento: string }
type Convite = {
  cargo: { nome: string }; company: { name: string }; dataAdmissao: string; motivoRevisao?: string; arquivos: Arquivo[]
}

function arquivoEmBase64(arquivo: File) {
  return new Promise<string>((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(String(leitor.result).split(',')[1])
    leitor.onerror = () => reject(new Error('Não foi possível ler o arquivo.'))
    leitor.readAsDataURL(arquivo)
  })
}

export default function PaginaAdmissao() {
  const { token } = useParams<{ token: string }>()
  const [convite, setConvite] = useState<Convite>()
  const [erro, setErro] = useState('')
  const [pendencias, setPendencias] = useState<string[]>([])
  const [tipoDocumento, setTipoDocumento] = useState('')
  const [arquivo, setArquivo] = useState<File>()
  const [sexo, setSexo] = useState('')
  const [estadoCivil, setEstadoCivil] = useState('')
  const [grauInstrucao, setGrauInstrucao] = useState('')
  const [uf, setUf] = useState('')
  const [enviada, setEnviada] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const arquivoRef = useRef<HTMLInputElement>(null)
  const emAndamento = useRef(false)
  const cabecalhos = { authorization: 'Admissao ' + token }

  useEffect(() => {
    const controle = new AbortController()
    api.get<Convite>('/convite', { headers: { authorization: 'Admissao ' + token }, signal: controle.signal })
      .then(({ data }) => { if (!controle.signal.aborted) setConvite(data) })
      .catch((falha) => { if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível abrir o convite.')) })
    return () => controle.abort()
  }, [token])

  async function executar(acao: () => Promise<void>) {
    if (emAndamento.current) return
    emAndamento.current = true
    setOcupado(true)
    setErro('')
    try {
      await acao()
    } catch (falha) {
      if (axios.isAxiosError<{ detalhes?: { pendencias?: string[] } }>(falha)) {
        setPendencias(falha.response?.data?.detalhes?.pendencias ?? [])
      }
      setErro(extrairMensagemApi(falha, 'Não foi possível concluir esta ação.'))
    } finally {
      setOcupado(false)
      emAndamento.current = false
    }
  }

  async function anexar() {
    if (!arquivo || !tipoDocumento) return
    const limite = arquivo.type === 'application/pdf' ? 5 : 3
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(arquivo.type) || arquivo.size > limite * 1024 * 1024) {
      setErro('Use PDF de até 5 MB ou JPG ou PNG de até 3 MB.')
      return
    }
    await executar(async () => {
      const base64 = await arquivoEmBase64(arquivo)
      const { data } = await api.post<Arquivo>('/arquivos', {
        tipoDocumento, nomeOriginal: arquivo.name, mimeType: arquivo.type, base64,
      }, { headers: cabecalhos })
      setConvite((atual) => atual && { ...atual, arquivos: [...atual.arquivos, data] })
      setPendencias((atual) => atual.filter((tipo) => tipo !== data.tipoDocumento))
      setArquivo(undefined)
      if (arquivoRef.current) arquivoRef.current.value = ''
    })
  }

  function remover(anexo: Arquivo) {
    return executar(async () => {
      await api.delete('/arquivos/' + anexo.id, { headers: cabecalhos })
      setConvite((atual) => atual && { ...atual, arquivos: atual.arquivos.filter((item) => item.id !== anexo.id) })
    })
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const formulario = new FormData(evento.currentTarget)
    const senha = String(formulario.get('senha') ?? '')
    if (senha !== formulario.get('confirmarSenha')) { setErro('As senhas precisam ser iguais.'); return }
    if (!sexo || !estadoCivil || !grauInstrucao || !uf) {
      setErro('Selecione sexo, estado civil, escolaridade e UF.')
      return
    }
    const textos = [...camposPessoais, ...camposEndereco].map(({ name }) => [name, String(formulario.get(name) ?? '').trim()])
    void executar(async () => {
      await api.post('/ficha', {
        ...Object.fromEntries(textos), sexo, estadoCivil, grauInstrucao, uf, senha,
        pis: String(formulario.get('pis') ?? '').replace(/\D/g, '') || null,
        filhosMenores14: Number(formulario.get('filhosMenores14')), dependentesIrrf: Number(formulario.get('dependentesIrrf')),
      }, { headers: cabecalhos })
      setEnviada(true)
      setPendencias([])
      setConvite(undefined)
    })
  }

  return <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
    <h1 className="text-2xl font-semibold">Admissão</h1>
    {erro && <div role="alert" className="break-words text-destructive">
      <p>{erro}</p>
      {pendencias.length > 0 && <ul className="list-inside list-disc">{pendencias.map((tipo) => <li key={tipo}>{documentosAdmissao[tipo]}</li>)}</ul>}
    </div>}
    {enviada && <CardPadrao titulo="Ficha enviada"><p>O RH vai conferir seus dados e documentos.</p></CardPadrao>}
    {!enviada && !erro && !convite && <p role="status">Carregando convite…</p>}
    {convite && <>
      <CardPadrao titulo={convite.company.name}>
        <p>{convite.cargo.nome} · Admissão em {dataAdmissaoBr(convite.dataAdmissao)}</p>
        {convite.motivoRevisao && <p className="mt-2 break-words">Correção solicitada pelo RH: {convite.motivoRevisao}</p>}
      </CardPadrao>
      <form onSubmit={enviar} className="space-y-4">
        <CardPadrao titulo="Dados pessoais">
          <div className="grid gap-3 sm:grid-cols-2">
            {camposPessoais.map((campo) => <InputPadrao key={campo.name} name={campo.name} rotulo={campo.label}
              type={campo.type} maxLength={campo.max} required={campo.name !== 'pis'} />)}
            <SelectPadrao rotulo="Sexo" obrigatorio valor={sexo} aoMudar={setSexo}
              opcoes={[{ value: 'F', label: 'Feminino' }, { value: 'M', label: 'Masculino' }]} />
            <SelectPadrao rotulo="Estado civil" obrigatorio valor={estadoCivil} aoMudar={setEstadoCivil} opcoes={estadosCivis} />
            <SelectPadrao rotulo="Escolaridade" obrigatorio valor={grauInstrucao} aoMudar={setGrauInstrucao} opcoes={escolaridades} />
            <InputPadrao name="filhosMenores14" rotulo="Filhos menores de 14 anos" type="number" min={0} max={40} defaultValue={0} required />
            <InputPadrao name="dependentesIrrf" rotulo="Dependentes para IRRF" type="number" min={0} max={40} defaultValue={0} required />
          </div>
        </CardPadrao>
        <CardPadrao titulo="Endereço">
          <div className="grid gap-3 sm:grid-cols-2">
            {camposEndereco.map((campo) => <InputPadrao key={campo.name} name={campo.name} rotulo={campo.label} maxLength={campo.max} required />)}
            <SelectPadrao rotulo="UF" obrigatorio valor={uf} aoMudar={setUf} opcoes={ufs.map((sigla) => ({ label: sigla, value: sigla }))} />
          </div>
        </CardPadrao>
        <CardPadrao titulo="Documentos" descricao="Anexe PDF de até 5 MB ou imagem JPG ou PNG de até 3 MB.">
          <p className="mb-3 text-sm">Prepare RG, CPF, Carteira de Trabalho, comprovantes de residência e escolaridade, ASO e foto 3×4. Informe os dados pessoais para que a ficha confira os documentos adicionais aplicáveis.</p>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <SelectPadrao rotulo="Tipo de documento" valor={tipoDocumento} aoMudar={setTipoDocumento}
              opcoes={Object.entries(documentosAdmissao).map(([value, label]) => ({ value, label }))} />
            <InputPadrao ref={arquivoRef} type="file" rotulo="Arquivo" accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setArquivo(e.target.files?.[0])} />
            <Button type="button" disabled={!arquivo || !tipoDocumento || ocupado} onClick={() => void anexar()}>Anexar</Button>
          </div>
          <ul className="space-y-2">
            {convite.arquivos.map((anexo) => <li key={anexo.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>{documentosAdmissao[anexo.tipoDocumento]}</span>
              <Button type="button" variant="outline" size="sm" disabled={ocupado}
                aria-label={'Remover anexo de ' + documentosAdmissao[anexo.tipoDocumento]}
                onClick={() => void remover(anexo)}>Remover</Button>
            </li>)}
          </ul>
        </CardPadrao>
        <CardPadrao titulo="Senha para acessar o ERP" descricao="O acesso é liberado após a análise do cadastro.">
          <div className="grid gap-3 sm:grid-cols-2">
            <InputPadrao name="senha" rotulo="Nova senha" type="password" minLength={8} maxLength={72} autoComplete="new-password" required />
            <InputPadrao name="confirmarSenha" rotulo="Confirmar senha" type="password" minLength={8} maxLength={72} autoComplete="new-password" required />
          </div>
        </CardPadrao>
        {erro && <p role="status" className="text-destructive">{erro}</p>}
        <Button type="submit" disabled={ocupado}>Enviar ficha para conferência</Button>
      </form>
    </>}
  </main>
}
