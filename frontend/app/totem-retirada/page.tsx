'use client'

import { useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { clienteHttp } from '@/services/api'

function Totem() {
  const [chave, setChave] = useState('')
  const [pedido, setPedido] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (!chave || ocupado) return
    const timer = setTimeout(() => {
      setPedido(null)
      setChave('')
      setMensagem('')
      setErro('')
    }, 60_000)
    return () => clearTimeout(timer)
  }, [chave, ocupado])

  async function operar(acao: 'consultar' | 'confirmar') {
    if (!chave.trim() || ocupado) return
    setOcupado(true)
    setErro('')
    setMensagem('')
    try {
      const { data } = await clienteHttp.post<{ numero: string; mensagem: string }>(
        `/logistica/retirada/${acao}`, { chave: chave.trim() }
      )
      if (acao === 'confirmar') {
        setPedido(null)
        setChave('')
      } else {
        setPedido(data.numero)
      }
      setMensagem(data.mensagem)
    } catch (falha) {
      setPedido(null)
      setErro(extrairMensagemApi(falha, 'Não foi possível consultar a retirada.'))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <main className="mx-auto max-w-xl p-4 sm:p-8">
      <CardPadrao titulo="Totem de retirada" descricao="Informe o código recebido no balcão para retirar seu pedido.">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void operar(pedido ? 'confirmar' : 'consultar') }}>
          {!pedido ? <InputPadrao rotulo="Código de retirada" type="password" autoComplete="off" autoCapitalize="none"
            spellCheck={false} maxLength={64} required value={chave} disabled={ocupado} onChange={(e) => setChave(e.target.value)} />
            : <p className="text-lg font-medium">Pedido {pedido}</p>}
          {mensagem && <p role="status">{mensagem}</p>}
          {erro && <p role="alert" className="text-destructive">{erro}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={ocupado}>{ocupado ? 'Aguarde…' : pedido ? 'Confirmar retirada' : 'Consultar pedido'}</Button>
            {(pedido || chave || mensagem || erro) && <Button type="button" variant="outline" disabled={ocupado} onClick={() => {
              setPedido(null); setChave(''); setMensagem(''); setErro('')
            }}>Recomeçar</Button>}
          </div>
        </form>
      </CardPadrao>
    </main>
  )
}

export default function PaginaTotemRetirada() {
  return <ProtegerRota chaveDaPagina="totem-retirada"><Totem /></ProtegerRota>
}
