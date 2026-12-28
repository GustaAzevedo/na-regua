# Na Régua

Agendamento de barbearia. Backend em `backend/`, telas em `frontend/` (Angular).

## Antes de mudar algo

- Leia a spec ativa em `docs/specs/`. Mudança de comportamento começa nela, com um critério e o teste que o prova.
- Tela nova passa antes pelo [Figma](https://www.figma.com/design/Hp4Iid6lkzSh0jDSqzvvzf) e pela aprovação do Gustavo.

## Fronteiras

- `identity`, `shop` e `booking` não se misturam. `ArchitectureTest` quebra o build se isso acontecer: corrija o código, não o teste.
- `domain` é Java puro. `application` não conhece Spring. HTTP e banco ficam em `adapter`.
- `booking` só enxerga a barbearia por `ShopCatalog`.
- Uma migration publicada nunca muda. Crie outra.

## Comandos

| Ação | Comando |
|---|---|
| Testar tudo (precisa do Docker) | `cd backend && mvn verify` |
| Testar só as regras | `cd backend && mvn test -Dtest='*ShopTest,AppointmentTest,ArchitectureTest'` |
| Testar as telas | `cd frontend && npm test -- --watch=false` |
| Percorrer os fluxos no navegador (com o sistema no ar) | `cd frontend && npm run e2e` |
| Subir o sistema | `start.bat` ou `sh start.sh` |

## Armadilhas

- Calcule datas no fuso da barbearia, nunca no do servidor ou do navegador.
- Quem impede dois clientes no mesmo horário é a restrição `appointment_no_overlap` do banco. Conferir antes de gravar não basta.
- Rota nova nasce privada. Para abrir ao público, inclua em `IdentityConfig` e no teste.
- O cookie `XSRF-TOKEN` precisa do caminho `/`. As telas ficam em `/` e a API em `/api`.
- Texto de tela vai em `shared/texts.ts`, nos dois idiomas. O compilador recusa um idioma incompleto.
- Antes de colocar na internet, cumpra [docs/production.md](docs/production.md).
- Não leia nem imprima o `.env`.
