import { real, ROTULOS } from '../formatar.js';

const margem = (m) => (m == null ? '—' : `${m >= 0 ? '+' : ''}${Math.round(m * 100)}%`);
const classe = (m) => (m == null ? '' : m >= 0 ? 'positivo' : 'negativo');

export default function Tabela({ papeis }) {
  return (
    <div className="tabela-envoltorio">
      <table className="tabela">
        <thead>
          <tr>
            <th>Papel</th><th>Preço</th><th>Compra até</th><th>Teto Bazin</th><th>Margem</th><th>Teto Graham</th><th>Margem</th><th>Sinal</th>
          </tr>
        </thead>
        <tbody>
          {papeis.map((p) => (
            <tr key={p.ticker}>
              <td><strong>{p.ticker}</strong><small>{p.setor}</small></td>
              <td>{real(p.preco)}</td>
              <td className={p.precoCompra != null && p.preco <= p.precoCompra ? 'positivo' : ''}>{real(p.precoCompra)}</td>
              <td>{real(p.bazin?.teto)}</td>
              <td className={classe(p.bazin?.margem)}>{margem(p.bazin?.margem)}</td>
              <td>{real(p.graham?.teto)}</td>
              <td className={classe(p.graham?.margem)}>{margem(p.graham?.margem)}</td>
              <td><span className={`selo ${p.sinal}`}>{ROTULOS[p.sinal]}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
