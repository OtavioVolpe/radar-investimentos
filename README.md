# Radar Investimentos

![Testes](https://github.com/OtavioVolpe/radar-investimentos/actions/workflows/testes.yml/badge.svg)

Criei o Radar Investimentos para acompanhar minha carteira de ações sem depender de vídeos e sites para saber o preço teto de cada papel.

Todo dia, depois do fechamento da B3, ele busca os preços e os proventos das ações que eu acompanho, calcula o preço teto (Bazin e Graham) e mostra quais papéis estão com bom preço, perto do teto ou acima dele.

## O que já faz
- Coleta o fechamento diário e o histórico de 5 anos de preços e proventos de cada papel.
- Guarda tudo num banco PostgreSQL, sem duplicar nada se rodar mais de uma vez.
- A lista de papéis que eu acompanho fica num arquivo local, fora do repositório. Aqui tem só um exemplo (`server/carteira.exemplo.json`).

- Calcula o preço teto pelo método Bazin (média de 5 anos de proventos, com ressalva para anos com dividendo extraordinário) e pelo método Graham (LPA e VPA tirados dos balanços oficiais da CVM).
- Mostra tudo num painel: um cartão por papel com uma régua de "barato" a "caro" para cada método, ou uma tabela para comparar.

- Roda sozinho: o GitHub Actions coleta os preços todo dia depois do fechamento e lê os balanços uma vez por semana.

## O que vem por aí
- Avisos no Telegram: resumo do fechamento, data-com, proventos pagos e balanços novos.

## Aviso
É uma ferramenta pessoal de estudo. Os cálculos seguem os métodos que eu escolhi e não são recomendação de investimento.
