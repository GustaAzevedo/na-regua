# Na Régua

Agendamento para barbearias. O cliente escolhe um horário livre sem criar conta, e o dono toca o dia por uma única agenda.

*[Read in English](README.md)*

| Cliente: agendar | Dono: tocar o dia |
|---|---|
| <img src="docs/images/booking-pt.gif" width="270" alt="Gravação de um agendamento no celular: serviço, dia, horário, nome e confirmação"> | <img src="docs/images/agenda-pt.gif" width="560" alt="Gravação da agenda da semana. Um agendamento é arrastado para um horário ocupado, que fica vermelho, e depois para um livre"> |

As telas existem em português e inglês. Todos os clientes mostrados são fictícios.

## O problema

Uma barbearia pequena costuma marcar horário por mensagem. O cliente espera a resposta, e o dono para o corte para responder. Um engano coloca duas pessoas na mesma cadeira na mesma hora.

| O que a barbearia precisa | O que o sistema faz |
|---|---|
| Nunca dois clientes no mesmo horário | O próprio banco recusa qualquer sobreposição, mesmo entre pedidos que chegam juntos |
| Cliente que não quer mais uma conta | Nome e celular bastam. Um link particular cancela o horário |
| Saber quem é o próximo de relance | A agenda mostra o dia, a semana ou o mês, com uma linha no horário atual e o próximo cliente ao lado |
| Serviços com durações diferentes | Só aparecem os horários em que o serviço escolhido cabe |

O projeto nasceu em 2022, na faculdade, com Angular e uma API em Laravel. Esta versão reescreve o mesmo problema, sem nada do código original. As necessidades acima vêm da revisão daquele projeto. Conversas com donos de barbearia vêm antes de qualquer uso comercial.

## Como rodar

1. **Instale o [Docker Desktop](https://www.docker.com/products/docker-desktop/)** e abra o programa. É só isso que você precisa.
2. **[Baixe o projeto](https://github.com/GustaAzevedo/na-regua/archive/refs/heads/main.zip)** e extraia o ZIP, ou clone o repositório.
3. **Inicie.** No Windows, abra `start.bat`. No Mac ou Linux, rode `sh start.sh` na pasta do projeto.

A primeira vez baixa tudo e leva alguns minutos. Depois o navegador abre sozinho.

| Abra | Para ver |
|---|---|
| <http://localhost:8090> | A barbearia de exemplo, como cliente |
| <http://localhost:8090/sign-in> | A agenda do dono. Entre com `demo@naregua.local` e o valor de `NAREGUA_DEMO_PASSWORD` do arquivo `.env` |
| <http://localhost:8090/api/swagger-ui/index.html> | A documentação interativa da API |

**Experimente:** escolha *Haircut*, um horário, e agende com qualquer nome e `(48) 90000-0000`. Abra a barbearia de novo: aquele horário sumiu. Entre como dono para encontrá-lo na agenda.

Para parar, use `stop.bat` ou `sh stop.sh`. Seus dados ficam.

## Segurança em resumo

- **Injeção de SQL:** todo valor vai como parâmetro, e oito ataques são testados na busca, no login e no cadastro.
- **Rotas:** tudo é negado, menos o que está em uma lista curta. O teste lê as rotas do sistema em execução e tenta cada uma sem login.
- **Senhas:** cinco erros fazem o visitante esperar 15 minutos naquela conta.
- **Robôs e excesso de pedidos:** limites no nginx e na API, bloqueio de quem insiste e um campo escondido que só robôs preenchem.
- **Banco:** a API usa um usuário que só alcança os próprios dados.
- **Dados pessoais:** nome e celular são apagados 180 dias depois do atendimento.

A tabela completa, com a prova de cada item, e as decisões técnicas estão no [README em inglês](README.md#security). Para colocar na internet, siga a [lista de produção](docs/production.md).

## Testes

```bash
cd backend && mvn verify
cd frontend && npm ci && npm test -- --watch=false
```

Precisa de JDK 17, Maven 3.9+, Node 22 e Docker. Os [critérios de aceite](docs/specs/agendamento/requirements.md) dizem qual teste prova cada regra. Com o sistema no ar, `npm run e2e` percorre sete fluxos completos no Chrome.

## Limites desta versão

Um barbeiro por barbearia. Sem pagamento, lembretes, feriados ou recuperação de senha.

## Licença

[MIT](LICENSE)
