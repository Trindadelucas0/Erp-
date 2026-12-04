'use client'

import { use, useEffect, useState } from 'react'
import { URL_DA_API } from '@/services/api'
import { OPCOES_CONDICAO_PAGAMENTO, OPCOES_TIPO_ENTREGA } from '@/lib/orcamento-layout'

type Proposta = {
  empresa: string
  numero: string
  data: string
  validade?: string
  cliente: string
  mensagem: string
  condicaoPagamento: string
  prazoEntrega: string
  prazosBoleto: number[]
  parcelasCredito: number | null
  valorFrete: number
  outrasDespesas: number
  total: number
  itens: {
    codigo: string
    descricao: string
    quantidade: number
    unidade: string
    precoUnitario: number
    percentualDesconto: number
    valorSt: number
  }[]
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dataBr = (data: string) => data.split('-').reverse().join('/')

export default function OrcamentoCliente({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params)
  const [consulta, setConsulta] = useState<{ documento?: Proposta; erro?: string }>({})
  useEffect(() => {
    const controle = new AbortController()
    const carregar = async () => {
      const resposta = await fetch(`${URL_DA_API}/orcamentos/link-cliente/consulta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        cache: 'no-store',
        signal: controle.signal,
        body: JSON.stringify({ referencia: token, chave: window.location.hash.slice(1) }),
      })
      if (resposta.status === 404) return { erro: 'Este link de orçamento está indisponível.' }
      if (!resposta.ok) throw new Error()
      return await resposta.json() as { documento: Proposta }
    }
    carregar()
      .then((resultado) => { if (!controle.signal.aborted) setConsulta(resultado) })
      .catch(() => {
        if (!controle.signal.aborted) setConsulta({ erro: 'Não foi possível abrir o orçamento. Tente novamente.' })
      })
    return () => controle.abort()
  }, [token])

  const { documento: proposta, erro } = consulta
  if (erro) return <main className="mx-auto max-w-3xl p-6"><p role="alert">{erro}</p></main>
  if (!proposta) return <main className="mx-auto max-w-3xl p-6"><p role="status">Carregando orçamento…</p></main>
  const pagamento = OPCOES_CONDICAO_PAGAMENTO.find((opcao) => opcao.value === proposta.condicaoPagamento)
  const entrega = OPCOES_TIPO_ENTREGA.find((opcao) => opcao.value === proposta.prazoEntrega)

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8 print:bg-white print:text-black">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
        <div>
          <p className="text-sm">{proposta.empresa}</p>
          <h1 className="text-2xl font-semibold">Orçamento {proposta.numero}</h1>
          <p className="mt-2">{proposta.cliente}</p>
          <p className="mt-1 text-sm">{dataBr(proposta.data)}{proposta.validade && ` · Válido até ${dataBr(proposta.validade)}`}</p>
        </div>
        <button type="button" onClick={() => window.print()} className="min-h-11 rounded-md border px-4 print:hidden">
          Imprimir ou salvar PDF
        </button>
      </header>
      <section aria-labelledby="itens-proposta">
        <h2 id="itens-proposta" className="mb-2 text-lg font-semibold">Itens</h2>
        <ul className="divide-y rounded-md border">
          {proposta.itens.map((item, posicao) => (
            <li key={posicao} className="flex flex-wrap justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="break-words font-medium">{item.descricao || item.codigo}</p>
                <p className="text-sm">{item.quantidade.toLocaleString('pt-BR')} {item.unidade} × {moeda.format(item.precoUnitario)}</p>
              </div>
              <p className="text-sm">
                {item.percentualDesconto > 0 && `Desconto ${item.percentualDesconto}%`}
                {item.valorSt > 0 && ` ST ${moeda.format(item.valorSt)}`}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Condições e valores" className="space-y-1 text-right">
        <p>Frete {moeda.format(proposta.valorFrete)}</p>
        {proposta.outrasDespesas > 0 && <p>Outras despesas {moeda.format(proposta.outrasDespesas)}</p>}
        <p className="text-xl font-semibold">Total {moeda.format(proposta.total)}</p>
        {pagamento && <p>{pagamento.label}{proposta.parcelasCredito ? ` em ${proposta.parcelasCredito}x` : ''}</p>}
        {proposta.prazosBoleto.length > 0 && <p>Prazos do boleto em dias {proposta.prazosBoleto.join(' / ')}</p>}
        {entrega && <p>{entrega.label}</p>}
      </section>
      {proposta.mensagem && <p className="whitespace-pre-wrap break-words border-t pt-4">{proposta.mensagem}</p>}
    </main>
  )
}
