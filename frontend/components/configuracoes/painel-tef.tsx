'use client'
import { useEffect, useState } from 'react'
import { clienteHttp } from '@/services/api'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
export function PainelTef() {
  const [ativo, setAtivo] = useState(false); const [endereco, setEndereco] = useState('http://127.0.0.1:9090'); const [contingencia, setContingencia] = useState(false); const [aviso, setAviso] = useState('')
  useEffect(() => { void clienteHttp.get('/configuracoes/tef').then(({ data }) => { setAtivo(data.ativo); setEndereco(data.enderecoLocal); setContingencia(data.permitirContingencia) }).catch(() => setAviso('Não foi possível carregar o TEF.')) }, [])
  async function salvar() { try { await clienteHttp.put('/configuracoes/tef', { ativo, enderecoLocal: endereco, permitirContingencia: contingencia }); setAviso('Configuração TEF salva.') } catch { setAviso('Use somente um endereço local válido para o serviço TEF.') } }
  return <CardPadrao titulo="TEF" descricao="O navegador conversa com o serviço TEF local; a API valida e impede transações duplicadas."><div className="space-y-4"><InputPadrao rotulo="Endereço local" value={endereco} onChange={(e) => setEndereco(e.target.value)} /><div className="flex flex-wrap gap-6"><Label className="flex items-center gap-2"><Checkbox checked={ativo} onCheckedChange={(v) => setAtivo(v === true)} />Ativar TEF</Label><Label className="flex items-center gap-2"><Checkbox checked={contingencia} onCheckedChange={(v) => setContingencia(v === true)} />Permitir contingência</Label></div><BotaoPrimario onClick={() => void salvar()}>Salvar TEF</BotaoPrimario>{aviso && <p className="text-sm text-muted-foreground">{aviso}</p>}</div></CardPadrao>
}
