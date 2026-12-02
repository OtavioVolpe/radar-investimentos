import Regua from './Regua.jsx';
import { real, ROTULOS } from '../formatar.js';

export default function Cartao({ papel, margemSeguranca }) {
  const { ticker, preco, sinal, bazin, graham } = papel;
  const ressalva = bazin?.detalhes?.ressalva === 'ano_extraordinario' && bazin.teto !== bazin.detalhes.tetos?.cincoAnos;

  return (
    <article className="cartao">
      <header className="cartao-topo">
        <h3>{ticker}</h3>
        <span className={`selo ${sinal}`}>{ROTULOS[sinal]}</span>
      </header>
      <p className="preco">R$ {real(preco)}</p>
      <Regua nome="Bazin" dados={bazin} preco={preco} margemSeguranca={margemSeguranca} />
      <Regua nome="Graham" dados={graham} preco={preco} margemSeguranca={margemSeguranca} />
      {ressalva && (
        <p className="ressalva">
          Teve um ano com dividendo fora da curva. Pela média de 5 anos, o Bazin daria R$ {real(bazin.detalhes.tetos.cincoAnos)}.
        </p>
      )}
    </article>
  );
}
