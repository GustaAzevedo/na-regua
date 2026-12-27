# Agendamento: requisitos

Status: API e telas entregues em 27/12/2026.

## Problema

O cliente quer um horário sem trocar mensagens. O dono precisa confiar que a agenda não terá dois clientes na mesma hora. Na versão de 2022, nada garantia isso.

Isto vem da análise do código antigo, não de conversa com barbearias. Antes de virar produto, falta ouvir donos reais.

## Fora do escopo

Pagamento, mais de um barbeiro por barbearia, avisos por WhatsApp ou e-mail, feriados e folgas avulsas.

## Critérios de aceite

| ID | Critério | Prova |
|---|---|---|
| A1 | Só aparecem horários que cabem no expediente e estão livres | `BookableShopTest` |
| A2 | De vários pedidos simultâneos para o mesmo horário, só um é aceito | `ApiTest.onlyOneOfManySimultaneousBookingsGetsTheTime` |
| A3 | O dia da semana está certo em qualquer fuso | `BookableShopTest.mondayIsMondayInEveryTimeZone` |
| A4 | O cliente agenda sem conta e cancela com o código recebido | `ApiTest.customerFindsAShopBooksAndCancels` |
| A5 | Mudar um preço não altera agendamentos antigos | `ApiTest.aPriceChangeDoesNotRewriteOldAppointments` |
| A6 | Um dono nunca vê nem altera a agenda de outro | `ApiTest.anOwnerNeverReachesAnotherShop` |
| A7 | Páginas públicas não mostram dados de clientes nem do dono | `ApiTest.publicPagesNeverShowCustomersOrTheOwner` |
| A8 | Rota que não foi liberada exige login | `ApiTest.privateRoutesNeedALogin` |
| A9 | Os domínios não dependem uns dos outros fora do ponto combinado | `ArchitectureTest` |
| A10 | Uma pessoa leiga sobe tudo com um clique | Ensaio manual no Windows. Falta testar no Mac |
| A11 | O cliente agenda pelo celular em até três telas | `book.spec.ts` e ensaio no navegador |
| A12 | O dono vê o próximo cliente assim que abre a agenda | `day.spec.ts` e ensaio no navegador |
