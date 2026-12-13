import { porcentagem } from '../formatar.js';

// Explica de onde vem cada número do painel. Fica recolhida para não ocupar a tela.
export default function Explicacao({ parametros }) {
  const dy = porcentagem(parametros.dyAlvo);
  const margem = porcentagem(parametros.margemSeguranca);

  return (
    <details className="explicacao">
      <summary>Como ler o painel: o que é Bazin, Graham e o preço de compra</summary>
      <div className="explicacao-grade">
        <section>
          <h4>Bazin · olha os dividendos</h4>
          <p>
            Quanto pagar na ação para receber pelo menos <strong>{dy} ao ano</strong> em proventos.
            A conta é a média dos proventos dos últimos 5 anos dividida por {dy}.
          </p>
          <p>
            Funciona melhor em empresas que pagam dividendos com regularidade, como bancos, seguradoras e elétricas.
            Se algum ano pagou muito acima do normal, o teto usa o menor valor entre 5 anos, 3 anos e 12 meses,
            para um ano fora da curva não inflar o preço.
          </p>
        </section>
        <section>
          <h4>Graham · olha o lucro e o patrimônio</h4>
          <p>
            Preço justo pelo que a empresa <strong>lucra</strong> e pelo que ela <strong>tem</strong>.
            A conta é √(22,5 × lucro por ação × patrimônio por ação), com os balanços oficiais da CVM.
          </p>
          <p>
            Serve para checar se o preço faz sentido mesmo sem olhar dividendos.
            Não dá resultado quando a empresa teve prejuízo nos últimos 12 meses.
          </p>
        </section>
        <section>
          <h4>Teto e preço de compra</h4>
          <p>
            O <strong>teto</strong> é o máximo que o método aceita pagar. O <strong>preço de compra</strong> é o teto
            com {margem} de desconto, a margem de segurança, para ter folga caso a conta erre.
          </p>
          <p>
            No topo do cartão aparece o menor preço de compra entre os dois métodos:
            comprando abaixo dele, Bazin e Graham concordam.
          </p>
        </section>
        <section>
          <h4>Os selos</h4>
          <ul>
            <li><span className="selo bom_preco">Bom preço</span> abaixo do preço de compra nos dois métodos.</li>
            <li><span className="selo perto_do_teto">Perto do teto</span> entre o preço de compra e o teto.</li>
            <li><span className="selo acima_do_teto">Acima do teto</span> mais caro do que os dois aceitam.</li>
            <li><span className="selo divergem">Métodos divergem</span> um diz que está barato e o outro não.</li>
          </ul>
        </section>
      </div>
    </details>
  );
}
