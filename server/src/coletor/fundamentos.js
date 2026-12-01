// Coletor de fundamentos: liga cada papel ao CNPJ, lê os balanços da CVM
// e grava lucro dos últimos 12 meses, patrimônio, ações, LPA e VPA.
import { fileURLToPath } from 'node:url';
import { abrirBanco } from '../banco/conexao.js';
import { migrar } from '../banco/migrar.js';
import { mapearTickers, buscarDocumentos } from '../fontes/cvm.js';
import { calcularFundamentos } from '../fundamentos/interpretar.js';

export async function coletarFundamentos(banco, { log = console.log, fontes = { mapearTickers, buscarDocumentos } } = {}) {
  const ativos = await banco.consulta('SELECT id, ticker, cnpj FROM ativos WHERE acompanhar ORDER BY ticker');

  const semCnpj = ativos.filter((a) => !a.cnpj).map((a) => a.ticker);
  if (semCnpj.length) {
    const mapa = await fontes.mapearTickers(semCnpj, { log });
    for (const a of ativos) {
      if (!a.cnpj && mapa.has(a.ticker)) {
        a.cnpj = mapa.get(a.ticker);
        await banco.consulta('UPDATE ativos SET cnpj = $2 WHERE id = $1', [a.id, a.cnpj]);
      }
    }
  }

  const cnpjs = new Set(ativos.map((a) => a.cnpj).filter(Boolean));
  const documentos = await fontes.buscarDocumentos(cnpjs, { log });
  const resultado = [];

  for (const a of ativos) {
    const f = a.cnpj ? calcularFundamentos(documentos.get(a.cnpj) ?? []) : null;
    if (!f) {
      log(`✗ ${a.ticker.padEnd(6)} sem balanço encontrado na CVM`);
      continue;
    }
    await banco.consulta(
      `INSERT INTO fundamentos (ativo_id, data_referencia, tipo_documento, lucro_12m, patrimonio, acoes, lpa, vpa)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (ativo_id, data_referencia) DO UPDATE SET
         tipo_documento = EXCLUDED.tipo_documento, lucro_12m = EXCLUDED.lucro_12m, patrimonio = EXCLUDED.patrimonio,
         acoes = EXCLUDED.acoes, lpa = EXCLUDED.lpa, vpa = EXCLUDED.vpa, coletado_em = now()`,
      [a.id, f.dataReferencia, f.tipoDocumento, f.lucro12m, f.patrimonio, f.acoes, f.lpa, f.vpa],
    );
    resultado.push({ ticker: a.ticker, ...f });
    const num = (v) => (v == null ? '—' : v.toFixed(2).replace('.', ','));
    log(`✓ ${a.ticker.padEnd(6)} ${f.tipoDocumento} ${f.dataReferencia}  LPA ${num(f.lpa).padStart(6)}  VPA ${num(f.vpa).padStart(6)}`);
  }
  return resultado;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const banco = await abrirBanco();
  await migrar(banco);
  console.log('Lendo balanços na CVM (a primeira vez baixa ~100 MB)...');
  await coletarFundamentos(banco);
  await banco.fechar();
}
