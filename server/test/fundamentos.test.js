import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lucrosPorPeriodo, patrimonioControlador, lucroDozeMeses, calcularFundamentos } from '../src/fundamentos/interpretar.js';

const dre = (conta, descricao, inicio, fim, valor) =>
  ({ CD_CONTA: conta, DS_CONTA: descricao, DT_INI_EXERC: inicio, DT_FIM_EXERC: fim, VL_CONTA: String(valor), ESCALA_MOEDA: 'MIL' });

test('lucro da controladora: usa a linha mais abaixo e ignora não controladores', () => {
  const linhas = [
    dre('3.09.01', 'Atribuído a Sócios da Empresa Controladora', '2026-01-01', '2026-09-30', 0),
    dre('3.11.01', 'Atribuído a Sócios da Empresa Controladora', '2026-01-01', '2026-09-30', 500),
    dre('3.11.02', 'Atribuído a Sócios não Controladores', '2026-01-01', '2026-09-30', 80),
  ];
  assert.deepEqual(lucrosPorPeriodo(linhas), [{ inicio: '2026-01-01', fim: '2026-09-30', valor: 500000 }]);
});

test('lucro: empresa sem controladas usa o lucro do período', () => {
  const linhas = [dre('3.11', 'Lucro/Prejuízo do Período', '2026-01-01', '2026-09-30', 150)];
  assert.equal(lucrosPorPeriodo(linhas)[0].valor, 150000);
});

test('patrimônio da controladora desconta não controladores', () => {
  const linhas = [
    { ORDEM_EXERC: 'ÚLTIMO', CD_CONTA: '2.03', DS_CONTA: 'Patrimônio Líquido Consolidado', VL_CONTA: '1000', ESCALA_MOEDA: 'MIL' },
    { ORDEM_EXERC: 'ÚLTIMO', CD_CONTA: '2.03.09', DS_CONTA: 'Participação dos Acionistas Não Controladores', VL_CONTA: '100', ESCALA_MOEDA: 'MIL' },
  ];
  assert.equal(patrimonioControlador(linhas), 900000);
});

test('lucro 12 meses no ITR: acumulado do ano + ano anterior − acumulado do ano anterior', () => {
  const docs = [
    { tipo: 'ITR', dataReferencia: '2026-09-30', lucros: [
      { inicio: '2026-01-01', fim: '2026-09-30', valor: 90 },
      { inicio: '2025-01-01', fim: '2025-09-30', valor: 70 },
    ] },
    { tipo: 'DFP', dataReferencia: '2025-12-31', lucros: [{ inicio: '2025-01-01', fim: '2025-12-31', valor: 100 }] },
  ];
  assert.equal(lucroDozeMeses(docs), 120);
});

test('ações informadas em milhares são corrigidas', () => {
  const f = calcularFundamentos([
    { tipo: 'DFP', dataReferencia: '2025-12-31', patrimonio: 200e9, acoes: 4_000_000,
      lucros: [{ inicio: '2025-01-01', fim: '2025-12-31', valor: 20e9 }] },
  ]);
  assert.equal(f.acoes, 4_000_000_000);
  assert.equal(f.vpa, 50);
  assert.equal(f.lpa, 5);
});
