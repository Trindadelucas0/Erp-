'use client'
import { useEffect, useState } from 'react'
import { clienteHttp } from '@/services/api'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { SelectPadrao } from '@/components/ui/select-padrao'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { Button } from '@/components/ui/button'

type Condicao = { id: string; nome: string; forma: string; custoPercentual: number | string; ativa: boolean }
const FORMAS = [{ value: 'dinheiro', label: 'Dinheiro' }, { value: 'pix', label: 'Pix' }, { value: 'cartao_debito', label: 'Cartão de débito' }, { value: 'cartao_credito', label: 'Cartão de crédito' }, { value: 'credito_cliente', label: 'Crédito do cliente' }]
export function PainelCondicoesPagamento() {
  const [lista, setLista] = useState<Condicao[]>([]); const [nome, setNome] = useState(''); const [forma, setForma] = useState('pix'); const [custo, setCusto] = useState('0'); const [aviso, setAviso] = useState('')
  async function carregar() { const { data } = await clienteHttp.get<{ condicoes: Condicao[] }>('/condicoes-pagamento'); setLista(data.condicoes) }
  useEffect(() => { void carregar().catch(() => setAviso('Não foi possível carregar as condições.')) }, [])
  async function salvar() { try { await clienteHttp.post('/condicoes-pagamento', { nome, forma, prazos: [], parcelasMax: forma === 'cartao_credito' ? 1 : null, acrescimoParcelas: [], ajustePercentual: 0, custoPercentual: Number(custo.replace(',', '.')), custoParcelas: [], ativa: true }); setNome(''); setAviso('Condição salva.'); await carregar() } catch { setAviso('Confira os dados e tente novamente.') } }
  async function alternar(item: Condicao) { await clienteHttp.put(`/condicoes-pagamento/${item.id}`, { nome: item.nome, forma: item.forma, prazos: [], parcelasMax: null, acrescimoParcelas: [], ajustePercentual: 0, custoPercentual: Number(item.custoPercentual), custoParcelas: [], ativa: !item.ativa }); await carregar() }
  return <CardPadrao titulo="Condições de pagamento" descricao="Custos e formas negociadas usados pelo orçamento e pelo caixa."><div className="space-y-4"><div className="grid gap-3 md:grid-cols-3"><InputPadrao rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} /><SelectPadrao rotulo="Forma" valor={forma} aoMudar={setForma} opcoes={FORMAS} /><InputPadrao rotulo="Custo (%)" inputMode="decimal" value={custo} onChange={(e) => setCusto(e.target.value)} /></div><BotaoPrimario onClick={() => void salvar()} disabled={nome.trim().length < 2}>Adicionar condição</BotaoPrimario>{aviso && <p className="text-sm text-muted-foreground">{aviso}</p>}<div className="divide-y rounded-md border">{lista.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 p-3 text-sm"><span><strong>{item.nome}</strong> · {FORMAS.find((f) => f.value === item.forma)?.label ?? item.forma} · custo {Number(item.custoPercentual).toFixed(2)}%</span><Button variant="outline" size="sm" onClick={() => void alternar(item)}>{item.ativa ? 'Desativar' : 'Ativar'}</Button></div>)}</div></div></CardPadrao>
}
