# Agendamento: design

## Decisões

| Decisão | Por quê | Custo aceito |
|---|---|---|
| Um sistema só, com três domínios separados | Um clique para rodar e fronteiras claras | Todos sobem e param juntos |
| Restrição de exclusão no PostgreSQL | Vale mesmo com pedidos simultâneos | Prende o agendamento ao PostgreSQL |
| Um esquema por domínio, sem chave estrangeira entre eles | Cada domínio pode sair sozinho depois | O banco não confere se a barbearia do agendamento existe |
| Sessão em cookie, sem token no navegador | Um script malicioso não consegue ler a sessão | Exige proteção contra CSRF. Reiniciar a API encerra os logins |
| SQL direto, sem JPA | A regra central está no SQL, e os objetos do domínio são imutáveis | Mais SQL escrito à mão |
| Nome e preço copiados para o agendamento | O histórico não muda quando o preço muda | Dado repetido de propósito |
| Contadores de abuso na memória da API | Nada novo para instalar e operar | Vale para uma instância. Com mais, use um lugar comum, como Redis |
| Usuário do banco sem poder de administrador | Uma falha na API não vira acesso ao servidor do banco | Um passo a mais na subida, o serviço `db-role` |

## Telas

[Proposta no Figma](https://www.figma.com/design/Hp4Iid6lkzSh0jDSqzvvzf), página 1: escolher horário, seus dados, confirmado e agenda do dono. O dia aparece como uma régua, com uma marca a cada 15 minutos.
