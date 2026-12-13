import { useEffect, useMemo, useState } from 'react';
import Cartao from './componentes/Cartao.jsx';
import Tabela from './componentes/Tabela.jsx';
import Explicacao from './componentes/Explicacao.jsx';
import { dataCurta, porcentagem } from './formatar.js';

export default function App() {
  const [painel, setPainel] = useState(null);
  const [erro, setErro] = useState(null);
  const [visao, setVisao] = useState('cartoes');
  const [setor, setSetor] = useState('Todos');

  useEffect(() => {
    fetch('/api/painel')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`))))
      .then(setPainel)
      .catch(() => setErro('Não consegui carregar os dados. O servidor está rodando?'));
  }, []);

  const setores = useMemo(() => ['Todos', ...new Set(painel?.papeis.map((p) => p.setor) ?? [])], [painel]);
  const visiveis = useMemo(
    () => (painel?.papeis ?? []).filter((p) => setor === 'Todos' || p.setor === setor),
    [painel, setor],
  );

  if (erro) return <main className="pagina"><p className="aviso-erro">{erro}</p></main>;
  if (!painel) return <main className="pagina"><p className="carregando">Carregando…</p></main>;

  const contar = (...sinais) => painel.papeis.filter((p) => sinais.includes(p.sinal)).length;
  const grupos = [...new Set(visiveis.map((p) => p.setor))];

  return (
    <main className="pagina">
      <header className="topo">
        <div>
          <h1>Radar <span>Investimentos</span></h1>
          <p>Fechamento de {dataCurta(painel.fechamento)}</p>
        </div>
        <div className="ajustes">
          <span>Rendimento alvo <strong>{porcentagem(painel.parametros.dyAlvo)}</strong></span>
          <span>Margem de segurança <strong>{porcentagem(painel.parametros.margemSeguranca)}</strong></span>
        </div>
      </header>

      <section className="resumo" aria-label="Resumo">
        <div className="kpi bom_preco"><strong>{contar('bom_preco')}</strong><span>Bom preço nos dois</span></div>
        <div className="kpi divergem"><strong>{contar('divergem', 'perto_do_teto')}</strong><span>Divergem ou perto</span></div>
        <div className="kpi acima_do_teto"><strong>{contar('acima_do_teto')}</strong><span>Acima nos dois</span></div>
      </section>

      <Explicacao parametros={painel.parametros} />

      <nav className="controles">
        <div className="filtros">
          {setores.map((s) => (
            <button key={s} className={s === setor ? 'ativo' : ''} onClick={() => setSetor(s)}>{s}</button>
          ))}
        </div>
        <div className="alternar" role="tablist">
          <button role="tab" aria-selected={visao === 'cartoes'} onClick={() => setVisao('cartoes')}>Cartões</button>
          <button role="tab" aria-selected={visao === 'tabela'} onClick={() => setVisao('tabela')}>Tabela</button>
        </div>
      </nav>

      {visao === 'tabela' ? (
        <Tabela papeis={visiveis} />
      ) : (
        grupos.map((g) => (
          <section key={g}>
            <h2 className="setor">{g}</h2>
            <div className="grade">
              {visiveis.filter((p) => p.setor === g).map((p) => (
                <Cartao key={p.ticker} papel={p} margemSeguranca={painel.parametros.margemSeguranca} />
              ))}
            </div>
          </section>
        ))
      )}

      <footer className="rodape">
        Cálculo com os métodos Bazin e Graham. Não é recomendação de investimento.
      </footer>
    </main>
  );
}
