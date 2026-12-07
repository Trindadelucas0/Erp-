export const RETORNO_RECORRENCIA_FINANCEIRA =
  '/configuracoes?aba=financeiro&secao=recorrencia'

export function caminhoNovoFornecedorDaNota(notaId: string) {
  return '/fornecedores?novo=1&notaId=' + encodeURIComponent(notaId)
}

export const CAMINHO_NOVO_FORNECEDOR_DA_RECORRENCIA = '/fornecedores?novo=1&origem=recorrencia'
