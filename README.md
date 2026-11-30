# Radar Investimentos

Criei o Radar Investimentos para acompanhar minha carteira de ações sem depender de vídeos e sites para saber o preço teto de cada papel.

Todo dia, depois do fechamento da B3, ele busca os preços e os proventos das ações que eu acompanho, calcula o preço teto (Bazin e Graham) e mostra quais papéis estão com bom preço, perto do teto ou acima dele.

## O que já faz
- Coleta o fechamento diário e o histórico de 5 anos de preços e proventos de cada papel.
- Guarda tudo num banco PostgreSQL, sem duplicar nada se rodar mais de uma vez.
- A lista de papéis que eu acompanho fica num arquivo local, fora do repositório. Aqui tem só um exemplo (`server/carteira.exemplo.json`).

## O que vem por aí
- Cálculo do preço teto (Bazin e Graham) e da margem de segurança.
- Painel com um cartão por papel e uma régua de "barato" a "caro".
- Avisos no Telegram: resumo do fechamento, data-com, proventos pagos e balanços novos.

## Aviso
É uma ferramenta pessoal de estudo. Os cálculos seguem os métodos que eu escolhi e não são recomendação de investimento.
