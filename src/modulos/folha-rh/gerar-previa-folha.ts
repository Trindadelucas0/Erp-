import { Prisma } from '@prisma/client'
import { clientePrisma as db } from '../../compartilhado/banco-dados/cliente-prisma.js'
import { ErroDaAplicacao } from '../../compartilhado/erros/ErroDaAplicacao.js'
import { espelhoPonto } from '../ponto/ponto.js'
import { calcularComissaoVendas } from '../relatorios-vendas/relatorios-vendas.js'

const zero = new Prisma.Decimal(0)
const dataUtc = (s: string) => new Date(s + 'T00:00:00Z')
const iso = (d: Date) => d.toISOString().slice(0, 10)
const arredondar = (n: Prisma.Decimal) => n.toDecimalPlaces(2)
const indisponivel = (mensagem: string) => new ErroDaAplicacao(mensagem, 409)

// Tabelas mensais de 2026, Portaria Interministerial MPS/MF 13/2026 e Receita Federal.
const faixasInss2026 = [['1621', '7.5'], ['2902.84', '9'], ['4354.27', '12'], ['8475.55', '14']]
const faixasIrrf2026 = [
  ['2428.80', '0', '0'], ['2826.65', '7.5', '182.16'], ['3751.05', '15', '394.16'],
  ['4664.68', '22.5', '675.49'], [null, '27.5', '908.73'],
]

function inss2026(base: Prisma.Decimal) {
  let anterior = zero
  let resultado = zero
  for (const [teto, aliquota] of faixasInss2026) {
    const superior = Prisma.Decimal.min(base, teto)
    if (superior.lte(anterior)) break
    resultado = resultado.plus(superior.minus(anterior).mul(aliquota).div(100))
    anterior = superior
  }
  return arredondar(resultado)
}

function irrf2026(rendimento: Prisma.Decimal, inss: Prisma.Decimal, dependentes: number) {
  const deducao = Prisma.Decimal.max(inss.plus(new Prisma.Decimal('189.59').mul(dependentes)), '607.20')
  const base = arredondar(Prisma.Decimal.max(0, rendimento.minus(deducao)))
  const faixa = faixasIrrf2026.find(([teto]) => teto === null || base.lte(teto))!
  const imposto = Prisma.Decimal.max(0, base.mul(faixa[1]!).div(100).minus(faixa[2]!))
  const reducao = rendimento.lte(5000) ? new Prisma.Decimal('312.89')
    : rendimento.lte(7350) ? Prisma.Decimal.max(0, new Prisma.Decimal('978.62').minus(rendimento.mul('0.133145'))) : zero
  return arredondar(Prisma.Decimal.max(0, imposto.minus(reducao)))
}

export async function gerarPreviaFolha(companyId: string, entrada: {
  funcionarioId: string; competencia: string; pagamentoEm: string; dependentes: number; comissaoConferida: Prisma.Decimal
}) {
  const { funcionarioId, competencia, pagamentoEm, dependentes, comissaoConferida } = entrada
  if (!competencia.startsWith('2026-') || !pagamentoEm.startsWith('2026-')) {
    throw indisponivel('A prévia automática está configurada para a tabela legal de 2026.')
  }
  const inicio = competencia + '-01'
  const proximoMes = dataUtc(inicio)
  proximoMes.setUTCMonth(proximoMes.getUTCMonth() + 1)
  const fim = iso(new Date(proximoMes.getTime() - 86400000))
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  if (fim >= hoje || pagamentoEm < fim) throw indisponivel('Use uma competência encerrada e uma data de pagamento a partir do último dia do mês.')
  const vinculo = await db.funcionario.findFirst({
    where: { id: funcionarioId, companyId, pessoa: { companyId }, cargo: { companyId } },
    select: { cargoId: true, dataAdmissao: true, dataDesligamento: true,
      cargo: { select: { insalubridade: true, periculosidade: true } }, acesso: { select: { userId: true } },
    },
  })
  if (!vinculo) throw new ErroDaAplicacao('Funcionário não encontrado nesta empresa.', 404)
  if (vinculo.dataAdmissao > inicio || (vinculo.dataDesligamento && vinculo.dataDesligamento <= fim) ||
      vinculo.cargo.periculosidade || vinculo.cargo.insalubridade !== 'nao') {
    throw indisponivel('Mês parcial, desligamento ou adicional de risco exige conferência pelo RH.')
  }
  const [salario, ferias, ponto, transporte, comissoes] = await Promise.all([
    db.salarioCargoRh.findFirst({ where: { companyId, cargoId: vinculo.cargoId, vigencia: { lte: competencia } },
      orderBy: { vigencia: 'desc' },
    }),
    db.feriasProgramacao.count({ where: { companyId, periodo: { companyId, funcionarioId },
      canceladoEm: null, inicio: { lte: dataUtc(fim) }, fim: { gte: dataUtc(inicio) },
    } }),
    espelhoPonto(companyId, funcionarioId, { inicio, fim }),
    db.valeTransporteRegistro.findFirst({ where: { companyId, funcionarioId, tipo: 'aprovacao', criadoEm: { lt: proximoMes } },
      orderBy: [{ criadoEm: 'desc' }, { id: 'asc' }], select: { opta: true, trechos: { select: { tarifaGravada: true, repeticoes: true } } },
    }),
    vinculo.acesso ? calcularComissaoVendas(companyId, competencia) : null,
  ])
  if (!salario) throw indisponivel('Cadastre o salário de referência do cargo para esta competência.')
  if (ferias || !ponto.jornada || ponto.dias.some((d) => d.incompleto || d.previsto !== d.trabalhado)) {
    throw indisponivel('Férias, falta, hora extra ou divergência de ponto exige revisão e lançamento pelo RH.')
  }
  const comissaoApurada = comissoes?.vendedores.find((v) => v.id === vinculo.acesso?.userId)
  if (comissaoApurada?.comissao === null) throw indisponivel('Cadastre a regra de comissão do vendedor antes de gerar a prévia.')
  if (comissaoApurada?.comissao?.gt(0) && comissaoConferida.lt(comissaoApurada.comissao)) {
    throw indisponivel('Informe o total variável conferido pelo RH, com a comissão apurada e os reflexos aplicáveis.')
  }
  const base = salario.valor.plus(comissaoConferida)
  const inss = inss2026(base)
  const irrf = irrf2026(base, inss, dependentes)
  const diasPresenciais = ponto.dias.filter((d) => d.trabalhado > 0).length
  const custoVt = transporte?.opta ? transporte.trechos.reduce((soma, t) =>
    soma.plus(t.tarifaGravada.mul(t.repeticoes).mul(diasPresenciais)), zero) : zero
  const vt = arredondar(Prisma.Decimal.min(custoVt, salario.valor.mul('0.06')))
  const linhas: { tipo: 'provento' | 'desconto'; descricao: string; valor: Prisma.Decimal }[] = [
    { tipo: 'provento', descricao: 'Salário mensal', valor: salario.valor },
    { tipo: 'provento', descricao: 'Remuneração variável conferida', valor: comissaoConferida },
    { tipo: 'desconto', descricao: 'INSS', valor: inss },
    { tipo: 'desconto', descricao: 'IRRF', valor: irrf },
    { tipo: 'desconto', descricao: 'Vale-transporte', valor: vt },
  ]
  return {
    linhas: linhas.filter((linha) => linha.valor.gt(0)), liquido: base.minus(inss).minus(irrf).minus(vt),
    referencia: { competencia, pagamentoEm, dependentes, vigenciaSalario: salario.vigencia, diasPresenciais, tabela: '2026' },
  }
}
