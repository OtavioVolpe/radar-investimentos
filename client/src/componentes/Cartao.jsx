import Regua from './Regua.jsx';
import { real, ROTULOS } from '../formatar.js';

// Quanto falta para o preço atual chegar ao preço de compra.
function situacaoCompra(preco, precoCompra) {
  if (precoCompra == null) return { texto: 'Nenhum método deu preço para este papel.', classe: 'sem' };
  if (preco <= precoCompra) return { texto: 'O preço atual já está dentro.', classe: 'dentro' };
  const queda = Math.round(((preco - precoCompra) / preco) * 100);
  return { texto: `Precisa cair ${queda}% para chegar lá.`, classe: 'fora' };
}

export default function Cartao({ papel, margemSeguranca }) {
  const { ticker, preco, sinal, bazin, graham, precoCompra } = papel;
  const ressalva = bazin?.detalhes?.ressalva === 'ano_extraordinario' && bazin.teto !== bazin.detalhes.tetos?.cincoAnos;
  const situacao = situacaoCompra(preco, precoCompra);

  return (
    <article className="cartao">
      <header className="cartao-topo">
        <h3>{ticker}</h3>
        <span className={`selo ${sinal}`}>{ROTULOS[sinal]}</span>
      </header>
      <p className="preco">R$ {real(preco)}</p>
      <div className={`compra ${situacao.classe}`}>
        <span>Preço de compra</span>
        <strong>{precoCompra == null ? '—' : `até R$ ${real(precoCompra)}`}</strong>
        <small>{situacao.texto}</small>
      </div>
      <Regua nome="Bazin" assunto="dividendos" dados={bazin} preco={preco} margemSeguranca={margemSeguranca} />
      <Regua nome="Graham" assunto="lucro e patrimônio" dados={graham} preco={preco} margemSeguranca={margemSeguranca} />
      {ressalva && (
        <p className="ressalva">
          Teve um ano com dividendo fora da curva. Pela média de 5 anos, o Bazin daria R$ {real(bazin.detalhes.tetos.cincoAnos)}.
        </p>
      )}
    </article>
  );
}
