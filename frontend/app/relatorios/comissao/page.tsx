'use client'

import { useCallback, useEffect, useState } from 'react'
import { ProtegerRota } from '@/components/compartilhado/proteger-rota'
import { Button } from '@/components/ui/button'
import { CardPadrao } from '@/components/ui/card-padrao'
import { TituloPagina } from '@/components/ui/titulo-pagina'
import { clienteHttp } from '@/services/api'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'

type Vendedor = { id: string; nome: string | undefined; base: string; devolvido: string; liquido: string;
  percentual: string | null; faixas: { ate: string | null; percentual: string }[]; comissao: string }
type Relatorio = { vendedores: Vendedor[]; semVendedor: number; outrosDescontos: number }
const moeda = (valor: string | number) => Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function ConteudoComissao() {
  const [competencia, setCompetencia] = useState(new Date().toISOString().slice(0, 7))
  const [dados, setDados] = useState<Relatorio | null>(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const { data } = await clienteHttp.get<Relatorio>('/relatorios/comissao', { params: { competencia } })
      setDados(data)
    } catch (falha) {
      setErro(extrairMensagemApi(falha, 'Não foi possível carregar as comissões.'))
    } finally {
      setCarregando(false)
    }
  }, [competencia])

  useEffect(() => { void carregar() }, [carregar])

  return <div className="space-y-4">
    <TituloPagina caminho="Relatórios > Comissão">Comissão de vendas</TituloPagina>
    <CardPadrao titulo="Comissão por competência" descricao="Vendas pagas e devoluções recebidas, conforme as regras de cada vendedor.">
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm">Mês<input type="month" value={competencia} onChange={(e) => setCompetencia(e.target.value)} className="block rounded-md border px-3 py-2" /></label>
        <Button type="button" variant="outline" onClick={() => void carregar()}>Atualizar</Button>
      </div>
      {erro && <p role="alert" className="mb-3 text-sm text-destructive">{erro}</p>}
      {carregando && <p>Calculando comissões…</p>}
      {dados && !carregando && <>
        <p className="mb-3 text-sm">Comissão total: <strong>{moeda(dados.vendedores.reduce((s, v) => s + Number(v.comissao), 0))}</strong></p>
        {dados.vendedores.length === 0 ? <p>Nenhuma venda elegível neste mês.</p> :
          <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead><tr className="border-b"><th className="p-2 text-left">Vendedor</th><th className="p-2 text-right">Base</th><th className="p-2 text-right">Devoluções</th><th className="p-2 text-right">Líquido</th><th className="p-2 text-right">Comissão</th><th className="p-2 text-left">Regra</th></tr></thead><tbody>
            {dados.vendedores.map((v) => <tr key={v.id} className="border-b"><td className="p-2">{v.nome ?? v.id}</td><td className="p-2 text-right">{moeda(v.base)}</td><td className="p-2 text-right">{moeda(v.devolvido)}</td><td className="p-2 text-right">{moeda(v.liquido)}</td><td className="p-2 text-right font-semibold">{moeda(v.comissao)}</td><td className="p-2">{v.faixas?.length ? `${v.faixas.length} faixas` : v.percentual == null ? 'Sem regra' : `${v.percentual}%`}</td></tr>)}
          </tbody></table></div>}
        {(dados.semVendedor > 0 || dados.outrosDescontos > 0) && <p className="mt-3 text-xs text-muted-foreground">{dados.semVendedor} venda(s) sem vendedor; {dados.outrosDescontos} ajuste(s) fora da base.</p>}
      </>}
    </CardPadrao>
  </div>
}

export default function PaginaRelatorioComissao() {
  return <ProtegerRota chaveDaPagina="comissao-vendas"><ConteudoComissao /></ProtegerRota>
}
