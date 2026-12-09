'use client'

import { useEffect, useState } from 'react'
import { clienteHttp } from '@/services/api'
import { CardPadrao } from '@/components/ui/card-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { InputPadrao } from '@/components/ui/input-padrao'
import { Button } from '@/components/ui/button'

type Pessoa = { id: string; nome: string; nomeFantasia?: string | null; cpf?: string | null; cnpj?: string | null }
type Detalhe = { pessoa: Pessoa; resumo: { comprado: number; aberto: number; movimentos: number }; movimentos: Array<Record<string, unknown>>; financeiro: Array<Record<string, unknown>> }

function dinheiro(valor: number) { return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) }
function textoMovimento(item: Record<string, unknown>) {
  const numero = item.numero ?? (typeof item.chaveNfe === 'string' ? item.chaveNfe.slice(-9) : item.id)
  const status = item.status ?? item.statusEntrada ?? ''
  const total = Number(item.total ?? item.valorTotal ?? 0)
  return `${numero} · ${status}${total ? ` · ${dinheiro(total)}` : ''}`
}

export function TelaVida({ recurso, titulo, caminho }: { recurso: 'vida-cliente' | 'vida-fornecedor'; titulo: string; caminho: string }) {
  const [busca, setBusca] = useState('')
  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const controle = new AbortController()
    const espera = setTimeout(async () => {
      try {
        const { data } = await clienteHttp.get<{ pessoas: Pessoa[] }>(`/${recurso}`, { params: { busca }, signal: controle.signal })
        setPessoas(data.pessoas); setErro('')
      } catch { if (!controle.signal.aborted) setErro('Não foi possível consultar as pessoas.') }
    }, 250)
    return () => { clearTimeout(espera); controle.abort() }
  }, [busca, recurso])

  async function abrir(id: string) {
    try { const { data } = await clienteHttp.get<Detalhe>(`/${recurso}/${id}`); setDetalhe(data); setErro('') }
    catch { setErro('Não foi possível carregar o histórico completo.') }
  }

  return <div className="space-y-4">
    <div><p className="text-sm text-muted-foreground">{caminho}</p><TituloPagina>{titulo}</TituloPagina></div>
    {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <CardPadrao titulo="Localizar" descricao="A busca aceita várias palavras em nome ou documento.">
        <div className="space-y-3">
          <InputPadrao rotulo="Nome, CPF ou CNPJ" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <div className="max-h-[520px] space-y-2 overflow-auto">
            {pessoas.map((pessoa) => <Button key={pessoa.id} variant={detalhe?.pessoa.id === pessoa.id ? 'default' : 'outline'} className="h-auto w-full justify-start py-2 text-left" onClick={() => void abrir(pessoa.id)}>
              <span><span className="block font-medium">{pessoa.nomeFantasia || pessoa.nome}</span><span className="block text-xs opacity-75">{pessoa.cnpj || pessoa.cpf || 'Sem documento'}</span></span>
            </Button>)}
            {!pessoas.length && <p className="text-sm text-muted-foreground">Nenhum registro encontrado.</p>}
          </div>
        </div>
      </CardPadrao>
      {!detalhe ? <CardPadrao titulo="Histórico completo"><p className="text-sm text-muted-foreground">Selecione uma pessoa para consultar compras, financeiro e movimentos.</p></CardPadrao> : <div className="space-y-4">
        <CardPadrao titulo={detalhe.pessoa.nomeFantasia || detalhe.pessoa.nome} descricao={detalhe.pessoa.cnpj || detalhe.pessoa.cpf || undefined}>
          <div className="grid gap-3 sm:grid-cols-3"><div><p className="text-xs text-muted-foreground">Movimentado</p><strong>{dinheiro(detalhe.resumo.comprado)}</strong></div><div><p className="text-xs text-muted-foreground">Financeiro em aberto</p><strong>{dinheiro(detalhe.resumo.aberto)}</strong></div><div><p className="text-xs text-muted-foreground">Movimentos</p><strong>{detalhe.resumo.movimentos}</strong></div></div>
        </CardPadrao>
        <CardPadrao titulo="Linha do tempo"><div className="space-y-2">{detalhe.movimentos.map((item, i) => <div key={String(item.id ?? i)} className="rounded-md border p-3 text-sm">{textoMovimento(item)}</div>)}{!detalhe.movimentos.length && <p className="text-sm text-muted-foreground">Sem movimentos.</p>}</div></CardPadrao>
        <CardPadrao titulo="Financeiro"><div className="space-y-2">{detalhe.financeiro.map((item, i) => <div key={String(item.id ?? i)} className="rounded-md border p-3 text-sm">{String(item.codigo ?? item.numeroDocumento ?? 'Título')} · {String(item.status ?? '')} · {dinheiro(Number(item.valorTotal ?? 0))}</div>)}{!detalhe.financeiro.length && <p className="text-sm text-muted-foreground">Sem títulos financeiros.</p>}</div></CardPadrao>
      </div>}
    </div>
  </div>
}
