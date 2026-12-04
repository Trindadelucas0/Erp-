'use client'

import { useEffect, useRef, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { usePermissao } from '@/hooks/use-permissao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

type Posicao = { id: string; lote: string; quantidade: string; endereco: { codigoCompleto: string; status: string } }
type Produto = {
  id: string; nomeVenda: string; sku: string | null; unidade: string
  fisico: number; reservado: number; bloqueado: number; enderecado: number; semEndereco: number; posicoes: Posicao[]
}
type Resultado = { linhas: Produto[]; total: number; porPagina: number }
type Movimento = { id: string; produto: string; endereco: string; lote: string; anterior: string; quantidade: string; operador: string; motivo: string; createdAt: string }
type Ajuste = { produto: Produto; endereco: string; lote: string; quantidade: string; motivo: string }
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 })
const fmt = (valor: number | string) => numero.format(Number(valor))

function Conteudo() {
  const podeAjustar = usePermissao('estoque:edit')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState({ q: '', pagina: 1 })
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [historico, setHistorico] = useState<Movimento[]>([])
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ajuste, setAjuste] = useState<Ajuste | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [recarregar, setRecarregar] = useState(0)
  const pendente = useRef<{ chave: string; id: string } | null>(null)

  useEffect(() => {
    const controle = new AbortController()
    setResultado(null)
    setHistorico([])
    setErro('')
    Promise.all([
      clienteHttp.get<Resultado>('/estoque-enderecos', { params: filtro, signal: controle.signal }),
      clienteHttp.get<{ movimentos: Movimento[] }>('/estoque-enderecos/movimentos', { signal: controle.signal }),
    ]).then(([saldos, movimentos]) => {
      if (controle.signal.aborted) return
      setResultado(saldos.data)
      setHistorico(movimentos.data.movimentos)
    }).catch((falha) => {
      if (!controle.signal.aborted) setErro(extrairMensagemApi(falha, 'Não foi possível consultar o estoque por endereço.'))
    })
    return () => controle.abort()
  }, [filtro, recarregar])

  function preparar(produto: Produto, posicao?: Posicao) {
    setAviso('')
    setAjuste({
      produto,
      endereco: posicao?.endereco.codigoCompleto ?? '',
      lote: posicao?.lote ?? '',
      quantidade: posicao?.quantidade.replace('.', ',') ?? '',
      motivo: '',
    })
    pendente.current = null
  }

  function alterar(campo: 'endereco' | 'lote' | 'quantidade' | 'motivo', valor: string) {
    setAjuste((atual) => atual && { ...atual, [campo]: valor })
  }

  async function salvar() {
    if (!ajuste || salvando) return
    const endereco = ajuste.endereco.trim().toUpperCase()
    const lote = ajuste.lote.trim()
    const anterior = ajuste.produto.posicoes.find((p) => p.endereco.codigoCompleto === endereco && p.lote === lote)
    const dados = {
      produtoId: ajuste.produto.id, endereco, lote, quantidade: ajuste.quantidade,
      saldoEsperado: anterior?.quantidade ?? '0', motivo: ajuste.motivo,
    }
    setSalvando(true)
    setAviso('')
    try {
      const chave = JSON.stringify(dados)
      if (pendente.current?.chave !== chave) pendente.current = { chave, id: crypto.randomUUID() }
      await clienteHttp.post('/estoque-enderecos/ajuste', { ...dados, operacaoId: pendente.current.id })
      pendente.current = null
      setAjuste(null)
      setAviso('Ajuste registrado.')
      setRecarregar((valor) => valor + 1)
    } catch (falha) {
      setAviso(extrairMensagemApi(falha, 'Não foi possível registrar o ajuste.'))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <main className="min-w-0 space-y-5">
      <TituloPagina caminho="Logística > Saldo por endereço">Saldo por endereço</TituloPagina>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
        e.preventDefault()
        setAjuste(null)
        setFiltro({ q: busca.trim(), pagina: 1 })
      }}>
        <InputPadrao rotulo="Buscar produto, SKU ou endereço" value={busca} maxLength={120} onChange={(e) => setBusca(e.target.value)} />
        <Button type="submit">Buscar</Button>
      </form>
      {aviso && <p role="status" className="rounded-md border p-3">{aviso}</p>}
      {ajuste && podeAjustar && (
        <CardPadrao titulo="Ajustar saldo de um endereço" descricao={ajuste.produto.nomeVenda}>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void salvar() }}>
            <InputPadrao rotulo="Código completo do endereço WMS" required maxLength={120} value={ajuste.endereco}
              autoFocus autoCapitalize="characters" onChange={(e) => alterar('endereco', e.target.value)} />
            <InputPadrao rotulo="Lote (opcional)" maxLength={80} value={ajuste.lote} onChange={(e) => alterar('lote', e.target.value)} />
            <InputPadrao rotulo="Quantidade contada" required inputMode="decimal" value={ajuste.quantidade}
              maxLength={19} onChange={(e) => alterar('quantidade', e.target.value)} />
            <InputPadrao rotulo="Motivo" required minLength={3} maxLength={300} value={ajuste.motivo}
              onChange={(e) => alterar('motivo', e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar ajuste'}</Button>
              <Button type="button" variant="outline" disabled={salvando} onClick={() => setAjuste(null)}>Cancelar</Button>
            </div>
          </form>
        </CardPadrao>
      )}
      {erro ? <p role="alert" className="text-destructive">{erro}</p> : !resultado && <p role="status">Carregando saldos…</p>}
      {resultado && (
        <>
          <p className="text-sm text-muted-foreground">O estoque legado aparece como sem endereço até a contagem de cada posição. A reserva e o bloqueio são totais do produto.</p>
          {resultado.linhas.length === 0 && <p>Nenhum produto encontrado.</p>}
          {resultado.linhas.map((produto) => (
            <CardPadrao key={produto.id} titulo={produto.nomeVenda} descricao={produto.sku ?? undefined}
              acoes={podeAjustar && <Button type="button" variant="outline" disabled={salvando} onClick={() => preparar(produto)}>Ajustar endereço</Button>}>
              <dl className="mb-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
                {([
                  ['Físico', produto.fisico], ['Endereçado', produto.enderecado], ['Sem endereço', produto.semEndereco],
                  ['Reservado', produto.reservado], ['Bloqueado', produto.bloqueado],
                ] as const).map(([rotulo, quantidade]) => (
                  <div key={rotulo}><dt className="text-muted-foreground">{rotulo}</dt><dd className="font-medium">{fmt(quantidade)} {produto.unidade}</dd></div>
                ))}
              </dl>
              {produto.posicoes.length === 0 ? <p className="text-sm">Nenhuma posição com saldo.</p> : (
                <ul className="divide-y rounded-md border">
                  {produto.posicoes.map((posicao) => (
                    <li key={posicao.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                      <div>
                        <p className="font-medium">{posicao.endereco.codigoCompleto} · {fmt(posicao.quantidade)} {produto.unidade}</p>
                        <p className="text-muted-foreground">{posicao.lote ? `Lote ${posicao.lote}` : 'Sem lote informado'} · {posicao.endereco.status}</p>
                      </div>
                      {podeAjustar && <Button type="button" variant="outline" size="sm"
                        disabled={salvando} onClick={() => preparar(produto, posicao)}>Ajustar</Button>}
                    </li>
                  ))}
                </ul>
              )}
            </CardPadrao>
          ))}
          <nav aria-label="Páginas de produtos" className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" disabled={filtro.pagina <= 1} onClick={() => setFiltro({ ...filtro, pagina: filtro.pagina - 1 })}>Anterior</Button>
            <span className="text-sm">Página {filtro.pagina} · {resultado.total} produtos</span>
            <Button type="button" variant="outline" disabled={filtro.pagina * resultado.porPagina >= resultado.total}
              onClick={() => setFiltro({ ...filtro, pagina: filtro.pagina + 1 })}>Próxima</Button>
          </nav>
          <CardPadrao titulo="Histórico recente de ajustes">
            {historico.length ? <ul className="divide-y">
              {historico.map((m) => <li key={m.id} className="py-2 text-sm">
                <p className="font-medium">{m.produto} · {m.endereco}{m.lote && ` · Lote ${m.lote}`}</p>
                <p>{fmt(m.anterior)} → {fmt(m.quantidade)} · {m.motivo}</p>
                <p className="text-muted-foreground">{m.operador} · {new Date(m.createdAt).toLocaleString('pt-BR')}</p>
              </li>)}
            </ul> : <p className="text-sm">Nenhum ajuste registrado.</p>}
          </CardPadrao>
        </>
      )}
    </main>
  )
}

export default function PaginaSaldosEndereco() {
  return <ProtegerRota chaveDaPagina="saldos-endereco"><Conteudo /></ProtegerRota>
}
