'use client'

import Link from 'next/link'
import { FormEvent, useRef, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { DetalheNotaFiscal } from '@/components/notas-fiscais/detalhe-nota-fiscal'
import { apiFiscal, FormularioNotaFiscal } from '@/components/notas-fiscais/formulario-nota-fiscal'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

function Conteudo() {
  const podeCriar = usePermissao('fiscal-emissao:create')
  const [avulsa, setAvulsa] = useState(false)
  const [nota, setNota] = useState('')
  const [arquivo, setArquivo] = useState<File>()
  const [resultado, setResultado] = useState<{ id: string; mensagem: string }>()
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const iniciada = useRef(false)
  const campo = useRef<HTMLInputElement>(null)

  async function importar(e: FormEvent) {
    e.preventDefault()
    if (!arquivo || iniciada.current) return
    setErro('')
    setResultado(undefined)
    if (!arquivo.name.toLowerCase().endsWith('.xml') || arquivo.size > 4_000_000) {
      setErro('Selecione um arquivo XML de até 4 MB.')
      return
    }
    iniciada.current = true
    setOcupado(true)
    try {
      const xml = await arquivo.text()
      const { data } = await clienteHttp.post<{ id: string; mensagem: string }>(apiFiscal + '/entrada-manual', { xml })
      setResultado(data)
      setArquivo(undefined)
      if (campo.current) campo.current.value = ''
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível importar o XML.'))
    } finally {
      iniciada.current = false
      setOcupado(false)
    }
  }

  return <main className="min-w-0 space-y-4">
    <TituloPagina caminho="Notas fiscais > Nota fiscal manual">Nota fiscal manual</TituloPagina>
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    {nota && <DetalheNotaFiscal id={nota} voltar={() => setNota('')} />}
    {avulsa && !nota && <FormularioNotaFiscal aoCriar={(id) => { setNota(id); setAvulsa(false) }} aoCancelar={() => setAvulsa(false)} />}
    {!avulsa && !nota && <>
      <CardPadrao titulo="Importar entrada de mercadoria" descricao="Selecione o XML autorizado da NF-e modelo 55 destinada à empresa ativa. A nota entra no fluxo de conferência do ERP.">
        {podeCriar && <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => void importar(e)}>
          <InputPadrao ref={campo} rotulo="Arquivo XML" type="file" accept=".xml,text/xml,application/xml" required
            onChange={(e) => setArquivo(e.target.files?.[0])} />
          <Button type="submit" disabled={!arquivo || ocupado}>Importar XML</Button>
        </form>}
        {resultado && <div className="mt-3 space-y-2">
          <p role="status">{resultado.mensagem}</p>
          <Button variant="outline" asChild><Link href={'/entrada-notas/' + resultado.id}>Abrir em Entrada de Notas</Link></Button>
        </div>}
      </CardPadrao>
      {podeCriar && <CardPadrao titulo="Preparar NF-e avulsa">
        <Button disabled={ocupado} onClick={() => setAvulsa(true)}>Nova nota manual</Button>
      </CardPadrao>}
    </>}
  </main>
}

export default function PaginaNotaFiscalManual() {
  return <ProtegerRota chaveDaPagina="nota-fiscal-manual"><Conteudo /></ProtegerRota>
}
