import { real, textoMargem } from '../formatar.js';

// Régua de "barato" a "caro" para um método. A escala vai de 50% a 125% do teto:
// o teto fica em 2/3 da barra e a faixa "perto do teto" é a margem de segurança.
export default function Regua({ nome, assunto, dados, preco, margemSeguranca }) {
  const titulo = <span>{nome} <em>· {assunto}</em></span>;
  if (!dados || dados.teto == null) {
    return (
      <div className="regua-bloco sem">
        <div className="regua-titulo">{titulo}<span>sem teto</span></div>
        <p className="regua-nota">{nome === 'Graham' ? 'Empresa com prejuízo nos últimos 12 meses.' : 'Sem proventos suficientes.'}</p>
      </div>
    );
  }
  const minimo = dados.teto * 0.5;
  const maximo = dados.teto * 1.25;
  const posicao = (v) => ((v - minimo) / (maximo - minimo)) * 100;
  const ponto = Math.max(3, Math.min(97, posicao(preco)));
  const teto = posicao(dados.teto);
  const inicioPerto = posicao(dados.teto * (1 - margemSeguranca));

  return (
    <div className="regua-bloco">
      <div className="regua-titulo">
        {titulo}
        <span className={`margem ${dados.sinal}`}>{textoMargem(dados.margem)}</span>
      </div>
      <div
        className="regua"
        style={{ '--pos-perto': `${inicioPerto}%`, '--pos-teto': `${teto}%` }}
        role="img"
        aria-label={`${nome}: preço R$ ${real(preco)}, teto R$ ${real(dados.teto)}`}
      >
        <div className="marca-teto" style={{ left: `${teto}%` }} />
        <div className="ponto" style={{ left: `${ponto}%` }} />
      </div>
      <div className="regua-valores">
        <span>Compra até <strong>R$ {real(dados.precoCompra ?? dados.teto * (1 - margemSeguranca))}</strong></span>
        <span>Teto <strong>R$ {real(dados.teto)}</strong></span>
      </div>
    </div>
  );
}
